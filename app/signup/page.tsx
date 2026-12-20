"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Eye, EyeOff, Loader2, User, MapPin, FileText, ChevronDown,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import FyvorexBadge from "@/components/FyvorexBadge";

// ─── Types ───────────────────────────────────────────────────────────────────

type RelationshipStatus =
  | "Friendship"
  | "Situationship"
  | "Benching"
  | "Living Together"
  | "Casual"
  | "Serious";

const STATUS_OPTIONS: RelationshipStatus[] = [
  "Friendship", "Situationship", "Benching",
  "Living Together", "Casual", "Serious",
];

// ─── Shared style tokens ──────────────────────────────────────────────────────

const inputCls =
  "w-full px-4 py-2.5 rounded-xl border border-gray-200 bg-white text-sm text-gray-900 " +
  "placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-rose-300 " +
  "focus:border-transparent transition";

function Label({ htmlFor, children }: { htmlFor: string; children: React.ReactNode }) {
  return (
    <label htmlFor={htmlFor} className="block text-sm font-semibold text-gray-700 mb-1.5">
      {children}
    </label>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function SignupPage() {
  const router = useRouter();

  // Auth fields
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);

  // Profile fields
  const [name, setName] = useState("");
  const [age, setAge] = useState("");
  const [city, setCity] = useState("");
  const [bio, setBio] = useState("");
  const [status, setStatus] = useState<RelationshipStatus | "">("");

  // UI state
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // If already logged in, bounce to home
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) router.replace("/");
    });
  }, [router]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    // ── Client-side validation ────────────────────────────────────────────
    if (!email.trim()) return setError("Email is required.");
    if (password.length < 6) return setError("Password must be at least 6 characters.");
    if (!name.trim()) return setError("Name is required.");
    const ageNum = Number(age);
    if (!age || ageNum < 18 || ageNum > 99)
      return setError("Enter a valid age between 18 and 99.");
    if (!city.trim()) return setError("City is required.");
    if (!status) return setError("Please select a relationship status.");

    setLoading(true);

    // ── 1. Create auth user ───────────────────────────────────────────────
    const { data: authData, error: authError } = await supabase.auth.signUp({
      email: email.trim().toLowerCase(),
      password,
    });

    if (authError || !authData.user) {
      setError(authError?.message ?? "Sign-up failed. Please try again.");
      setLoading(false);
      return;
    }

    // ── 2. Insert profile row ─────────────────────────────────────────────
    const { error: profileError } = await supabase.from("profiles").insert({
      id: authData.user.id,
      name: name.trim(),
      age: ageNum,
      city: city.trim(),
      bio: bio.trim(),
      relationship_status: status,
      avatar_url: null,
    });

    if (profileError) {
      // Auth user was created but profile insert failed — surface the error
      // so the user can try again or contact support.
      setError(`Account created but profile save failed: ${profileError.message}`);
      setLoading(false);
      return;
    }

    // ── 3. Navigate home ──────────────────────────────────────────────────
    router.replace("/");
  }

  return (
    <main className="flex min-h-screen w-full items-center justify-center bg-gradient-to-br from-rose-50 via-pink-50 to-orange-50 px-4 py-10">
      <div className="w-full max-w-[480px]">

        {/* Brand */}
        <div className="flex flex-col items-center mb-8">
          <div className="w-20 h-20 rounded-2xl bg-white border border-rose-100 flex items-center justify-center shadow-lg overflow-hidden mb-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo.png"
              alt="ilaiyaah logo"
              className="w-full h-full object-cover"
            />
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-gray-900">ilaiyaah</h1>
          <p className="mt-1 text-sm text-gray-500">Create your account and start connecting</p>
        </div>

        {/* Card */}
        <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-7 sm:p-8">
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>

            {/* ── Email ── */}
            <div>
              <Label htmlFor="email">Email address</Label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={inputCls}
              />
            </div>

            {/* ── Password ── */}
            <div>
              <Label htmlFor="password">Password <span className="font-normal text-gray-400">(min. 6 characters)</span></Label>
              <div className="relative">
                <input
                  id="password"
                  type={showPw ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={`${inputCls} pr-11`}
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
                  aria-label={showPw ? "Hide password" : "Show password"}
                >
                  {showPw ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>

            {/* ── Divider ── */}
            <div className="relative flex items-center pt-1">
              <div className="flex-grow border-t border-gray-100" />
              <span className="mx-3 text-xs font-semibold uppercase tracking-wider text-gray-400">
                Profile info
              </span>
              <div className="flex-grow border-t border-gray-100" />
            </div>

            {/* ── Name ── */}
            <div>
              <Label htmlFor="name">Full Name</Label>
              <div className="relative">
                <User size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                <input
                  id="name"
                  type="text"
                  autoComplete="name"
                  placeholder="Your name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={`${inputCls} pl-10`}
                />
              </div>
            </div>

            {/* ── Age + City (side by side) ── */}
            <div className="grid grid-cols-5 gap-3">
              <div className="col-span-2">
                <Label htmlFor="age">Age</Label>
                <input
                  id="age"
                  type="number"
                  inputMode="numeric"
                  min={18}
                  max={99}
                  placeholder="25"
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div className="col-span-3">
                <Label htmlFor="city">City</Label>
                <div className="relative">
                  <MapPin size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                  <input
                    id="city"
                    type="text"
                    placeholder="e.g. Chennai"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className={`${inputCls} pl-10`}
                  />
                </div>
              </div>
            </div>

            {/* ── Relationship Status ── */}
            <div>
              <Label htmlFor="status">Relationship Status</Label>
              <div className="relative">
                <select
                  id="status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as RelationshipStatus | "")}
                  className={`${inputCls} appearance-none pr-10 ${!status ? "text-gray-400" : "text-gray-900"}`}
                >
                  <option value="" disabled>Select what you&apos;re looking for…</option>
                  {STATUS_OPTIONS.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
                <ChevronDown size={16} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
              </div>
            </div>

            {/* ── Bio ── */}
            <div>
              <Label htmlFor="bio">
                Bio <span className="font-normal text-gray-400">(optional)</span>
              </Label>
              <div className="relative">
                <FileText size={15} className="absolute left-3.5 top-3 text-gray-400 pointer-events-none" />
                <textarea
                  id="bio"
                  rows={3}
                  maxLength={160}
                  placeholder="Something interesting about you…"
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className={`${inputCls} pl-10 resize-none`}
                />
              </div>
              <p className="text-right text-xs text-gray-400 mt-1">{bio.length}/160</p>
            </div>

            {/* ── Error ── */}
            {error && (
              <p className="text-xs text-rose-600 bg-rose-50 border border-rose-100 rounded-lg px-3 py-2">
                {error}
              </p>
            )}

            {/* ── Submit ── */}
            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-rose-500 text-white text-sm font-semibold hover:bg-rose-600 active:scale-[0.98] disabled:opacity-70 disabled:cursor-not-allowed transition-all shadow-sm"
            >
              {loading ? (
                <><Loader2 size={16} className="animate-spin" /> Creating account…</>
              ) : (
                "Create Account"
              )}
            </button>
          </form>
        </div>

        {/* Footer */}
        <p className="mt-5 text-center text-sm text-gray-500">
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-rose-500 hover:text-rose-600 transition-colors">
            Sign in
          </Link>
        </p>

        {/* Developer credit */}
        <div className="mt-6">
          <FyvorexBadge />
        </div>
      </div>
    </main>
  );
}
