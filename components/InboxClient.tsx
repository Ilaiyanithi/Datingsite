"use client";

import {
  useEffect, useRef, useState, useCallback, type FormEvent,
} from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft, Heart, MessageCircleHeart, Search, Send, Sparkles, Loader2, AlertCircle, X,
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
  lastMessageAt: string;        // latest message time, or the match's created_at
  lastMessageText: string | null;
  lastMessageFromMe: boolean;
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

/** WhatsApp-style sidebar timestamp: time today, "Yesterday", weekday, or date. */
function fmtListTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const now = new Date();
  if (d.toDateString() === now.toDateString()) {
    return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  }
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
  if (now.getTime() - d.getTime() < 7 * 86400000) {
    return d.toLocaleDateString([], { weekday: "short" });
  }
  return d.toLocaleDateString([], { month: "numeric", day: "numeric", year: "2-digit" });
}

/** Newest activity first — chats with the most recent message sit on top. */
const byRecentActivity = (a: MatchedUser, b: MatchedUser) =>
  new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime();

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
  const router       = useRouter();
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
  const [threadIds,      setThreadIds]      = useState<string[]>([]); // every matched row id involving me
  const [loadingMsgs,    setLoadingMsgs]    = useState(false);
  const [sendError,      setSendError]      = useState<string | null>(null);

  // Stable refs — never cause re-renders
  const meIdRef              = useRef("");
  const myNameRef            = useRef("");
  const matchesRef           = useRef<MatchedUser[]>([]);
  const selectedIdRef        = useRef<string | null>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const realtimeRef          = useRef<ReturnType<typeof supabase.channel> | null>(null);

  // Keep refs in sync with state
  useEffect(() => { meIdRef.current    = meId;    }, [meId]);
  useEffect(() => { myNameRef.current  = myName;  }, [myName]);
  useEffect(() => { matchesRef.current = matches; }, [matches]);
  useEffect(() => { selectedIdRef.current = selectedId; }, [selectedId]);

  const totalUnread = matches.reduce((s, m) => s + m.unreadCount, 0);

  // ── Chat selection: Instagram-DM style — nothing open until chosen ──────

  const selectedUser = matches.find(u => u.id === selectedId) ?? null;

  /** Open a chat from the sidebar and mirror it into the URL (no history spam). */
  const openMatch = useCallback((user: MatchedUser) => {
    setSelectedId(user.id);
    setMobileChatOpen(true);
    router.replace(`/inbox?matchId=${user.matchId}`, { scroll: false });
  }, [router]);

  /** Close the open chat → clean `/inbox` URL + Instagram-style empty state. */
  const closeChat = useCallback(() => {
    setSelectedId(null);
    setMobileChatOpen(false);
    setMessages([]);
    setDraftMessage("");
    router.replace("/inbox", { scroll: false });
  }, [router]);

  // Escape closes the currently open chat.
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") closeChat();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [closeChat]);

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
    // pairRows: otherUserId → { ids: every row id of the pair (canonical first),
    //                           createdAt: canonical row's timestamp (fallback
    //                           activity time for chats with no messages yet) }.
    const pairRows = new Map<string, { ids: string[]; createdAt: string }>();
    for (const row of matchRows ?? []) {
      const otherUserId = (row.sender_id === uid ? row.receiver_id : row.sender_id) as string;
      if (!otherUserId) continue;
      const entry = pairRows.get(otherUserId);
      if (entry) {
        // Legacy duplicate row for the same pair — keep it so historical
        // messages attached to it are still shown, canonical stays first.
        if (!entry.ids.includes(row.id as string)) entry.ids.push(row.id as string);
      } else {
        pairRows.set(otherUserId, { ids: [row.id as string], createdAt: row.created_at ?? new Date(0).toISOString() });
      }
    }

    const otherUserIds = [...pairRows.keys()];
    const allThreadIds = [...new Set([...pairRows.values()].flatMap(e => e.ids))];
    setThreadIds(allThreadIds);
    if (otherUserIds.length === 0) { setMatches([]); setLoadingList(false); return []; }

    const [{ data: profileRows }, { data: unreadRows }, { data: lastMsgRows }] = await Promise.all([
      supabase
        .from("profiles")
        .select("id,name,age,city,relationship_status,avatar_url")
        .in("id", otherUserIds),
      // Unread counts must cover every row id of the pair, since old messages
      // may live under a legacy duplicate match_id.
      supabase
        .from("messages")
        .select("match_id")
        .in("match_id", allThreadIds)
        .neq("sender_id", uid)
        .eq("is_read", false),
      // Latest message per thread (newest first) → sidebar ordering + preview.
      supabase
        .from("messages")
        .select("match_id,sender_id,content,created_at")
        .in("match_id", allThreadIds)
        .order("created_at", { ascending: false }),
    ]);

    // match_id → otherUserId, so unread rows roll up per pair.
    const matchIdToPair = new Map<string, string>();
    for (const [pid, entry] of pairRows) {
      for (const mid of entry.ids) matchIdToPair.set(mid, pid);
    }
    const unreadByPair: Record<string, number> = {};
    (unreadRows ?? []).forEach(r => {
      const pid = matchIdToPair.get(r.match_id as string);
      if (!pid) return;
      unreadByPair[pid] = (unreadByPair[pid] ?? 0) + 1;
    });

    // First row per match_id in the desc-ordered result is that thread's newest message.
    const lastByMatchId = new Map<string, { sender_id: string; content: string; created_at: string }>();
    (lastMsgRows ?? []).forEach(r => {
      const mid = r.match_id as string;
      if (!lastByMatchId.has(mid)) {
        lastByMatchId.set(mid, {
          sender_id: r.sender_id as string,
          content: r.content as string,
          created_at: r.created_at as string,
        });
      }
    });

    // Roll the newest message of the pair into per-pair activity fields;
    // pairs with no messages fall back to the match row's created_at.
    const activityByPair = new Map<string, { at: string; text: string | null; fromMe: boolean }>();
    for (const [pid, entry] of pairRows) {
      let best: { sender_id: string; content: string; created_at: string } | null = null;
      for (const mid of entry.ids) {
        const cand = lastByMatchId.get(mid);
        if (cand && (!best || new Date(cand.created_at).getTime() > new Date(best.created_at).getTime())) {
          best = cand;
        }
      }
      activityByPair.set(pid, best
        ? { at: best.created_at, text: best.content, fromMe: best.sender_id === uid }
        : { at: entry.createdAt, text: null, fromMe: false });
    }

    const profileMap = new Map((profileRows ?? []).map(p => [p.id as string, p]));
    const list: MatchedUser[] = otherUserIds
      .map(pid => {
        const p = profileMap.get(pid);
        if (!p) return null;
        const entry  = pairRows.get(pid)!;
        const act    = activityByPair.get(pid)!;
        return {
          ...(p as object),
          id: p.id as string,
          matchId: entry.ids[0],        // canonical (oldest) row for the pair
          matchIds: entry.ids,
          unreadCount: unreadByPair[pid] ?? 0,
          lastMessageAt: act.at,
          lastMessageText: act.text,
          lastMessageFromMe: act.fromMe,
        } as MatchedUser;
      })
      .filter((x): x is MatchedUser => x !== null)
      // Most recent activity first — chats messaged today sit above older ones.
      .sort(byRecentActivity);

    setMatches(list);
    setLoadingList(false);
    return list;
  }, []);

  // ── Live sidebar activity: bump a chat to the top on new activity ────────

  /** Record new message activity for a pair and re-sort the sidebar instantly. */
  const touchMatchActivity = useCallback((
    matchId: string,
    createdAt: string,
    content: string,
    fromMe: boolean,
    incrementUnread = false,
  ) => {
    setMatches(prev => {
      const idx = prev.findIndex(u => u.matchIds.includes(matchId));
      if (idx === -1) return prev;
      const chatIsOpen = prev[idx].id === selectedIdRef.current;
      const updated: MatchedUser = {
        ...prev[idx],
        lastMessageAt: createdAt,
        lastMessageText: content,
        lastMessageFromMe: fromMe,
        // Incoming message on a chat that is NOT open → live unread badge.
        unreadCount: prev[idx].unreadCount + (incrementUnread && !chatIsOpen ? 1 : 0),
      };
      const next = prev.filter((_, i) => i !== idx);
      next.unshift(updated);
      return next.sort(byRecentActivity);
    });
  }, []);

  // Watch INSERTs across ALL my threads (not just the open chat) so any
  // incoming message bumps that chat to the top of the sidebar in real time.
  useEffect(() => {
    if (!meId || threadIds.length === 0) return;
    const ch = supabase
      .channel(`inbox-sidebar-${meId}`)
      .on("postgres_changes", {
        event: "INSERT", schema: "public", table: "messages",
        filter: `match_id=in.(${threadIds.join(",")})`,
      }, (payload) => {
        const msg = payload.new as {
          match_id: string; sender_id: string; content: string; created_at: string;
        };
        if (!msg?.match_id || !msg.created_at) return;
        const fromMe = msg.sender_id === meIdRef.current;
        touchMatchActivity(
          msg.match_id, msg.created_at, msg.content ?? "", fromMe, !fromMe,
        );
      })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [meId, threadIds, touchMatchActivity]);

  // ── On mount: boot ────────────────────────────────────────────────────────

  useEffect(() => {
    void (async () => {
      try {
        const user = await getCurrentUser();
        if (!user) { setLoadingList(false); return; }
        setMeId(user.id);
        meIdRef.current = user.id;

        // Run profile name lookup and match list loading in parallel
        const [{ data: me }, list] = await Promise.all([
          supabase.from("profiles").select("name").eq("id", user.id).single(),
          loadMatches(user.id),
        ]);

        const name = me?.name ?? "Someone";
        setMyName(name);
        myNameRef.current = name;

        const matchIdParam = searchParams.get("matchId");
        if (matchIdParam) {
          // Only an explicit ?matchId= deep link (e.g. "Send Message" from the
          // match popup) auto-opens a chat. Plain /inbox keeps nothing selected.
          const target = list.find(u => u.matchIds.includes(matchIdParam) || u.matchId === matchIdParam);
          if (target) { setSelectedId(target.id); setMobileChatOpen(true); }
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

          // Append only if not already present (deduplicates with optimistic temp-* / opt-* messages)
          setMessages(prev => {
            if (prev.some(m => m.id === newMsg.id)) return prev;
            const optIdx = prev.findIndex(
              m =>
                (m.id.startsWith("temp-") || m.id.startsWith("opt-")) &&
                m.content === newMsg.content &&
                m.sender_id === newMsg.sender_id
            );
            if (optIdx !== -1) {
              const next = [...prev];
              next[optIdx] = { ...newMsg };
              return next;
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

  // ── Auto-scroll only the internal messages container ──────────────────────

  useEffect(() => {
    const el = messagesContainerRef.current;
    if (!el) return;
    el.scrollTo({
      top: el.scrollHeight,
      behavior: "smooth",
    });
  }, [messages.length, selectedId]); // scroll only when messages change or thread switches

  // ── Instant optimistic send message (zero blocking) ───────────────────────

  function handleSend(e: FormEvent) {
    e.preventDefault();

    const text = draftMessage.trim();
    const myId = meIdRef.current;
    if (!text || !selectedId || !myId) return;

    const matchedUser = matchesRef.current.find(u => u.id === selectedId);
    if (!matchedUser) return;

    // 1. Clear input & show message instantaneously (never disable input)
    const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const optimisticMsg: ChatMessage = {
      id: tempId,
      sender_id: myId,
      content: text,
      is_read: false,
      created_at: new Date().toISOString(),
    };

    setDraftMessage("");
    setSendError(null);
    setMessages(prev => [...prev, optimisticMsg]);

    // 2. Persist to Supabase in the background without blocking UI
    supabase
      .from("messages")
      .insert({
        match_id: matchedUser.matchId,
        sender_id: myId,
        content: text,
        is_read: false,
      })
      .select("id,sender_id,content,is_read,created_at")
      .single()
      .then(({ data: inserted, error: msgErr }) => {
        if (msgErr) {
          // Roll back only the failed optimistic message and show error toast
          setMessages(prev => prev.filter(m => m.id !== tempId));
          setSendError(`Message failed to send: ${msgErr.message}`);
          return;
        }
        if (inserted) {
          const realMsg = inserted as ChatMessage;
          setMessages(prev => {
            // If Realtime already inserted the real DB row, just drop the temp copy
            if (prev.some(m => m.id === realMsg.id)) {
              return prev.filter(m => m.id !== tempId);
            }
            return prev.map(m => (m.id === tempId ? realMsg : m));
          });
          // Sent just now → this chat jumps to the top of the sidebar instantly
          // (the global sidebar channel also fires; both write the same values).
          touchMatchActivity(
            matchedUser.matchId,
            realMsg.created_at ?? new Date().toISOString(),
            text,
            true,
          );
        }
      });

    // 3. Fire notification asynchronously without blocking
    supabase
      .from("notifications")
      .insert({
        user_id: matchedUser.id,
        text: `${myNameRef.current || "Someone"} sent you a message`,
        is_read: false,
      })
      .then(() => {});
  }

  // ── Derived ───────────────────────────────────────────────────────────────

  const filteredMatches = matches.filter(u => {
    const q = searchQuery.trim().toLowerCase();
    return !q || u.name.toLowerCase().includes(q) || u.city.toLowerCase().includes(q);
  });

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-gray-50">
      <Navbar notifCount={totalUnread} inboxUnread={totalUnread} />

      <main className="mx-auto flex h-[calc(100dvh-64px)] w-full max-w-7xl flex-1 min-h-0 flex-col overflow-hidden px-0 pb-16 sm:px-6 sm:py-4 md:pb-4">
        <div className="flex h-full min-h-0 flex-1 overflow-hidden border-gray-100 bg-white
          sm:rounded-3xl sm:border sm:shadow-sm">

          {/* ── SIDEBAR ── */}
          <aside className={`${mobileChatOpen ? "hidden md:flex" : "flex"}
            h-full min-h-0 w-full flex-col overflow-hidden border-r border-gray-100 md:w-[30%] md:min-w-[290px]`}>

            <div className="shrink-0 border-b border-gray-100 p-4">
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

            <div className="min-h-0 flex-1 divide-y divide-gray-100 overflow-y-auto">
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
                    onClick={() => openMatch(user)}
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
                        <span className={`min-w-0 truncate text-sm ${user.unreadCount > 0 ? "font-bold text-gray-900" : "font-semibold text-gray-800"}`}>
                          {user.name}
                        </span>
                        <span className="flex flex-col items-end gap-1 flex-shrink-0">
                          <span className="text-[10px] leading-none text-gray-400">
                            {fmtListTime(user.lastMessageAt)}
                          </span>
                          {user.unreadCount > 0 && selectedId !== user.id && (
                            <span className="inline-flex items-center justify-center min-w-5 h-5 rounded-full
                              bg-rose-500 px-1.5 text-[10px] font-bold text-white">
                              {user.unreadCount}
                            </span>
                          )}
                        </span>
                      </div>
                      <span className={`mt-1 inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium ${STATUS_BADGE[user.relationship_status]}`}>
                        {user.relationship_status}
                      </span>
                      <p className="mt-0.5 truncate text-xs text-gray-400">
                        {user.lastMessageText
                          ? `${user.lastMessageFromMe ? "You: " : ""}${user.lastMessageText}`
                          : user.city}
                      </p>
                    </div>
                  </button>
                ))
              )}
            </div>
          </aside>

          {/* ── CHAT WINDOW ── */}
          <section className={`${mobileChatOpen ? "flex" : "hidden md:flex"}
            h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-white md:w-[70%]`}>

            {selectedUser ? (
              <>
                {/* Header */}
                <div className="shrink-0 flex items-center justify-between border-b border-gray-100 px-4 py-3.5 sm:px-6">
                  <div className="flex min-w-0 items-center gap-3">
                    <button
                      type="button"
                      onClick={closeChat}
                      aria-label="Back to matches"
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
                  <div className="flex items-center gap-2">
                    <span className="hidden sm:inline-flex items-center gap-1 rounded-full
                      bg-rose-50 px-2.5 py-1 text-[11px] font-medium text-rose-600">
                      <Sparkles className="h-3 w-3" /> Matched
                    </span>
                    <button
                      type="button"
                      onClick={closeChat}
                      aria-label="Close chat"
                      title="Close chat (Esc)"
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full
                        border border-gray-200 text-gray-500 hover:bg-gray-100 hover:text-gray-700
                        transition-colors cursor-pointer"
                    >
                      <X size={18} />
                    </button>
                  </div>
                </div>

                {/* Error banner */}
                {sendError && (
                  <div className="shrink-0">
                    <ErrorBanner msg={sendError} onClose={() => setSendError(null)} />
                  </div>
                )}

                {/* Messages */}
                <div
                  ref={messagesContainerRef}
                  className="min-h-0 flex-1 overflow-y-auto bg-gray-50/50 px-4 py-5 sm:px-6"
                >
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
                    </div>
                  )}
                </div>

                {/* Composer */}
                <form
                  onSubmit={handleSend}
                  className="shrink-0 border-t border-gray-100 bg-white px-4 py-3 sm:px-6 sm:py-4"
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
                      disabled={!draftMessage.trim()}
                      className="flex h-11 shrink-0 items-center justify-center gap-1.5
                        rounded-full bg-rose-500 px-5 text-sm font-semibold text-white
                        shadow-sm hover:bg-rose-600 active:bg-rose-700
                        disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors"
                    >
                      <Send className="h-4 w-4" />
                      <span className="hidden sm:inline">Send</span>
                    </button>
                  </div>
                </form>
              </>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
                <MessageCircleHeart className="mb-4 h-14 w-14 text-gray-300" strokeWidth={1.5} />
                <p className="text-lg font-semibold text-gray-800">Your Messages</p>
                <p className="mt-1 text-sm text-gray-400">Select a match from the left to start chatting.</p>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
