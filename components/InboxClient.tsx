"use client";

import { useEffect, useRef, useState, useCallback, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft, Heart, MessageCircleHeart, Search, Send, Sparkles, Loader2,
} from "lucide-react";
import Navbar from "@/components/Navbar";
import { supabase } from "@/lib/supabase";

// ─── Types ───────────────────────────────────────────────────────────────────

type RelStatus =
  | "Friendship" | "Situationship" | "Benching"
  | "Living Together" | "Casual" | "Serious";

interface MatchedUser {
  id: string;             // their profile id
  matchId: string;        // the matches row id
  name: string; age: number; city: string;
  relationship_status: RelStatus;
  avatar_url: string | null;
}

interface ChatMessage {
  id: string; sender_id: string; content: string; created_at: string;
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
  "from-rose-400 to-pink-500","from-pink-500 to-fuchsia-500",
  "from-rose-500 to-orange-400","from-fuchsia-400 to-rose-500",
];

// ─── Helpers ─────────────────────────────────────────────────────────────────

const getInits = (name:string) =>
  name.trim().split(/\s+/).filter(Boolean).map(w=>w[0]?.toUpperCase()??"").slice(0,2).join("")||"?";

const fmtTime = (iso:string) =>
  new Date(iso).toLocaleTimeString([],{hour:"numeric",minute:"2-digit"});

const avatarGrad = (name:string) => GRADS[name.length%GRADS.length];

// ─── Avatar ───────────────────────────────────────────────────────────────────

function UserAvatar({ user, size="md" }: { user:MatchedUser; size?:"sm"|"md" }) {
  const dim = size==="sm" ? "h-11 w-11" : "h-12 w-12";
  if (user.avatar_url)
    return <img src={user.avatar_url} alt={user.name} className={`${dim} rounded-full object-cover`}/>;
  return (
    <div className={`${dim} flex items-center justify-center rounded-full text-sm
      bg-gradient-to-br ${avatarGrad(user.name)} font-semibold text-white`}>
      {getInits(user.name)}
    </div>
  );
}

// ─── Component ───────────────────────────────────────────────────────────────

