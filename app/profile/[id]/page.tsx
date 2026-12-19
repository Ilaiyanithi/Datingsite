"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Loader2,
  MapPin,
  MessageCircle,
  UserX,
  Heart,
} from "lucide-react";
import Navbar, { AuthGuard } from "@/components/Navbar";
import { supabase } from "@/lib/supabase";
import FyvorexBadge from "@/components/FyvorexBadge";

type RelationshipStatus =
  | "Friendship"
  | "Situationship"
  | "Benching"
  | "Living Together"
  | "Casual"
  | "Serious";

interface PublicProfile {
  id: string;
  name: string;
  age: number;
  city: string;
  bio: string | null;
  relationship_status: RelationshipStatus;
  avatar_url: string | null;
}

const STATUS_COLORS: Record<RelationshipStatus, string> = {
  Friendship: "bg-blue-100 text-blue-700 border-blue-200",
  Situationship: "bg-purple-100 text-purple-700 border-purple-200",
  Benching: "bg-yellow-100 text-yellow-700 border-yellow-200",
  "Living Together": "bg-green-100 text-green-700 border-green-200",
  Casual: "bg-orange-100 text-orange-700 border-orange-200",
  Serious: "bg-rose-100 text-rose-700 border-rose-200",
};

const GRADS = [
  "from-rose-400 to-pink-500",
  "from-pink-500 to-fuchsia-500",
  "from-rose-500 to-orange-400",
  "from-fuchsia-400 to-rose-500",
];

function getInitials(name: string) {
  return (
    name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map((w) => w[0]?.toUpperCase() ?? "")
      .slice(0, 2)
      .join("") || "?"
  );
}

export default function PublicProfilePage() {
  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <AuthGuard />
      <Navbar />
      <Suspense
        fallback={
          <main className="flex-1 max-w-2xl mx-auto w-full px-4 sm:px-6 py-6 sm:py-8 pb-24 md:pb-12">
            <div className="flex flex-col items-center justify-center rounded-3xl border border-gray-100 bg-white py-24 shadow-sm">
              <Loader2 className="h-8 w-8 animate-spin text-rose-400" aria-hidden="true" />
              <p className="mt-3 text-sm font-medium text-gray-500">Loading profile...</p>
            </div>
          </main>
        }
      >
        <PublicProfileContent />
      </Suspense>

      {/* Developer credit — bottom of the profile container, clear of the fixed mobile nav */}
      <footer className="shrink-0 bg-gray-50 pb-24 pt-6 text-center md:pb-6">
        <FyvorexBadge />
      </footer>
    </div>
  );
}

