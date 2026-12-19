"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Heart, X, Loader2, MapPin, Send, Sparkles, Smartphone, Download } from "lucide-react";
import SparksNav, { AuthGuard } from "./components/SparksNav";
import { supabase, getCurrentUser } from "@/lib/supabase";
import { runMatchFlow } from "@/lib/matchFlow";
import FyvorexBadge from "@/components/FyvorexBadge";

// ─── Types ───────────────────────────────────────────────────────────────────

type RelStatus =
  | "All" | "Friendship" | "Situationship" | "Benching"
  | "Living Together" | "Casual" | "Serious";

interface Profile {
  id: string;
  name: string;
  age: number;
  city: string;
  relationship_status: Exclude<RelStatus, "All">;
  bio: string;
  avatar_url: string | null;
}

// ─── Constants ───────────────────────────────────────────────────────────────

const STATUSES: RelStatus[] = [
  "All", "Friendship", "Situationship", "Benching", "Living Together", "Casual", "Serious",
];

const STATUS_COLORS: Record<Exclude<RelStatus, "All">, string> = {
  Friendship: "bg-blue-100 text-blue-700",
  Situationship: "bg-purple-100 text-purple-700",
  Benching: "bg-yellow-100 text-yellow-700",
  "Living Together": "bg-green-100 text-green-700",
  Casual: "bg-orange-100 text-orange-700",
  Serious: "bg-rose-100 text-rose-700",
};

const GRADS = [
  "from-rose-400 to-pink-500", "from-pink-500 to-fuchsia-500",
  "from-rose-500 to-orange-400", "from-fuchsia-400 to-rose-500",
];

// ─── Shared avatar ────────────────────────────────────────────────────────────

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
  onMessage: (matchId: string) => void; onDismiss: () => void;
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

// ─── Profile card ─────────────────────────────────────────────────────────────

type CardState = "idle" | "loading" | "sent" | "matched";

