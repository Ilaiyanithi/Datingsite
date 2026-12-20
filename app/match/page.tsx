"use client";

import { useState, useEffect, useCallback, useRef, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  X, Heart, MessageCircle, MapPin, ChevronDown,
  Sparkles, Loader2, Send, UserCheck, UserX, Clock,
} from "lucide-react";
import SparksNav, { AuthGuard } from "../components/SparksNav";
import { supabase, getCurrentUser } from "@/lib/supabase";
import { runMatchFlow, acceptMatchRequest } from "@/lib/matchFlow";

// ─── Types ───────────────────────────────────────────────────────────────────

type RelStatus =
  | "All" | "Friendship" | "Situationship" | "Benching"
  | "Living Together" | "Casual" | "Serious";

interface Profile {
  id: string; name: string; age: number; city: string;
  relationship_status: Exclude<RelStatus, "All">; bio: string; avatar_url: string | null;
}

interface MatchRequest {
  matchId: string;
  profile: Profile;
}

interface MyMatch {
  matchId: string;
  profile: Profile;
}

// ─── Constants ───────────────────────────────────────────────────────────────

const FILTER_OPTIONS: RelStatus[] = [
  "All", "Friendship", "Situationship", "Benching", "Living Together", "Casual", "Serious",
];

const STATUS_STYLES: Record<Exclude<RelStatus, "All">, string> = {
  Friendship: "bg-blue-100 text-blue-700 border-blue-200",
  Situationship: "bg-purple-100 text-purple-700 border-purple-200",
  Benching: "bg-yellow-100 text-yellow-700 border-yellow-200",
  "Living Together": "bg-green-100 text-green-700 border-green-200",
  Casual: "bg-orange-100 text-orange-700 border-orange-200",
  Serious: "bg-rose-100 text-rose-700 border-rose-200",
};

const GRADS = [
  "from-rose-400 to-pink-500", "from-pink-500 to-fuchsia-500",
  "from-rose-500 to-orange-400", "from-fuchsia-400 to-rose-500",
];

// ─── Avatar ───────────────────────────────────────────────────────────────────

function Avatar({ profile, className = "" }: { profile: Profile; className?: string }) {
  if (profile.avatar_url)
    return <img src={profile.avatar_url} alt={profile.name} className={`object-cover ${className}`} />;
  const ini = profile.name.trim().split(/\s+/).map(w => w[0]?.toUpperCase() ?? "").slice(0, 2).join("") || "?";
  return (
    <div className={`flex items-center justify-center bg-gradient-to-br
      ${GRADS[profile.name.length % GRADS.length]} text-white font-bold select-none ${className}`}>
      {ini}
    </div>
  );
}

// ─── Mutual-match popup ───────────────────────────────────────────────────────

