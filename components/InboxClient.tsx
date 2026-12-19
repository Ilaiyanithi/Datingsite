"use client";

import {
  useEffect, useRef, useState, useCallback, type FormEvent,
} from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft, Heart, MessageCircleHeart, Search, Send, Sparkles, Loader2, AlertCircle,
} from "lucide-react";
import Navbar from "@/components/Navbar";
import { supabase, getCurrentUser } from "@/lib/supabase";

// ─── Schema ───────────────────────────────────────────────────────────────────
// messages : id, match_id, sender_id, content, is_read, created_at
// profiles : id, name, age, city, relationship_status, avatar_url
// matches  : id, sender_id, receiver_id, status

type RelStatus =
  | "Friendship" | "Situationship" | "Benching"
  | "Living Together" | "Casual" | "Serious";

interface MatchedUser {
  id: string;        // their profile id
  matchId: string;   // canonical matches row id — used for new messages
  matchIds: string[]; // every matched row id for this pair (legacy duplicates included)
  name: string;
  age: number;
  city: string;
  relationship_status: RelStatus;
  avatar_url: string | null;
  unreadCount: number;
}

interface ChatMessage {
  id: string;
  sender_id: string;
  content: string;
  is_read: boolean;
  created_at: string;
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const STATUS_BADGE: Record<RelStatus, string> = {
  Serious:           "bg-rose-50 text-rose-600 border-rose-200",
  Casual:            "bg-pink-50 text-pink-600 border-pink-200",
  Friendship:        "bg-emerald-50 text-emerald-700 border-emerald-200",
  Situationship:     "bg-amber-50 text-amber-700 border-amber-200",
  "Living Together": "bg-violet-50 text-violet-700 border-violet-200",
  Benching:          "bg-gray-100 text-gray-600 border-gray-200",
};

const GRADS = [
  "from-rose-400 to-pink-500", "from-pink-500 to-fuchsia-500",
  "from-rose-500 to-orange-400", "from-fuchsia-400 to-rose-500",
];

// ─── Helpers ─────────────────────────────────────────────────────────────────

const getInits = (name: string) =>
  name.trim().split(/\s+/).filter(Boolean)
    .map(w => w[0]?.toUpperCase() ?? "").slice(0, 2).join("") || "?";

const fmtTime = (iso: string) =>
  new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

const avatarGrad = (name: string) => GRADS[name.length % GRADS.length];

// ─── Avatar ───────────────────────────────────────────────────────────────────

function UserAvatar({ user, size = "md" }: { user: MatchedUser; size?: "sm" | "md" }) {
  const dim = size === "sm" ? "h-11 w-11" : "h-12 w-12";
  if (user.avatar_url)
    return <img src={user.avatar_url} alt={user.name} className={`${dim} rounded-full object-cover`} />;
  return (
    <div className={`${dim} flex items-center justify-center rounded-full text-sm
      bg-gradient-to-br ${avatarGrad(user.name)} font-semibold text-white`}>
      {getInits(user.name)}
    </div>
  );
}

// ─── Error banner ─────────────────────────────────────────────────────────────

function ErrorBanner({ msg, onClose }: { msg: string; onClose: () => void }) {
  return (
    <div className="flex items-center gap-2 bg-red-50 border-b border-red-200 px-4 py-2.5">
      <AlertCircle className="h-4 w-4 text-red-500 flex-shrink-0" />
      <p className="flex-1 text-sm text-red-700 font-medium">{msg}</p>
      <button onClick={onClose} className="text-red-400 hover:text-red-600 text-lg leading-none px-1">×</button>
    </div>
  );
}

// ─── InboxClient ─────────────────────────────────────────────────────────────

export function InboxClient() {
  const searchParams = useSearchParams();

  // ── Core state ────────────────────────────────────────────────────────────
  const [meId,           setMeId]           = useState("");
  const [myName,         setMyName]         = useState("");
  const [matches,        setMatches]        = useState<MatchedUser[]>([]);
  const [selectedId,     setSelectedId]     = useState<string | null>(null); // profile id
  const [messages,       setMessages]       = useState<ChatMessage[]>([]);
  const [draftMessage,   setDraftMessage]   = useState("");
  const [searchQuery,    setSearchQuery]    = useState("");
  const [mobileChatOpen, setMobileChatOpen] = useState(false);
  const [loadingList,    setLoadingList]    = useState(true);
  const [loadingMsgs,    setLoadingMsgs]    = useState(false);
  const [sending,        setSending]        = useState(false);
  const [sendError,      setSendError]      = useState<string | null>(null);

  // Stable refs — never cause re-renders
  const meIdRef        = useRef("");
  const myNameRef      = useRef("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const realtimeRef    = useRef<ReturnType<typeof supabase.channel> | null>(null);

  // Keep refs in sync with state
  useEffect(() => { meIdRef.current   = meId;   }, [meId]);
  useEffect(() => { myNameRef.current = myName; }, [myName]);

  const totalUnread = matches.reduce((s, m) => s + m.unreadCount, 0);

  // ── Load sidebar list (runs once on mount) ────────────────────────────────

  const loadMatches = useCallback(async (uid: string): Promise<MatchedUser[]> => {
    setLoadingList(true);

    // Load every matched row involving me, ordered OLDEST FIRST. The oldest
    // row of a pair is the canonical thread id — both users resolve the exact
    // same match_id because they see the same rows for the shared pair.
    const { data: matchRows, error: matchErr } = await supabase
      .from("matches")
      .select("id,sender_id,receiver_id,created_at")
      .eq("status", "matched")
      .or(`sender_id.eq.${uid},receiver_id.eq.${uid}`)
      .order("created_at", { ascending: true })
      .order("id", { ascending: true });
    if (matchErr) console.error("matches.select:", matchErr.message);

    // Deduplicate by the OTHER user's id, keeping the oldest row per pair.
    // pairRows: otherUserId → all matched row ids for that pair (canonical first).
    const pairRows = new Map<string, string[]>();
    for (const row of matchRows ?? []) {
      const otherUserId = (row.sender_id === uid ? row.receiver_id : row.sender_id) as string;
      if (!otherUserId) continue;
      const ids = pairRows.get(otherUserId);
      if (ids) {
        // Legacy duplicate row for the same pair — keep it so historical
        // messages attached to it are still shown, canonical stays first.
        if (!ids.includes(row.id as string)) ids.push(row.id as string);
      } else {
        pairRows.set(otherUserId, [row.id as string]);
      }
    }

    const otherUserIds = [...pairRows.keys()];
    if (otherUserIds.length === 0) { setMatches([]); setLoadingList(false); return []; }

    const [{ data: profileRows }, { data: unreadRows }] = await Promise.all([
      supabase
        .from("profiles")
        .select("id,name,age,city,relationship_status,avatar_url")
        .in("id", otherUserIds),
      // Unread counts must cover every row id of the pair, since old messages
      // may live under a legacy duplicate match_id.
      supabase
        .from("messages")
        .select("match_id")
        .in("match_id", [...new Set([...pairRows.values()].flat())])
        .neq("sender_id", uid)
        .eq("is_read", false),
    ]);

    // match_id → otherUserId, so unread rows roll up per pair.
    const matchIdToPair = new Map<string, string>();
    for (const [pid, ids] of pairRows) {
      for (const mid of ids) matchIdToPair.set(mid, pid);
    }
    const unreadByPair: Record<string, number> = {};
    (unreadRows ?? []).forEach(r => {
      const pid = matchIdToPair.get(r.match_id as string);
      if (!pid) return;
      unreadByPair[pid] = (unreadByPair[pid] ?? 0) + 1;
    });

    const profileMap = new Map((profileRows ?? []).map(p => [p.id as string, p]));
    const list: MatchedUser[] = otherUserIds
      .map(pid => {
        const p = profileMap.get(pid);
        if (!p) return null;
        const ids = pairRows.get(pid) as string[];
        return {
          ...(p as object),
          id: p.id as string,
          matchId: ids[0],          // canonical (oldest) row for the pair
          matchIds: ids,
          unreadCount: unreadByPair[pid] ?? 0,
        } as MatchedUser;
      })
      .filter((x): x is MatchedUser => x !== null);

    setMatches(list);
    setLoadingList(false);
    return list;
  }, []);

  // ── On mount: boot ────────────────────────────────────────────────────────

  useEffect(() => {
    void (async () => {
      try {
        const user = await getCurrentUser();
        if (!user) { setLoadingList(false); return; }
        setMeId(user.id);
        meIdRef.current = user.id;

        const { data: me } = await supabase
          .from("profiles").select("name").eq("id", user.id).single();
        const name = me?.name ?? "Someone";
        setMyName(name);
        myNameRef.current = name;

        const list = await loadMatches(user.id);

        const matchIdParam = searchParams.get("matchId");
        if (matchIdParam) {
          // Accept any row id of the pair (e.g. a legacy duplicate id passed
          // via a deep link) — the canonical thread is still opened.
          const target = list.find(u => u.matchIds.includes(matchIdParam) || u.matchId === matchIdParam);
          if (target) { setSelectedId(target.id); setMobileChatOpen(true); }
        } else if (list.length > 0) {
          setSelectedId(list[0].id);
        }
      } catch (e) {
        // Missing/invalid Supabase config or a failed request — show the
        // empty inbox instead of crashing the layout.
        console.warn("[Inbox] boot failed:", (e as Error).message);
        setMatches([]);
        setLoadingList(false);
      }
    })();
  // loadMatches and searchParams are stable — intentionally only run on mount
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Fetch messages when selectedId changes ────────────────────────────────
  // Uses a separate effect so it NEVER re-runs just because matches state changed.
  // Depends on: meId (string), selectedId (string). Both are primitives → stable.

  useEffect(() => {
    if (!meId || !selectedId) return;

    // Find the matchId for the selected user at call time — read from matches state
    // but don't add `matches` to deps. Use a one-time lookup via a callback.
    const fetchAndSubscribe = async () => {
      // We deliberately re-read matches from state here rather than via a closure
      // so this effect only fires when meId or selectedId changes.
      setMatches(currentMatches => {
        const user = currentMatches.find(u => u.id === selectedId);
        if (!user) return currentMatches;

        // Canonical thread id (oldest row of the pair) plus any legacy
        // duplicate row ids, so history from both users is always visible.
        // New messages are always written to the canonical id (user.matchId).
        const threadIds = user.matchIds?.length ? user.matchIds : [user.matchId];

        // ── Fetch messages (shows spinner only on initial thread open) ──
        setLoadingMsgs(true);
        supabase
          .from("messages")
          .select("id,sender_id,content,is_read,created_at")
          .in("match_id", threadIds)
          .order("created_at", { ascending: true })
          .then(({ data, error }) => {
            if (error) console.error("messages.select:", error.message);
            setMessages((data as ChatMessage[]) ?? []);
            setLoadingMsgs(false);
          });

        // ── Mark received messages as read across every row of the pair ──
        supabase
          .from("messages")
          .update({ is_read: true })
          .in("match_id", threadIds)
          .neq("sender_id", meId)
          .eq("is_read", false)
          .then(() => {
            setMatches(prev => prev.map(m =>
              m.id === user.id ? { ...m, unreadCount: 0 } : m
            ));
          });

        // ── Set up realtime subscription (one listener per row id) ──
        // Tear down any previous channel first
        if (realtimeRef.current) {
          supabase.removeChannel(realtimeRef.current);
          realtimeRef.current = null;
        }

        const onInsert = (payload: { new: Record<string, unknown> }) => {
          const newMsg = payload.new as unknown as ChatMessage;

          // Append only if not already present (deduplicates with optimistic message)
          setMessages(prev => {
            if (prev.some(m => m.id === newMsg.id)) return prev;
            // Replace optimistic placeholder if content matches
            const hasOptimistic = prev.some(
              m => m.id.startsWith("opt-") && m.content === newMsg.content && m.sender_id === newMsg.sender_id
            );
            if (hasOptimistic) {
              return prev.map(m =>
                m.id.startsWith("opt-") && m.content === newMsg.content && m.sender_id === newMsg.sender_id
                  ? { ...newMsg }
                  : m
              );
            }
            return [...prev, newMsg];
          });

          // Mark read immediately if the message is from the other person
          const myId = meIdRef.current;
          if (newMsg.sender_id !== myId) {
            supabase
              .from("messages")
              .update({ is_read: true })
              .eq("id", newMsg.id)
              .then(() => {});
          }
        };

        // One INSERT listener per row id of the pair, all on a single channel.
        let ch = supabase.channel(`msgs-${threadIds.join("__")}`);
        for (const id of threadIds) {
          ch = ch.on(
            "postgres_changes",
            { event: "INSERT", schema: "public", table: "messages", filter: `match_id=eq.${id}` },
            onInsert,
          );
        }

        ch.subscribe();
        realtimeRef.current = ch;

        return currentMatches; // no actual state change, just a read
      });
    };

    fetchAndSubscribe();

    // Cleanup: remove channel when selectedId or meId changes
    return () => {
      if (realtimeRef.current) {
        supabase.removeChannel(realtimeRef.current);
        realtimeRef.current = null;
      }
    };
  }, [meId, selectedId]); // ← ONLY these two; never `matches`

  // ── Auto-scroll to bottom ─────────────────────────────────────────────────

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]); // length change — not full messages array reference

  // ── Send message ──────────────────────────────────────────────────────────

  async function handleSend(e: FormEvent) {
    e.preventDefault(); // prevents any page reload

    const text = draftMessage.trim();
    if (!text || !selectedId || !meIdRef.current || sending) return;

    // Look up matchedUser synchronously from current state
    let matchedUser: MatchedUser | undefined;
    setMatches(curr => { matchedUser = curr.find(u => u.id === selectedId); return curr; });
    // If setMatches callback hasn't run yet, fall back to React-synced state read
    if (!matchedUser) return;

    setSending(true);
    setSendError(null);

    // 1. Clear input immediately so the box feels responsive
    setDraftMessage("");

    // 2. Optimistic message — appears instantly, no spinner, no flicker
    const tempId = `opt-${Date.now()}`;
    const optimisticMsg: ChatMessage = {
      id: tempId,
      sender_id: meIdRef.current,
      content:   text,
      is_read:   false,
      created_at: new Date().toISOString(),
    };
    setMessages(prev => [...prev, optimisticMsg]);

    // 3. Insert into Supabase
    const { data: inserted, error: msgErr } = await supabase
      .from("messages")
      .insert({
        match_id:  matchedUser.matchId,
        sender_id: meIdRef.current,
        content:   text,
        is_read:   false,
      })
      .select("id,sender_id,content,is_read,created_at")
      .single();

    if (msgErr) {
      // Roll back optimistic message, restore draft
      setMessages(prev => prev.filter(m => m.id !== tempId));
      setDraftMessage(text);
      setSendError(`Send failed: ${msgErr.message}`);
      setSending(false);
      return;
    }

    // 4. Replace optimistic placeholder with real DB row (gets real id + created_at)
    if (inserted) {
      setMessages(prev => prev.map(m => m.id === tempId ? (inserted as ChatMessage) : m));
    }

    // 5. Notify the receiver — fire and forget, never block UI
    supabase.from("notifications").insert({
      user_id: matchedUser.id,
      text:    `${myNameRef.current} sent you a message`,
      is_read: false,
    }).then(() => {});

    setSending(false);
  }

  // ── Derived ───────────────────────────────────────────────────────────────

  const selectedUser    = matches.find(u => u.id === selectedId) ?? null;
  const filteredMatches = matches.filter(u => {
    const q = searchQuery.trim().toLowerCase();
    return !q || u.name.toLowerCase().includes(q) || u.city.toLowerCase().includes(q);
  });

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="flex min-h-screen flex-col bg-gray-50">
      <Navbar notifCount={totalUnread} inboxUnread={totalUnread} />

      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col px-0 pb-16 sm:px-6 sm:py-6 md:pb-6">
        <div className="flex flex-1 overflow-hidden border-gray-100 bg-white
          sm:h-[calc(100vh-7.5rem)] sm:min-h-[540px] sm:rounded-3xl sm:border sm:shadow-sm">

          {/* ── SIDEBAR ── */}
          <aside className={`${mobileChatOpen ? "hidden md:flex" : "flex"}
            w-full flex-col border-r border-gray-100 md:w-[30%] md:min-w-[290px]`}>

            <div className="border-b border-gray-100 p-4">
              <div className="mb-3 flex items-center justify-between">
                <h1 className="text-base font-bold text-gray-900">Inbox</h1>
                {totalUnread > 0 && (
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full
                    bg-rose-500 px-1.5 text-[11px] font-semibold text-white">
                    {totalUnread}
                  </span>
                )}
              </div>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" aria-hidden />
                <input
                  type="text"
                  placeholder="Search matches…"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  className="h-10 w-full rounded-xl border border-gray-200 bg-white pl-9 pr-3
                    text-sm text-gray-900 placeholder:text-gray-400
                    focus:border-rose-400 focus:outline-none focus:ring-2 focus:ring-rose-500/15"
                />
              </div>
            </div>

            <div className="flex-1 divide-y divide-gray-100 overflow-y-auto">
              {loadingList ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="h-6 w-6 animate-spin text-rose-400" />
                </div>
              ) : filteredMatches.length === 0 ? (
                <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
                  <MessageCircleHeart className="mb-2 h-8 w-8 text-gray-300" />
                  <p className="text-sm font-medium text-gray-700">No matches yet</p>
                  <p className="mt-1 text-xs text-gray-400">Mutual matches will appear here.</p>
                </div>
              ) : (
                filteredMatches.map(user => (
                  <button
                    key={user.id}
                    type="button"
                    onClick={() => { setSelectedId(user.id); setMobileChatOpen(true); }}
                    className={`flex w-full items-start gap-3 px-4 py-3.5 text-left
                      transition-colors cursor-pointer ${
                      selectedId === user.id
                        ? "bg-rose-50/80"
                        : user.unreadCount > 0
                          ? "bg-pink-50/40 hover:bg-pink-50/70"
                          : "hover:bg-gray-50"
                    }`}
                  >
                    <div className="relative flex-shrink-0">
                      <UserAvatar user={user} />
                      {user.unreadCount > 0 && selectedId !== user.id && (
                        <span className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-rose-500 border-2 border-white" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className={`truncate text-sm ${user.unreadCount > 0 ? "font-bold text-gray-900" : "font-semibold text-gray-800"}`}>
                          {user.name}
                        </span>
                        {user.unreadCount > 0 && selectedId !== user.id && (
                          <span className="inline-flex items-center justify-center min-w-5 h-5 rounded-full
                            bg-rose-500 px-1.5 text-[10px] font-bold text-white flex-shrink-0">
                            {user.unreadCount}
                          </span>
                        )}
                      </div>
                      <span className={`mt-1 inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium ${STATUS_BADGE[user.relationship_status]}`}>
                        {user.relationship_status}
                      </span>
                      <p className="mt-0.5 truncate text-xs text-gray-400">{user.city}</p>
                    </div>
                  </button>
                ))
              )}
            </div>
          </aside>

          {/* ── CHAT WINDOW ── */}
          <section className={`${mobileChatOpen ? "flex" : "hidden md:flex"}
            min-w-0 flex-1 flex-col bg-white md:w-[70%]`}>

            {selectedUser ? (
              <>
                {/* Header */}
                <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3.5 sm:px-6">
                  <div className="flex min-w-0 items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setMobileChatOpen(false)}
                      aria-label="Back"
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full
                        text-gray-600 hover:bg-gray-100 md:hidden cursor-pointer"
                    >
                      <ArrowLeft className="h-5 w-5" />
                    </button>
                    <Link
                      href={`/profile/${selectedUser.id}`}
                      className="group flex min-w-0 items-center gap-3 cursor-pointer"
                      aria-label={`View ${selectedUser.name}'s profile`}
                    >
                      <div className="shrink-0 rounded-full transition-shadow group-hover:ring-2 group-hover:ring-rose-300">
                        <UserAvatar user={selectedUser} size="sm" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="truncate text-sm font-semibold text-gray-900 group-hover:text-rose-600 group-hover:underline sm:text-base">
                            {selectedUser.name}, {selectedUser.age}
                          </h2>
                          <span className={`inline-flex items-center rounded-full border px-2 py-0.5
                            text-[10px] font-medium ${STATUS_BADGE[selectedUser.relationship_status]}`}>
                            {selectedUser.relationship_status}
                          </span>
                        </div>
                        <p className="text-xs text-gray-400">{selectedUser.city}</p>
                      </div>
                    </Link>
                  </div>
                  <span className="hidden sm:inline-flex items-center gap-1 rounded-full
                    bg-rose-50 px-2.5 py-1 text-[11px] font-medium text-rose-600">
                    <Sparkles className="h-3 w-3" /> Matched
                  </span>
                </div>

                {/* Error banner */}
                {sendError && (
                  <ErrorBanner msg={sendError} onClose={() => setSendError(null)} />
                )}

                {/* Messages */}
                <div className="flex-1 overflow-y-auto bg-gray-50/50 px-4 py-5 sm:px-6">
                  <div className="mb-5 flex justify-center">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-gray-200
                      bg-white px-3 py-1 text-[11px] font-medium text-gray-500">
                      <Heart className="h-3 w-3 fill-rose-500 text-rose-500" />
                      Only you two can see this chat
                    </span>
                  </div>

                  {loadingMsgs ? (
                    <div className="flex justify-center py-8">
                      <Loader2 className="h-5 w-5 animate-spin text-rose-400" />
                    </div>
                  ) : messages.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-12 text-gray-400">
                      <MessageCircleHeart className="mb-3 h-8 w-8 opacity-30" />
                      <p className="text-sm font-medium">No messages yet</p>
                      <p className="text-xs mt-1">Be the first to say hello! 👋</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {messages.map(msg => {
                        // My messages → right (pink); the other user's → left (gray).
                        const isMe = msg.sender_id === meId;
                        return (
                          <div key={msg.id} className={`flex ${isMe ? "justify-end" : "justify-start"}`}>
                            <div className="max-w-[82%] sm:max-w-[70%]">
                              <div className={`rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                                isMe
                                  ? "rounded-br-sm bg-rose-500 text-white"
                                  : "rounded-bl-sm bg-gray-100 text-gray-900"
                              }`}>
                                {msg.content}
                              </div>
                              <p className={`mt-1 text-[10px] text-gray-400 ${isMe ? "text-right" : "text-left"}`}>
                                {fmtTime(msg.created_at)}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                      <div ref={messagesEndRef} />
                    </div>
                  )}
                </div>

                {/* Composer */}
                <form
                  onSubmit={handleSend}
                  className="border-t border-gray-100 bg-white px-4 py-3 sm:px-6 sm:py-4"
                >
                  <div className="flex items-center gap-2.5">
                    <input
                      type="text"
                      placeholder={`Message ${selectedUser.name.split(" ")[0]}…`}
                      value={draftMessage}
                      onChange={e => setDraftMessage(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          handleSend(e as unknown as FormEvent);
                        }
                      }}
                      autoComplete="off"
                      className="h-11 flex-1 rounded-full border border-gray-200 bg-white px-4
                        text-sm text-gray-900 placeholder:text-gray-400
                        focus:border-rose-400 focus:outline-none focus:ring-2 focus:ring-rose-500/20"
                    />
                    <button
                      type="submit"
                      disabled={!draftMessage.trim() || sending}
                      className="flex h-11 shrink-0 items-center justify-center gap-1.5
                        rounded-full bg-rose-500 px-5 text-sm font-semibold text-white
                        shadow-sm hover:bg-rose-600 active:bg-rose-700
                        disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors"
                    >
                      {sending
                        ? <Loader2 className="h-4 w-4 animate-spin" />
                        : <Send className="h-4 w-4" />}
                      <span className="hidden sm:inline">{sending ? "…" : "Send"}</span>
                    </button>
                  </div>
                </form>
              </>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
                <MessageCircleHeart className="mb-3 h-10 w-10 text-rose-300" />
                <p className="text-sm font-medium text-gray-700">Select a match to start chatting</p>
                <p className="text-xs text-gray-400 mt-1">Only mutual matches can message each other.</p>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