function PublicProfileContent() {
  const params = useParams();
  const id = typeof params?.id === "string" ? params.id : Array.isArray(params?.id) ? params.id[0] : "";

  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [matchId, setMatchId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadProfile() {
      if (!id) {
        if (active) {
          setNotFound(true);
          setLoading(false);
        }
        return;
      }

      setLoading(true);
      setNotFound(false);

      const { data, error } = await supabase
        .from("profiles")
        .select("id,name,age,city,bio,relationship_status,avatar_url")
        .eq("id", id)
        .maybeSingle();

      if (!active) return;

      if (error || !data) {
        setProfile(null);
        setNotFound(true);
        setLoading(false);
        return;
      }

      setProfile(data as PublicProfile);

      // Look up matchId so the Message button opens their thread directly
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user && user.id !== id && active) {
        const { data: matchRows } = await supabase
          .from("matches")
          .select("id")
          .eq("status", "matched")
          .or(
            `and(sender_id.eq.${user.id},receiver_id.eq.${id}),and(sender_id.eq.${id},receiver_id.eq.${user.id})`
          )
          .limit(1);

        if (active && matchRows && matchRows.length > 0) {
          setMatchId(matchRows[0].id as string);
        }
      }

      if (active) setLoading(false);
    }

    loadProfile();

    return () => {
      active = false;
    };
  }, [id]);

  const messageHref = matchId ? `/inbox?matchId=${matchId}` : "/inbox";
  const badgeStyle =
    profile && STATUS_COLORS[profile.relationship_status]
      ? STATUS_COLORS[profile.relationship_status]
      : "bg-rose-50 text-rose-600 border-rose-200";

  return (
      <main className="flex-1 max-w-2xl mx-auto w-full px-4 sm:px-6 py-6 sm:py-8 pb-24 md:pb-12">
        {/* Back button */}
        <div className="mb-5">
          <Link
            href="/inbox"
            className="inline-flex items-center gap-1.5 rounded-full bg-white border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 shadow-xs transition-colors hover:bg-gray-50 hover:text-gray-900"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Inbox</span>
          </Link>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center rounded-3xl border border-gray-100 bg-white py-24 shadow-sm">
            <Loader2 className="h-8 w-8 animate-spin text-rose-400" aria-hidden="true" />
            <p className="mt-3 text-sm font-medium text-gray-500">Loading profile...</p>
          </div>
        ) : notFound || !profile ? (
          <div className="flex flex-col items-center justify-center rounded-3xl border border-gray-100 bg-white px-6 py-20 text-center shadow-sm">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-rose-50 text-rose-400">
              <UserX className="h-7 w-7" aria-hidden="true" />
            </div>
            <h1 className="text-xl font-bold text-gray-900">Profile not found</h1>
            <p className="mt-1.5 max-w-xs text-sm text-gray-500">
              This profile doesn&apos;t exist or may no longer be available.
            </p>
            <Link
              href="/inbox"
              className="mt-6 inline-flex items-center gap-2 rounded-full bg-rose-500 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-rose-600"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to Inbox
            </Link>
          </div>
        ) : (
          <article className="overflow-hidden rounded-3xl border border-gray-100 bg-white shadow-sm">
            {/* Banner + large avatar */}
            <div className="relative">
              <div className="h-36 sm:h-44 bg-gradient-to-br from-rose-400 via-pink-400 to-orange-300" />
              <div className="absolute left-6 -bottom-16">
                <div className="h-32 w-32 overflow-hidden rounded-full ring-4 ring-white shadow-md bg-white">
                  {profile.avatar_url ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={profile.avatar_url}
                      alt={profile.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div
                      className={`flex h-full w-full items-center justify-center bg-gradient-to-br ${
                        GRADS[profile.name.length % GRADS.length]
                      } text-3xl font-bold text-white select-none`}
                    >
                      {getInitials(profile.name)}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Profile info */}
            <div className="px-6 pt-20 pb-7">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h1 className="text-2xl font-extrabold text-gray-900">
                    {profile.name}, {profile.age}
                  </h1>
                  <p className="mt-1 flex items-center gap-1 text-sm text-gray-500">
                    <MapPin className="h-4 w-4 text-rose-400" aria-hidden="true" />
                    {profile.city}
                  </p>
                </div>

                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${badgeStyle}`}
                >
                  <Heart className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  {profile.relationship_status}
                </span>
              </div>

              {/* Bio */}
              <div className="mt-6 rounded-2xl border border-gray-100 bg-gray-50/70 p-4">
                <h2 className="mb-1.5 text-xs font-bold uppercase tracking-wider text-gray-400">
                  About
                </h2>
                <p className="whitespace-pre-line text-sm leading-relaxed text-gray-700">
                  {profile.bio?.trim()
                    ? profile.bio
                    : "This user hasn't added a bio yet."}
                </p>
              </div>

              {/* Actions */}
              <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                <Link
                  href={messageHref}
                  className="flex flex-1 items-center justify-center gap-2 rounded-full bg-rose-500 px-5 py-3 text-sm font-bold text-white shadow-sm shadow-rose-200 transition-colors hover:bg-rose-600 active:scale-[0.98]"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  Message
                </Link>
                <Link
                  href="/inbox"
                  className="flex flex-1 items-center justify-center gap-2 rounded-full border border-gray-200 bg-white px-5 py-3 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50 active:scale-[0.98]"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  Back to Inbox
                </Link>
              </div>
            </div>
          </article>
        )}
      </main>
  );
}