function MutualPopup({
  profile, matchId, myAvatarUrl, myInitials, onMessage, onDismiss,
}: {
  profile: Profile; matchId: string; myAvatarUrl: string | null; myInitials: string;
  onMessage: (id: string) => void; onDismiss: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm px-5">
      <div className="w-full max-w-[360px] bg-white rounded-3xl overflow-hidden shadow-2xl animate-[popIn_0.25s_ease-out]">
        <div className="bg-gradient-to-br from-rose-400 via-pink-400 to-orange-300 px-6 pt-8 pb-14 flex flex-col items-center text-white">
          <div className="flex items-center gap-1 mb-1">
            <Sparkles size={18} className="text-yellow-200" />
            <span className="text-xs font-bold uppercase tracking-widest text-rose-100">It&apos;s a Match!</span>
            <Sparkles size={18} className="text-yellow-200" />
          </div>
          <h2 className="text-2xl font-extrabold mt-1">You &amp; {profile.name}</h2>
          <p className="text-sm text-rose-100 mt-1">You both liked each other 💘</p>
        </div>
        <div className="flex justify-center -mt-10 mb-5">
          {myAvatarUrl
            ? <img src={myAvatarUrl} alt="You" className="w-20 h-20 rounded-full object-cover ring-4 ring-white shadow-md" />
            : <div className="w-20 h-20 rounded-full ring-4 ring-white shadow-md bg-gradient-to-br from-rose-400 to-pink-500 flex items-center justify-center text-white font-bold text-lg">{myInitials}</div>}
          <div className="w-20 h-20 rounded-full ring-4 ring-white shadow-md -ml-4 overflow-hidden">
            <Avatar profile={profile} className="w-full h-full text-lg" />
          </div>
        </div>
        <div className="px-6 pb-7 flex flex-col gap-3">
          <button onClick={() => onMessage(matchId)}
            className="flex items-center justify-center gap-2 w-full py-3 rounded-full bg-rose-500 text-white text-sm font-bold hover:bg-rose-600 active:scale-95 transition-all">
            <Send size={15} /> Send Message
          </button>
          <button onClick={onDismiss}
            className="w-full py-2.5 rounded-full border border-gray-200 text-sm font-semibold text-gray-600 hover:bg-gray-50 active:scale-95 transition-all">
            Keep Browsing
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Requests tab ────────────────────────────────────────────────────────────

function RequestsTab({
  requests, loading, onAccept, onDecline,
}: {
  requests: MatchRequest[]; loading: boolean;
  onAccept: (req: MatchRequest) => void;
  onDecline: (req: MatchRequest) => void;
}) {
  if (loading) return <div className="flex items-center justify-center py-20"><Loader2 size={28} className="animate-spin text-rose-400" /></div>;
  if (requests.length === 0) return (
    <div className="flex flex-col items-center justify-center py-20 text-gray-400">
      <Clock size={48} className="mb-4 opacity-20" />
      <p className="text-sm font-medium">No pending requests yet.</p>
      <p className="text-xs mt-1 text-gray-400">When someone likes you, it appears here.</p>
    </div>
  );

  return (
    <div className="space-y-3 pb-6">
      {requests.map(req => (
        <div key={req.matchId} className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden flex gap-3 p-3">
          <div className="w-16 h-16 rounded-xl overflow-hidden flex-shrink-0">
            <Avatar profile={req.profile} className="w-full h-full text-xl" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold text-gray-900">{req.profile.name}, {req.profile.age}</p>
            <p className="text-xs text-gray-400 flex items-center gap-0.5 mt-0.5"><MapPin size={10} />{req.profile.city}</p>
            <span className={`mt-1 inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full border ${STATUS_STYLES[req.profile.relationship_status]}`}>
              {req.profile.relationship_status}
            </span>
          </div>
          <div className="flex flex-col gap-2 flex-shrink-0 justify-center">
            <button onClick={() => onAccept(req)}
              className="flex items-center gap-1 px-3 py-1.5 rounded-full bg-rose-500 text-white text-xs font-semibold hover:bg-rose-600 active:scale-95 transition-all">
              <UserCheck size={13} /> Accept
            </button>
            <button onClick={() => onDecline(req)}
              className="flex items-center gap-1 px-3 py-1.5 rounded-full border border-gray-200 text-gray-500 text-xs font-medium hover:bg-gray-50 active:scale-95 transition-all">
              <UserX size={13} /> Decline
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── My Matches tab ──────────────────────────────────────────────────────────

function MyMatchesTab({
  matches, loading, onMessage,
}: {
  matches: MyMatch[]; loading: boolean; onMessage: (matchId: string) => void;
}) {
  if (loading) return <div className="flex items-center justify-center py-20"><Loader2 size={28} className="animate-spin text-rose-400" /></div>;
  if (matches.length === 0) return (
    <div className="flex flex-col items-center justify-center py-20 text-gray-400">
      <Heart size={48} className="mb-4 opacity-20" />
      <p className="text-sm font-medium">No mutual matches yet.</p>
    </div>
  );

  return (
    <div className="grid grid-cols-2 gap-3 pb-6">
      {matches.map(m => (
        <div key={m.matchId} className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden flex flex-col">
          <div className="relative">
            <div className="w-full h-36 overflow-hidden">
              <Avatar profile={m.profile} className="w-full h-full text-2xl" />
            </div>
            <span className={`absolute top-2 left-2 text-[10px] font-bold px-2 py-0.5 rounded-full border ${STATUS_STYLES[m.profile.relationship_status]}`}>
              {m.profile.relationship_status}
            </span>
          </div>
          <div className="px-3 py-2.5 flex flex-col flex-1">
            <p className="text-sm font-bold text-gray-900 leading-tight">{m.profile.name}, {m.profile.age}</p>
            <p className="text-xs text-gray-400 mt-0.5 flex items-center gap-0.5"><MapPin size={10} />{m.profile.city}</p>
            <button onClick={() => onMessage(m.matchId)}
              className="mt-2.5 flex items-center justify-center gap-1 py-1.5 rounded-full bg-rose-500 text-white text-xs font-semibold hover:bg-rose-600 active:scale-95 transition-all">
              <MessageCircle size={12} /> Message
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

type TabId = "discover" | "requests" | "matches";

export default function MatchPage() {
  return (
    <Suspense fallback={null}>
      <MatchInner />
    </Suspense>
  );
}

function MatchInner() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [meId, setMeId] = useState("");
  const [myName, setMyName] = useState("");
  const [myAvatarUrl, setMyAvatarUrl] = useState<string | null>(null);
  const [deck, setDeck] = useState<Profile[]>([]);
  const [requests, setRequests] = useState<MatchRequest[]>([]);
  const [myMatches, setMyMatches] = useState<MyMatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<TabId>("discover");
  const [filter, setFilter] = useState<RelStatus>("All");
  const [filterOpen, setFilterOpen] = useState(false);
  const [cardIndex, setCardIndex] = useState(0);
  const [popup, setPopup] = useState<{ profile: Profile; matchId: string } | null>(null);
  const [skipAnim, setSkipAnim] = useState(false);
  const [matchAnim, setMatchAnim] = useState(false);
  const [acting, setActing] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);
  const realtimeRef = useRef<ReturnType<typeof supabase.channel> | null>(null);

  const myInitials = myName.trim().split(/\s+/).map(w => w[0]?.toUpperCase() ?? "").slice(0, 2).join("") || "?";

  // Handle ?tab= from notification deep-links
  useEffect(() => {
    const t = searchParams.get("tab") as TabId | null;
    if (t === "requests" || t === "matches") setTab(t);
  }, [searchParams]);

  // ── Load everything ───────────────────────────────────────────────────────

  const loadAll = useCallback(async (uid: string) => {
    setLoading(true);
    try {

      // Fetch current user profile, matched rows (canonical oldest-first), all profiles, sent & received rows in parallel
      const [
        { data: me },
        { data: matchedRows, error: matchedErr },
        { data: allProfiles },
        { data: sentRows },
        { data: receivedRows },
      ] = await Promise.all([
        supabase.from("profiles").select("name,avatar_url").eq("id", uid).single(),
        supabase
          .from("matches")
          .select("id,sender_id,receiver_id,status,created_at")
          .eq("status", "matched")
          .or(`sender_id.eq.${uid},receiver_id.eq.${uid}`)
          .order("created_at", { ascending: true })
          .order("id", { ascending: true }),
        supabase.from("profiles").select("id,name,age,city,relationship_status,bio,avatar_url").neq("id", uid),
        supabase.from("matches").select("sender_id,receiver_id,status,id,created_at").eq("sender_id", uid)
          .order("created_at", { ascending: true }).order("id", { ascending: true }),
        supabase.from("matches").select("sender_id,receiver_id,status,id,created_at").eq("receiver_id", uid)
          .order("created_at", { ascending: true }).order("id", { ascending: true }),
      ]);

      if (me) {
        setMyName(me.name ?? "");
        setMyAvatarUrl(me.avatar_url);
      }

      if (matchedErr) {
        setPageError(`Failed to load matches: ${matchedErr.message}`);
      }

      // Deduplicate by the OTHER user's id — first (oldest) row wins, so
      // both users of a pair land on the exact same canonical match_id.
      const matchedIds = new Map<string, string>(); // otherUserId → canonical matchId
      for (const row of matchedRows ?? []) {
        const otherUserId = row.sender_id === uid ? row.receiver_id : row.sender_id;
        if (otherUserId && !matchedIds.has(otherUserId as string)) {
          matchedIds.set(otherUserId as string, row.id as string);
        }
      }
      const profiles = (allProfiles as Profile[]) ?? [];
      const sent = sentRows ?? [];
      const received = receivedRows ?? [];

      // IDs I already interacted with (sent any request)
      const sentToIds = new Set(sent.map(r => r.receiver_id as string));
      // IDs of people who sent me pending requests (keep-first → canonical row)
      const pendingFromIds = new Map<string, string>(); // senderId → matchId
      received.filter(r => r.status === "pending").forEach(r => {
        const sid = r.sender_id as string;
        if (!pendingFromIds.has(sid)) pendingFromIds.set(sid, r.id as string);
      });

      const profileMap = new Map(profiles.map(p => [p.id, p]));

      // Discover deck: exclude matched user IDs, people I've sent to, and pending requestors
      setDeck(profiles.filter(p =>
        !matchedIds.has(p.id) &&
        !sentToIds.has(p.id) &&
        !pendingFromIds.has(p.id)
      ));

      // Requests: pending from others to me (excluding already matched)
      const reqs: MatchRequest[] = [];
      for (const [sid, mid] of pendingFromIds) {
        if (matchedIds.has(sid)) continue;
        const prof = profileMap.get(sid);
        if (prof) reqs.push({ matchId: mid, profile: prof });
      }
      setRequests(reqs);

      // My matches
      const mms: MyMatch[] = [];
      for (const [pid, mid] of matchedIds) {
        const prof = profileMap.get(pid);
        if (prof) mms.push({ matchId: mid, profile: prof });
      }
      setMyMatches(mms);
    } catch (e) {
      setPageError(`Could not load matches: ${(e as Error).message}`);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void (async () => {
      try {
        const user = await getCurrentUser();
        if (!user) { setLoading(false); return; }
        setMeId(user.id);
        await loadAll(user.id);
      } catch (e) {
        setPageError(`Could not load your profile: ${(e as Error).message}`);
        setLoading(false);
      }
    })();
  }, [loadAll]);

  // ── Real-time: watch for new incoming requests ────────────────────────────

  useEffect(() => {
    if (!meId) return;
    const ch = supabase
      .channel(`match-requests:${meId}`)
      .on("postgres_changes", {
        event: "INSERT", schema: "public", table: "matches",
        filter: `receiver_id=eq.${meId}`,
      }, async (payload) => {
        const row = payload.new as { sender_id: string; id: string; status: string };
        if (row.status !== "pending") return;
        const { data: prof } = await supabase
          .from("profiles").select("id,name,age,city,relationship_status,bio,avatar_url")
          .eq("id", row.sender_id).single();
        if (prof) {
          setRequests(prev => [{ matchId: row.id, profile: prof as Profile }, ...prev]);
          setDeck(prev => prev.filter(p => p.id !== row.sender_id));
        }
      })
      .subscribe();
    realtimeRef.current = ch;
    return () => { supabase.removeChannel(ch); };
  }, [meId]);

  // ── Discover actions ──────────────────────────────────────────────────────

  const filtered = filter === "All" ? deck : deck.filter(p => p.relationship_status === filter);
  const currentCard = filtered[cardIndex] ?? null;

  function handleFilterChange(v: RelStatus) { setFilter(v); setCardIndex(0); setFilterOpen(false); }

  function handleSkip() {
    if (!currentCard || acting) return;
    setSkipAnim(true);
    setTimeout(() => { setSkipAnim(false); setCardIndex(i => i + 1); }, 280);
  }

  async function handleMatch() {
    if (!currentCard || acting) return;
    setActing(true); setMatchAnim(true);
    try {
      const result = await runMatchFlow(meId, myName, currentCard.id, currentCard.name);
      setTimeout(() => {
        setMatchAnim(false);
        setDeck(prev => prev.filter(p => p.id !== currentCard.id));
        if (result.case === "mutual") {
          setMyMatches(prev => [...prev, { matchId: result.matchId, profile: currentCard }]);
          setPopup({ profile: currentCard, matchId: result.matchId });
        } else {
          setCardIndex(i => i + 1);
        }
        setActing(false);
      }, 280);
    } catch (e) {
      setMatchAnim(false);
      setActing(false);
      setPageError((e as Error).message);
    }
  }

  // ── Request actions ───────────────────────────────────────────────────────

  async function handleAccept(req: MatchRequest) {
    try {
      const matchId = await acceptMatchRequest(
        req.matchId, meId, myName, req.profile.id, req.profile.name
      );
      setRequests(prev => prev.filter(r => r.matchId !== req.matchId && r.profile.id !== req.profile.id));
      setDeck(prev => prev.filter(p => p.id !== req.profile.id));
      setMyMatches(prev =>
        prev.some(m => m.profile.id === req.profile.id)
          ? prev
          : [...prev, { matchId, profile: req.profile }]
      );
      setPopup({ profile: req.profile, matchId });
    } catch (e) {
      setPageError((e as Error).message);
    }
  }

  async function handleDecline(req: MatchRequest) {
    // Decline EVERY row of the pair (either direction) so a duplicate row
    // cannot keep the request alive.
    const { error } = await supabase
      .from("matches")
      .update({ status: "declined" })
      .or(`and(sender_id.eq.${meId},receiver_id.eq.${req.profile.id}),and(sender_id.eq.${req.profile.id},receiver_id.eq.${meId})`);
    if (error) { setPageError(`Decline failed: ${error.message}`); return; }
    setRequests(prev => prev.filter(r => r.profile.id !== req.profile.id));
  }

  // ── Render ────────────────────────────────────────────────────────────────

  const TABS: { id: TabId; label: string; badge?: number }[] = [
    { id: "discover", label: "Discover" },
    { id: "requests", label: "Requests", badge: requests.length },
    { id: "matches", label: "Matches", badge: myMatches.length },
  ];

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <AuthGuard />
      <SparksNav notifCount={0} />

      {/* Error banner */}
      {pageError && (
        <div className="bg-red-50 border-b border-red-200 px-4 py-3 flex items-center justify-between">
          <p className="text-sm text-red-700 font-medium">⚠️ {pageError}</p>
          <button onClick={() => setPageError(null)} className="text-red-400 hover:text-red-600 text-lg leading-none">×</button>
        </div>
      )}

      {popup && (
        <MutualPopup
          profile={popup.profile} matchId={popup.matchId}
          myAvatarUrl={myAvatarUrl} myInitials={myInitials}
          onMessage={id => { setPopup(null); router.push(`/inbox?matchId=${id}`); }}
          onDismiss={() => setPopup(null)}
        />
      )}

      <main className="flex-1 w-full max-w-[480px] mx-auto px-4 pt-5 pb-24 md:pb-8 flex flex-col">

        {/* 3-tab bar */}
        <div className="flex bg-gray-100 rounded-full p-1 mb-4 flex-shrink-0 gap-0.5">
          {TABS.map(t => (
            <button key={t.id} onClick={() => setTab(t.id)}
              className={`flex-1 flex items-center justify-center gap-1 py-2 rounded-full
                text-xs font-semibold transition-all ${tab === t.id ? "bg-white text-rose-500 shadow-sm" : "text-gray-500 hover:text-gray-700"
                }`}>
              {t.label}
              {!!t.badge && t.badge > 0 && (
                <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-rose-500 text-white text-[10px] font-bold">
                  {t.badge}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* DISCOVER */}
        {tab === "discover" && (
          <>
            <div className="relative mb-5 flex-shrink-0">
              <button onClick={() => setFilterOpen(o => !o)}
                className="flex items-center justify-between w-full px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-sm font-semibold text-gray-700 hover:border-rose-300 transition-colors shadow-sm">
                <span className="flex items-center gap-2">
                  <span className="text-rose-400 text-xs font-bold uppercase tracking-wider">Status</span>
                  <span className="text-gray-900">{filter}</span>
                </span>
                <ChevronDown size={16} className={`text-gray-400 transition-transform ${filterOpen ? "rotate-180" : ""}`} />
              </button>
              {filterOpen && (
                <div className="absolute top-[calc(100%+6px)] left-0 right-0 bg-white rounded-xl border border-gray-100 shadow-lg z-20 py-1 overflow-hidden">
                  {FILTER_OPTIONS.map(opt => (
                    <button key={opt} onClick={() => handleFilterChange(opt)}
                      className={`w-full text-left px-4 py-2.5 text-sm transition-colors ${filter === opt ? "bg-rose-50 text-rose-500 font-semibold" : "text-gray-700 hover:bg-gray-50"}`}>
                      {opt}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {loading ? (
              <div className="flex flex-col flex-1 items-center justify-center">
                <Loader2 size={32} className="animate-spin text-rose-400" />
              </div>
            ) : currentCard ? (
              <div className="flex flex-col flex-1">
                <div className={`relative bg-white rounded-3xl shadow-md border border-gray-100 overflow-hidden transition-all duration-[280ms] ${skipAnim ? "translate-x-[110%] opacity-0 rotate-6" :
                  matchAnim ? "-translate-x-[110%] opacity-0 -rotate-6" : ""}`}>

                  <div className="relative w-full h-[360px]">
                    <Avatar profile={currentCard} className="w-full h-full text-5xl" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
                    <div className="absolute bottom-0 left-0 right-0 px-5 pb-4">
                      <h2 className="text-2xl font-extrabold text-white leading-tight">{currentCard.name}, {currentCard.age}</h2>
                      <p className="text-sm text-white/80 flex items-center gap-1 mt-0.5"><MapPin size={13} />{currentCard.city}</p>
                    </div>
                    <span className={`absolute top-4 left-4 text-xs font-bold px-3 py-1 rounded-full border backdrop-blur-sm ${STATUS_STYLES[currentCard.relationship_status]}`}>
                      {currentCard.relationship_status}
                    </span>
                    <span className="absolute top-4 right-4 text-xs font-semibold text-white/80 bg-black/30 backdrop-blur-sm px-2.5 py-1 rounded-full">
                      {cardIndex + 1} / {filtered.length}
                    </span>
                  </div>

                  <div className="px-5 py-4">
                    <p className="text-sm text-gray-600 leading-relaxed">{currentCard.bio}</p>
                  </div>

                  <div className="px-5 pb-5 flex gap-3">
                    <button onClick={handleSkip} disabled={acting}
                      className="flex-1 flex items-center justify-center gap-2 py-3 rounded-full border-2 border-gray-200 text-gray-500 hover:border-gray-300 hover:bg-gray-50 active:scale-95 transition-all font-semibold text-sm disabled:opacity-50">
                      <X size={18} /> Skip
                    </button>
                    <button onClick={handleMatch} disabled={acting}
                      className="flex-1 flex items-center justify-center gap-2 py-3 rounded-full bg-rose-500 text-white hover:bg-rose-600 active:scale-95 transition-all font-bold text-sm shadow-sm shadow-rose-200 disabled:opacity-50">
                      {acting ? <Loader2 size={18} className="animate-spin" /> : <Heart size={18} fill="white" />}
                      Match
                    </button>
                  </div>
                </div>
                {filtered[cardIndex + 1] && (
                  <p className="text-center text-xs text-gray-400 mt-3">
                    Up next: <span className="font-semibold text-gray-600">{filtered[cardIndex + 1].name}</span>
                  </p>
                )}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center flex-1 py-10 text-gray-400">
                <span className="text-6xl mb-4">🎉</span>
                <p className="text-base font-semibold text-gray-700">
                  {deck.length === 0 ? "No profiles found yet." : "You've seen everyone!"}
                </p>
                <p className="text-sm mt-1 text-gray-400">
                  {filter !== "All" ? `No more ${filter} profiles — try a different filter.`
                    : deck.length === 0 ? "Invite friends to join ilaiyaah!"
                      : "Check back soon for new people."}
                </p>
                {filter !== "All" && (
                  <button onClick={() => handleFilterChange("All")}
                    className="mt-5 px-6 py-2.5 rounded-full bg-rose-500 text-white text-sm font-semibold hover:bg-rose-600 transition-colors">
                    Show All
                  </button>
                )}
              </div>
            )}
          </>
        )}

        {/* REQUESTS */}
        {tab === "requests" && (
          <RequestsTab
            requests={requests} loading={loading}
            onAccept={handleAccept} onDecline={handleDecline}
          />
        )}

        {/* MY MATCHES */}
        {tab === "matches" && (
          <MyMatchesTab
            matches={myMatches} loading={loading}
            onMessage={id => router.push(`/inbox?matchId=${id}`)}
          />
        )}
      </main>
    </div>
  );
}
