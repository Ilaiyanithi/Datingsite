"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Loader2, MapPin, Search, SearchX } from "lucide-react";
import SparksNav, { AuthGuard } from "../components/SparksNav";
import { supabase, getCurrentUser } from "@/lib/supabase";
import FyvorexBadge from "@/components/FyvorexBadge";

// ─── Types ───────────────────────────────────────────────────────────────────

type RelStatus =
  | "Friendship" | "Situationship" | "Benching"
  | "Living Together" | "Casual" | "Serious";

interface Profile {
  id: string;
  name: string;
  age: number;
  city: string;
  relationship_status: RelStatus;
  avatar_url: string | null;
}

// ─── Constants ───────────────────────────────────────────────────────────────

const STATUS_CHIPS: RelStatus[] = [
  "Friendship", "Situationship", "Benching",
  "Living Together", "Casual", "Serious",
];

const STATUS_STYLES: Record<RelStatus, string> = {
  Friendship:        "bg-blue-100 text-blue-700 border-blue-200",
  Situationship:     "bg-purple-100 text-purple-700 border-purple-200",
  Benching:          "bg-yellow-100 text-yellow-700 border-yellow-200",
  "Living Together": "bg-green-100 text-green-700 border-green-200",
  Casual:            "bg-orange-100 text-orange-700 border-orange-200",
  Serious:           "bg-rose-100 text-rose-700 border-rose-200",
};

const GRADS = [
  "from-rose-400 to-pink-500", "from-pink-500 to-fuchsia-500",
  "from-rose-500 to-orange-400", "from-fuchsia-400 to-rose-500",
];

// ─── Helpers ─────────────────────────────────────────────────────────────────

const initialsOf = (name: string) =>
  name.trim().split(/\s+/).filter(Boolean)
    .map(w => w[0]?.toUpperCase() ?? "").slice(0, 2).join("") || "?";

// ─── Result card ─────────────────────────────────────────────────────────────

function ProfileCard({ profile }: { profile: Profile }) {
  return (
    <Link
      href={`/profile/${profile.id}`}
      className="flex items-center gap-3 rounded-2xl border border-gray-100 bg-white p-3 shadow-sm
        transition-all hover:shadow-md hover:-translate-y-0.5 active:scale-[0.99]"
    >
      <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl">
        {profile.avatar_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={profile.avatar_url} alt={profile.name} className="h-full w-full object-cover" />
        ) : (
          <div className={`flex h-full w-full items-center justify-center rounded-xl bg-gradient-to-br
            ${GRADS[profile.name.length % GRADS.length]} text-lg font-bold text-white select-none`}>
            {initialsOf(profile.name)}
          </div>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-bold text-gray-900">{profile.name}, {profile.age}</p>
        <p className="mt-0.5 flex items-center gap-0.5 text-xs text-gray-400">
          <MapPin size={10} /> {profile.city}
        </p>
        <span className={`mt-1 inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold
          ${STATUS_STYLES[profile.relationship_status]}`}>
          {profile.relationship_status}
        </span>
      </div>
    </Link>
  );
}

// ─── Page ────────────────────────────────────────────────────────────────────

export default function SearchPage() {
  const [profiles,    setProfiles]    = useState<Profile[]>([]);
  const [loading,     setLoading]     = useState(true);
  const [query,       setQuery]       = useState("");
  const [activeChip,  setActiveChip]  = useState<RelStatus | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const user = await getCurrentUser();

        const builder = supabase
          .from("profiles")
          .select("id,name,age,city,relationship_status,avatar_url");
        const { data, error } = user
          ? await builder.neq("id", user.id)
          : await builder;

        if (error) console.error("profiles.select:", error.message);
        setProfiles((data as Profile[]) ?? []);
      } catch (e) {
        console.warn("[Search] load failed:", (e as Error).message);
        setProfiles([]);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const q = query.trim().toLowerCase();

  // Real-time filtering by NAME or relationship type — a chip pins the status.
  const results = useMemo(() => {
    let list = profiles;
    if (activeChip) {
      list = list.filter(p => p.relationship_status === activeChip);
    }
    if (q) {
      list = list.filter(p =>
        p.name.toLowerCase().includes(q) ||
        p.relationship_status.toLowerCase().includes(q)
      );
    }
    return list;
  }, [profiles, q, activeChip]);

  function handleChip(chip: RelStatus) {
    setActiveChip(prev => (prev === chip ? null : chip));
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <AuthGuard />
      <SparksNav notifCount={0} />

      <main className="flex-1 w-full max-w-2xl mx-auto px-4 sm:px-6 py-6 pb-24 md:pb-8">
        {/* Search bar */}
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            type="search"
            inputMode="search"
            placeholder="Search by name or relationship type…"
            value={query}
            onChange={e => { setQuery(e.target.value); setActiveChip(null); }}
            className="h-12 w-full rounded-2xl border border-gray-200 bg-white pl-10 pr-4
              text-sm text-gray-900 shadow-sm placeholder:text-gray-400
              focus:border-rose-400 focus:outline-none focus:ring-2 focus:ring-rose-500/15"
          />
        </div>

        {/* Relationship filter chips */}
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {STATUS_CHIPS.map(chip => (
            <button
              key={chip}
              onClick={() => handleChip(chip)}
              className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                activeChip === chip
                  ? "border-rose-500 bg-rose-500 text-white shadow-sm"
                  : "border-gray-200 bg-white text-gray-600 hover:border-rose-300 hover:text-rose-500"
              }`}
            >
              {chip}
            </button>
          ))}
        </div>

        {/* Results */}
        <div className="mt-5">
          {loading ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 size={28} className="animate-spin text-rose-400" />
            </div>
          ) : results.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-center text-gray-400">
              <SearchX size={44} className="mb-3 opacity-40" />
              <p className="text-sm font-medium text-gray-600">No profiles found</p>
              <p className="mt-1 text-xs text-gray-400">
                Try a different name, or tap a relationship filter above.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {results.map(p => <ProfileCard key={p.id} profile={p} />)}
            </div>
          )}
        </div>
      </main>

      {/* Developer credit — clear of the fixed mobile bottom nav */}
      <footer className="shrink-0 bg-gray-50 pb-24 pt-6 text-center md:pb-6">
        <FyvorexBadge />
      </footer>
    </div>
  );
}