export function InboxClient() {
  const searchParams = useSearchParams();

  const [meId,          setMeId]          = useState("");
  const [matches,       setMatches]       = useState<MatchedUser[]>([]);
  const [selectedId,    setSelectedId]    = useState<string|null>(null); // their profile id
  const [messages,      setMessages]      = useState<ChatMessage[]>([]);
  const [draftMessage,  setDraftMessage]  = useState("");
  const [searchQuery,   setSearchQuery]   = useState("");
  const [mobileChatOpen,setMobileChatOpen]= useState(false);
  const [loadingList,   setLoadingList]   = useState(true);
  const [loadingMsgs,   setLoadingMsgs]   = useState(false);
  const [sending,       setSending]       = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const realtimeRef    = useRef<ReturnType<typeof supabase.channel>|null>(null);

  // ── Load matched users ────────────────────────────────────────────────────

  const loadMatches = useCallback(async (uid: string): Promise<MatchedUser[]> => {
    setLoadingList(true);

    // Both directions: I sent or they sent
    const [{ data: sentRows }, { data: receivedRows }] = await Promise.all([
      supabase.from("matches").select("id,receiver_id").eq("sender_id",uid).eq("status","matched"),
      supabase.from("matches").select("id,sender_id").eq("receiver_id",uid).eq("status","matched"),
    ]);

    const entries: { profileId:string; matchId:string }[] = [
      ...(sentRows??[]).map(r=>({ profileId:r.receiver_id as string, matchId:r.id as string })),
      ...(receivedRows??[]).map(r=>({ profileId:r.sender_id as string, matchId:r.id as string })),
    ];

    // De-duplicate by profileId
    const seen = new Set<string>();
    const unique = entries.filter(e => { if (seen.has(e.profileId)) return false; seen.add(e.profileId); return true; });

    if (unique.length === 0) { setMatches([]); setLoadingList(false); return []; }

    const { data: profileRows } = await supabase
      .from("profiles").select("id,name,age,city,relationship_status,avatar_url")
      .in("id", unique.map(e=>e.profileId));

    const profileMap = new Map((profileRows??[]).map(p=>[p.id as string, p]));
    const list: MatchedUser[] = unique.map(e => {
      const p = profileMap.get(e.profileId)!;
      return { ...p, matchId: e.matchId } as MatchedUser;
    }).filter(Boolean);

    setMatches(list);
    setLoadingList(false);
    return list;
  }, []);

  // ── On mount: load matches, then honour ?matchId= URL param ──────────────

  useEffect(() => {
    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (!user) return;
      setMeId(user.id);
      const list = await loadMatches(user.id);

      // Auto-open thread from URL param
      const matchIdParam = searchParams.get("matchId");
      if (matchIdParam) {
        const target = list.find(u => u.matchId === matchIdParam);
        if (target) { setSelectedId(target.id); setMobileChatOpen(true); }
      } else if (list.length > 0) {
        // Default: open first conversation on desktop
        setSelectedId(list[0].id);
      }
    });
  }, [loadMatches, searchParams]);

  // ── Load messages + real-time subscription ────────────────────────────────

  const loadMessages = useCallback(async (uid:string, theirId:string) => {
    setLoadingMsgs(true);
    const convId = [uid, theirId].sort().join("_");

    const { data } = await supabase
      .from("messages").select("id,sender_id,content,created_at")
      .eq("conversation_id", convId).order("created_at",{ascending:true});

    setMessages((data as ChatMessage[]) ?? []);
    setLoadingMsgs(false);

    if (realtimeRef.current) supabase.removeChannel(realtimeRef.current);

    const ch = supabase
      .channel(`conv:${convId}`)
      .on("postgres_changes",{
        event:"INSERT", schema:"public", table:"messages",
        filter:`conversation_id=eq.${convId}`,
      }, payload => {
        setMessages(prev => [...prev, payload.new as ChatMessage]);
      })
      .subscribe();

    realtimeRef.current = ch;
  }, []);

  useEffect(() => {
    if (meId && selectedId) loadMessages(meId, selectedId);
    return () => { if (realtimeRef.current) supabase.removeChannel(realtimeRef.current); };
  }, [meId, selectedId, loadMessages]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior:"smooth" });
  }, [messages]);

  // ── Send ─────────────────────────────────────────────────────────────────

  async function handleSend(e: FormEvent) {
    e.preventDefault();
    const text = draftMessage.trim();
    if (!text || !selectedId || !meId || sending) return;
    setSending(true);
    setDraftMessage("");
    const convId = [meId, selectedId].sort().join("_");
    await supabase.from("messages").insert({ conversation_id:convId, sender_id:meId, content:text });
    setSending(false);
  }

  // ── Derived ───────────────────────────────────────────────────────────────

  const selectedUser   = matches.find(u => u.id === selectedId) ?? null;
  const filteredMatches = matches.filter(u => {
    const q = searchQuery.trim().toLowerCase();
    return !q || u.name.toLowerCase().includes(q) || u.city.toLowerCase().includes(q);
  });

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="flex min-h-screen flex-col bg-gray-50">
      <Navbar notifCount={0}/>

      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col px-0 pb-16 sm:px-6 sm:py-6 md:pb-6">
        <div className="flex flex-1 overflow-hidden border-gray-100 bg-white
          sm:h-[calc(100vh-7.5rem)] sm:min-h-[540px] sm:rounded-3xl sm:border sm:shadow-sm">

          {/* SIDEBAR */}
          <aside className={`${mobileChatOpen?"hidden md:flex":"flex"} w-full flex-col border-r border-gray-100 md:w-[30%] md:min-w-[290px]`}>
            <div className="border-b border-gray-100 p-4">
              <div className="mb-3 flex items-center justify-between">
                <h1 className="text-base font-bold text-gray-900">Inbox</h1>
                {matches.length > 0 && (
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-100 px-1.5 text-[11px] font-semibold text-rose-600">
                    {matches.length}
                  </span>
                )}
              </div>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" aria-hidden/>
                <input type="text" placeholder="Search matches…" value={searchQuery}
                  onChange={e=>setSearchQuery(e.target.value)}
                  className="h-10 w-full rounded-xl border border-gray-200 bg-gray-50 pl-9 pr-3 text-sm placeholder:text-gray-400 focus:border-rose-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/15"/>
              </div>
            </div>

            <div className="flex-1 divide-y divide-gray-100 overflow-y-auto">
              {loadingList ? (
                <div className="flex items-center justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-rose-400"/></div>
              ) : filteredMatches.length === 0 ? (
                <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
                  <MessageCircleHeart className="mb-2 h-8 w-8 text-gray-300"/>
                  <p className="text-sm font-medium text-gray-700">No matches yet</p>
                  <p className="mt-1 text-xs text-gray-400">Mutual matches will appear here.</p>
                </div>
              ) : (
                filteredMatches.map(user => (
                  <button key={user.id} type="button"
                    onClick={() => { setSelectedId(user.id); setMobileChatOpen(true); }}
                    className={`flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors cursor-pointer ${selectedId===user.id?"bg-rose-50/80":"hover:bg-gray-50"}`}>
                    <UserAvatar user={user}/>
                    <div className="min-w-0 flex-1">
                      <span className="truncate text-sm font-semibold text-gray-900 block">{user.name}</span>
                      <span className={`mt-1 inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium ${STATUS_BADGE[user.relationship_status]}`}>
                        {user.relationship_status}
                      </span>
                      <p className="mt-1 truncate text-xs text-gray-400">{user.city}</p>
                    </div>
                  </button>
                ))
              )}
            </div>
          </aside>

          {/* CHAT WINDOW */}
          <section className={`${mobileChatOpen?"flex":"hidden md:flex"} min-w-0 flex-1 flex-col bg-white md:w-[70%]`}>
            {selectedUser ? (
              <>
                {/* Header */}
                <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3.5 sm:px-6">
                  <div className="flex min-w-0 items-center gap-3">
                    <button type="button" onClick={() => setMobileChatOpen(false)} aria-label="Back"
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-gray-600 hover:bg-gray-100 md:hidden cursor-pointer">
                      <ArrowLeft className="h-5 w-5"/>
                    </button>
                    <UserAvatar user={selectedUser} size="sm"/>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="truncate text-sm font-semibold text-gray-900 sm:text-base">{selectedUser.name}, {selectedUser.age}</h2>
                        <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium ${STATUS_BADGE[selectedUser.relationship_status]}`}>
                          {selectedUser.relationship_status}
                        </span>
                      </div>
                      <p className="text-xs text-gray-400">{selectedUser.city}</p>
                    </div>
                  </div>
                  <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-1 text-[11px] font-medium text-rose-600">
                    <Sparkles className="h-3 w-3"/> Matched
                  </span>
                </div>

                {/* Messages */}
                <div className="flex-1 overflow-y-auto bg-gray-50/50 px-4 py-5 sm:px-6">
                  <div className="mb-5 flex justify-center">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-white px-3 py-1 text-[11px] font-medium text-gray-500">
                      <Heart className="h-3 w-3 fill-rose-500 text-rose-500"/> Only you two can see this chat
                    </span>
                  </div>

                  {loadingMsgs ? (
                    <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-rose-400"/></div>
                  ) : messages.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-12 text-gray-400">
                      <MessageCircleHeart className="mb-3 h-8 w-8 opacity-30"/>
                      <p className="text-sm font-medium">No messages yet</p>
                      <p className="text-xs mt-1">Be the first to say hello! 👋</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {messages.map(msg => {
                        const isMe = msg.sender_id === meId;
                        return (
                          <div key={msg.id} className={`flex ${isMe?"justify-end":"justify-start"}`}>
                            <div className="max-w-[82%] sm:max-w-[70%]">
                              <div className={`rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${isMe?"rounded-br-sm bg-rose-500 text-white":"rounded-bl-sm bg-gray-100 text-gray-900"}`}>
                                {msg.content}
                              </div>
                              <p className={`mt-1 text-[10px] text-gray-400 ${isMe?"text-right":"text-left"}`}>
                                {fmtTime(msg.created_at)}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                      <div ref={messagesEndRef}/>
                    </div>
                  )}
                </div>

                {/* Composer */}
                <form onSubmit={handleSend} className="border-t border-gray-100 bg-white px-4 py-3 sm:px-6 sm:py-4">
                  <div className="flex items-center gap-2.5">
                    <input type="text" placeholder={`Message ${selectedUser.name.split(" ")[0]}…`}
                      value={draftMessage} onChange={e=>setDraftMessage(e.target.value)}
                      className="h-11 flex-1 rounded-full border border-gray-200 bg-gray-50 px-4 text-sm placeholder:text-gray-400 focus:border-rose-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/20"/>
                    <button type="submit" disabled={!draftMessage.trim()||sending}
                      className="flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-full bg-rose-500 px-5 text-sm font-semibold text-white shadow-sm hover:bg-rose-600 active:bg-rose-700 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors">
                      {sending ? <Loader2 className="h-4 w-4 animate-spin"/> : <Send className="h-4 w-4"/>}
                      <span className="hidden sm:inline">{sending?"…":"Send"}</span>
                    </button>
                  </div>
                </form>
              </>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
                <MessageCircleHeart className="mb-3 h-10 w-10 text-rose-300"/>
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