function ProfileCard({
  profile, meId, myName, myAvatarUrl, myInitials, onMutual, onError,
}: {
  profile: Profile; meId: string; myName: string;
  myAvatarUrl: string | null; myInitials: string;
  onMutual: (p: Profile, matchId: string) => void;
  onError: (msg: string) => void;
}) {
  const [state, setState] = useState<CardState>("idle");

  async function handleMatch() {
    if (state !== "idle") return;
    setState("loading");
    try {
      const result = await runMatchFlow(meId, myName, profile.id, profile.name);
      if (result.case === "mutual") {
        setState("matched");
        onMutual(profile, result.matchId);
      } else {
        setState("sent");
      }
    } catch (e) {
      setState("idle");
      onError((e as Error).message);
    }
  }

  const btnLabel = { idle: "Match", loading: "", sent: "Request Sent", matched: "Matched!" }[state];
  const btnClass = state === "sent" ? "bg-amber-400 text-white cursor-default"
    : state === "matched" ? "bg-green-500 text-white cursor-default"
      : "bg-rose-500 text-white hover:bg-rose-600";

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden
      flex flex-col transition-all duration-200 hover:shadow-lg hover:-translate-y-1">
      <div className="relative w-full h-60">
        <Avatar profile={profile} className="w-full h-full rounded-t-2xl" />
        <span className={`absolute top-3 left-3 text-xs font-semibold px-2.5 py-1 rounded-full ${STATUS_COLORS[profile.relationship_status]}`}>
          {profile.relationship_status}
        </span>
      </div>
      <div className="flex flex-col flex-1 px-4 pt-3 pb-4">
        <div className="flex items-baseline justify-between">
          <h3 className="text-base font-bold text-gray-900">{profile.name}, {profile.age}</h3>
          <span className="text-xs text-gray-400 flex items-center gap-0.5"><MapPin size={11} />{profile.city}</span>
        </div>
        <p className="mt-1 text-sm text-gray-500 leading-snug flex-1">{profile.bio}</p>
        <div className="mt-4 flex gap-3">
          <button disabled={state !== "idle"}
            className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-full border border-gray-200 text-gray-500 hover:bg-gray-50 active:scale-95 transition-all text-sm font-medium disabled:opacity-40">
            <X size={15} /> Skip
          </button>
          <button onClick={handleMatch} disabled={state !== "idle"}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-full text-sm font-semibold active:scale-95 transition-all ${btnClass}`}>
            {state === "loading"
              ? <Loader2 size={15} className="animate-spin" />
              : <Heart size={15} fill={state !== "idle" ? "white" : "none"} />}
            {btnLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function HomePage() {
  const router = useRouter();

  const [meId, setMeId] = useState("");
  const [myName, setMyName] = useState("");
  const [myAvatarUrl, setMyAvatarUrl] = useState<string | null>(null);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useState<RelStatus>("All");
  const [popup, setPopup] = useState<{ profile: Profile; matchId: string } | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);

  const myInitials = myName.trim().split(/\s+/).map(w => w[0]?.toUpperCase() ?? "").slice(0, 2).join("") || "?";

  const fetchHomeData = useCallback(async (uid: string) => {
    setLoading(true);
    try {
      // Fetch current user profile, matched rows (canonical oldest-first), and discoverable profiles in parallel
      const [
        { data: me, error: meErr },
        { data: matchedRows, error: matchErr },
        { data, error },
      ] = await Promise.all([
        supabase.from("profiles").select("name,avatar_url").eq("id", uid).single(),
        supabase
          .from("matches")
          .select("id,sender_id,receiver_id,created_at")
          .eq("status", "matched")
          .or(`sender_id.eq.${uid},receiver_id.eq.${uid}`)
          .order("created_at", { ascending: true })
          .order("id", { ascending: true }),
        supabase
          .from("profiles")
          .select("id,name,age,city,relationship_status,bio,avatar_url")
          .neq("id", uid),
      ]);

      if (meErr) setPageError(`Could not load your profile: ${meErr.message}`);
      if (me) {
        setMyName(me.name ?? "");
        setMyAvatarUrl(me.avatar_url);
      }

      if (matchErr) setPageError(`Failed to load matches: ${matchErr.message}`);
      if (error) setPageError(`Failed to load profiles: ${error.message}`);

      // Deduplicate by the OTHER user's id — first (oldest) row wins.
      const matchedUserIds = new Set<string>();
      for (const row of matchedRows ?? []) {
        const otherId = row.sender_id === uid ? row.receiver_id : row.sender_id;
        if (otherId) matchedUserIds.add(otherId as string);
      }

      const visibleProfiles = ((data as Profile[]) ?? []).filter(
        (p) => !matchedUserIds.has(p.id)
      );
      setProfiles(visibleProfiles);
    } catch (e) {
      setPageError(`Could not load profiles: ${(e as Error).message}`);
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
        await fetchHomeData(user.id);
      } catch (e) {
        setPageError(`Could not load your profile: ${(e as Error).message}`);
        setLoading(false);
      }
    })();
  }, [fetchHomeData]);

  const filtered = activeFilter === "All"
    ? profiles
    : profiles.filter(p => p.relationship_status === activeFilter);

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

      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-6 pb-24 md:pb-8">
        {/* Android app download showcase */}
        <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-pink-100
          bg-gradient-to-r from-rose-50 via-pink-50 to-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-500 text-white shadow-sm">
              <Smartphone size={20} />
            </div>
            <div>
              <p className="text-sm font-bold text-gray-900">Get the Sparks Android App</p>
              <p className="text-xs text-gray-500">
                Install on your phone — fullscreen, faster, no browser needed.
              </p>
            </div>
          </div>
          <a
            href="/sparks.apk"
            download="Sparks-App.apk"
            className="inline-flex w-full items-center justify-center gap-2 rounded-full
              bg-rose-500 px-5 py-2.5 text-sm font-semibold text-white shadow-sm
              transition-colors hover:bg-rose-600 active:scale-[0.98] sm:w-auto"
          >
            <Download size={16} /> Download APK
          </a>
        </div>

        <div className="mb-6">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-lg font-bold text-gray-900">Discover People</h2>
            <span className="text-sm text-gray-400">
              {loading ? "…" : `${filtered.length} ${filtered.length === 1 ? "profile" : "profiles"}`}
            </span>
          </div>
          <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-1 md:flex-wrap md:overflow-visible">
            {STATUSES.map(s => (
              <button key={s} onClick={() => setActiveFilter(s)}
                className={`flex-shrink-0 px-4 py-1.5 rounded-full text-sm font-semibold border transition-colors whitespace-nowrap ${activeFilter === s
                  ? "bg-rose-500 text-white border-rose-500 shadow-sm"
                  : "bg-white text-gray-600 border-gray-200 hover:border-rose-300 hover:text-rose-500"
                  }`}>{s}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-24">
            <Loader2 size={32} className="animate-spin text-rose-400" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-gray-400">
            <span className="text-5xl mb-4">🔍</span>
            <p className="text-base font-medium text-gray-600">
              {activeFilter === "All" ? "No profiles found yet. Invite friends!" : `No ${activeFilter} profiles yet.`}
            </p>
            {activeFilter !== "All" && (
              <button onClick={() => setActiveFilter("All")}
                className="mt-4 px-5 py-2 rounded-full bg-rose-500 text-white text-sm font-semibold hover:bg-rose-600 transition-colors">
                Show all profiles
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filtered.map(p => (
              <ProfileCard key={p.id} profile={p} meId={meId}
                myName={myName} myAvatarUrl={myAvatarUrl} myInitials={myInitials}
                onMutual={(prof, mid) => {
                  setProfiles(prev => prev.filter(item => item.id !== prof.id));
                  setPopup({ profile: prof, matchId: mid });
                }}
                onError={setPageError}
              />
            ))}
          </div>
        )}
      </main>

      {/* Developer credit — sits below the grid, above the mobile bottom nav */}
      <footer className="shrink-0 bg-gray-50 pb-24 pt-6 text-center md:pb-6">
        <FyvorexBadge />
      </footer>
    </div>
  );
}
