"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Eye, EyeOff, Loader2, Smartphone, Download } from "lucide-react";
import { supabase } from "@/lib/supabase";
import FyvorexBadge from "@/components/FyvorexBadge";

const inputCls =
  "w-full px-4 py-2.5 rounded-xl border border-gray-200 bg-white text-sm text-gray-900 " +
  "placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-rose-300 " +
  "focus:border-transparent transition";

export default function LoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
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

    if (!email.trim()) return setError("Email is required.");
    if (!password) return setError("Password is required.");

    setLoading(true);

    const { error: authError } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });

    if (authError) {
      // Supabase returns "Invalid login credentials" for wrong email/password —
      // surface it directly; it's already user-friendly.
      setError(authError.message);
      setLoading(false);
      return;
    }

    router.replace("/");
  }

  return (
    <main className="flex min-h-screen w-full items-center justify-center bg-gradient-to-br from-rose-50 via-pink-50 to-orange-50 px-4 py-10">
      <div className="w-full max-w-[440px]">

        {/* Brand */}
        <div className="flex flex-col items-center mb-8">
          <div className="w-20 h-20 rounded-2xl bg-white border border-rose-100 flex items-center justify-center shadow-lg overflow-hidden mb-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo.jpg"
              alt="Laya logo"
              className="w-full h-full object-cover"
            />
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-gray-900">Laya</h1>
          <p className="mt-1 text-sm text-gray-500">Welcome back — sign in to continue</p>
        </div>

        {/* Card */}
        <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-7 sm:p-8">
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>

            {/* Email */}
            <div>
              <label htmlFor="email" className="block text-sm font-semibold text-gray-700 mb-1.5">
                Email address
              </label>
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

            {/* Password */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="password" className="text-sm font-semibold text-gray-700">
                  Password
                </label>
                <button
                  type="button"
                  className="text-xs text-rose-500 hover:underline font-medium"
                  onClick={() => setError("Password reset is not yet enabled.")}
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative">
                <input
                  id="password"
                  type={showPw ? "text" : "password"}
                  autoComplete="current-password"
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

            {/* Error */}
            {error && (
              <p className="text-xs text-rose-600 bg-rose-50 border border-rose-100 rounded-lg px-3 py-2">
                {error}
              </p>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-rose-500 text-white text-sm font-semibold hover:bg-rose-600 active:scale-[0.98] disabled:opacity-70 disabled:cursor-not-allowed transition-all shadow-sm mt-1"
            >
              {loading ? (
                <><Loader2 size={16} className="animate-spin" /> Signing in…</>
              ) : (
                "Sign In"
              )}
            </button>
          </form>
        </div>

        {/* Footer */}
        <p className="mt-5 text-center text-sm text-gray-500">
          Don&apos;t have an account?{" "}
          <Link href="/signup" className="font-semibold text-rose-500 hover:text-rose-600 transition-colors">
            Sign up
          </Link>
        </p>

        {/* Android app download showcase */}
        <div className="mt-6 flex flex-col items-center gap-3 rounded-2xl border border-pink-100
          bg-white/70 p-4 text-center sm:flex-row sm:text-left">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-500 text-white shadow-sm">
            <Smartphone size={20} />
          </div>
          <div className="flex-1">
            <p className="text-sm font-bold text-gray-900">Get the Laya Android App</p>
            <p className="text-xs text-gray-500">Fuller screen, faster chats, always at hand.</p>
          </div>
          <a
            href="/Laya.apk"
            download="Laya.apk"
            className="inline-flex w-full items-center justify-center gap-2 rounded-full
              bg-rose-500 px-5 py-2.5 text-sm font-semibold text-white shadow-sm
              transition-colors hover:bg-rose-600 active:scale-[0.98] sm:w-auto"
          >
            <Download size={16} /> Download APK
          </a>
        </div>

        {/* Developer credit */}
        <div className="mt-6">
          <FyvorexBadge />
        </div>
      </div>
    </main>
  );
}
