"use client";

import { useState } from "react";
import { Heart, X } from "lucide-react";
import SparksNav from "./components/SparksNav";

// ─── Types ───────────────────────────────────────────────────────────────────

type RelationshipStatus =
  | "All"
  | "Friendship"
  | "Situationship"
  | "Benching"
  | "Living Together"
  | "Casual"
  | "Serious";

interface Profile {
  id: number;
  name: string;
  age: number;
  city: string;
  status: Exclude<RelationshipStatus, "All">;
  bio: string;
  imageUrl: string;
}

// ─── Data ────────────────────────────────────────────────────────────────────

const STATUSES: RelationshipStatus[] = [
  "All",
  "Friendship",
  "Situationship",
  "Benching",
  "Living Together",
  "Casual",
  "Serious",
];

const STATUS_COLORS: Record<Exclude<RelationshipStatus, "All">, string> = {
  Friendship:        "bg-blue-100 text-blue-700",
  Situationship:     "bg-purple-100 text-purple-700",
  Benching:          "bg-yellow-100 text-yellow-700",
  "Living Together": "bg-green-100 text-green-700",
  Casual:            "bg-orange-100 text-orange-700",
  Serious:           "bg-rose-100 text-rose-700",
};

const PROFILES: Profile[] = [
  {
    id: 1,
    name: "Priya Sharma",
    age: 26,
    city: "Chennai",
    status: "Serious",
    bio: "Bookworm by day, stargazer by night ✨",
    imageUrl: "https://i.pravatar.cc/400?img=47",
  },
  {
    id: 2,
    name: "Arjun Nair",
    age: 29,
    city: "Bengaluru",
    status: "Casual",
    bio: "Coffee addict, weekend hiker, bad pun enthusiast ☕",
    imageUrl: "https://i.pravatar.cc/400?img=11",
  },
  {
    id: 3,
    name: "Meera Iyer",
    age: 24,
    city: "Chennai",
    status: "Friendship",
    bio: "Looking for someone to binge K-dramas with 🎬",
    imageUrl: "https://i.pravatar.cc/400?img=48",
  },
  {
    id: 4,
    name: "Karthik Raj",
    age: 31,
    city: "Bengaluru",
    status: "Situationship",
    bio: "Chef in the making, serial plant killer 🌿",
    imageUrl: "https://i.pravatar.cc/400?img=15",
  },
  {
    id: 5,
    name: "Divya Menon",
    age: 27,
    city: "Coimbatore",
    status: "Living Together",
    bio: "Architect + yoga teacher, somehow it works 🏡",
    imageUrl: "https://i.pravatar.cc/400?img=49",
  },
  {
    id: 6,
    name: "Rahul Verma",
    age: 28,
    city: "Hyderabad",
    status: "Benching",
    bio: "Still deciding what I want — honest, at least 😅",
    imageUrl: "https://i.pravatar.cc/400?img=12",
  },
];

// ─── Profile Card ─────────────────────────────────────────────────────────────

function ProfileCard({ profile }: { profile: Profile }) {
  const [matched, setMatched] = useState(false);

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden flex flex-col transition-all duration-200 hover:shadow-lg hover:-translate-y-1">
      <div className="relative w-full h-60">
        <img
          src={profile.imageUrl}
          alt={profile.name}
          className="w-full h-full object-cover"
        />
        <span className={`absolute top-3 left-3 text-xs font-semibold px-2.5 py-1 rounded-full ${STATUS_COLORS[profile.status]}`}>
          {profile.status}
        </span>
      </div>

      <div className="flex flex-col flex-1 px-4 pt-3 pb-4">
        <div className="flex items-baseline justify-between">
          <h3 className="text-base font-bold text-gray-900">
            {profile.name}, {profile.age}
          </h3>
          <span className="text-xs text-gray-400">{profile.city}</span>
        </div>
        <p className="mt-1 text-sm text-gray-500 leading-snug flex-1">{profile.bio}</p>

        <div className="mt-4 flex gap-3">
          <button
            className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-full border border-gray-200 text-gray-500 hover:bg-gray-50 hover:border-gray-300 active:scale-95 transition-all text-sm font-medium"
            aria-label="Skip"
          >
            <X size={15} />
            Skip
          </button>
          <button
            onClick={() => setMatched(true)}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-full text-sm font-semibold active:scale-95 transition-all ${
              matched ? "bg-green-500 text-white" : "bg-rose-500 text-white hover:bg-rose-600"
            }`}
            aria-label={matched ? "Matched" : "Match"}
          >
            <Heart size={15} fill={matched ? "white" : "none"} />
            {matched ? "Matched!" : "Match"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function HomePage() {
  const [activeFilter, setActiveFilter] = useState<RelationshipStatus>("All");

  const filtered =
    activeFilter === "All"
      ? PROFILES
      : PROFILES.filter((p) => p.status === activeFilter);

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <SparksNav notifCount={3} />

      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-6 pb-24 md:pb-8">

        {/* Filter bar */}
        <div className="mb-6">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-lg font-bold text-gray-900">Discover People</h2>
            <span className="text-sm text-gray-400">
              {filtered.length} {filtered.length === 1 ? "profile" : "profiles"}
            </span>
          </div>

          <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-1 md:flex-wrap md:overflow-visible">
            {STATUSES.map((s) => (
              <button
                key={s}
                onClick={() => setActiveFilter(s)}
                className={`flex-shrink-0 px-4 py-1.5 rounded-full text-sm font-semibold border transition-colors whitespace-nowrap ${
                  activeFilter === s
                    ? "bg-rose-500 text-white border-rose-500 shadow-sm"
                    : "bg-white text-gray-600 border-gray-200 hover:border-rose-300 hover:text-rose-500"
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        {/* Profile grid */}
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-gray-400">
            <span className="text-5xl mb-4">🔍</span>
            <p className="text-base font-medium">No profiles for this status yet.</p>
            <button
              onClick={() => setActiveFilter("All")}
              className="mt-4 px-5 py-2 rounded-full bg-rose-500 text-white text-sm font-semibold hover:bg-rose-600 transition-colors"
            >
              Show all profiles
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filtered.map((profile) => (
              <ProfileCard key={profile.id} profile={profile} />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
