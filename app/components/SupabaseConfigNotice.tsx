"use client";

import { isSupabaseConfigured } from "@/lib/supabase";

/**
 * Renders a clear setup banner when the public Supabase env vars are missing,
 * instead of the app crashing with "supabaseUrl is required".
 */
export default function SupabaseConfigNotice() {
  if (isSupabaseConfigured) return null;

  return (
    <div className="bg-amber-50 border-b border-amber-200 px-4 py-3">
      <p className="mx-auto max-w-3xl text-sm font-medium text-amber-800">
        ⚠️ Supabase is not configured. Create <code className="font-mono">.env.local</code> in the
        project root with <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
        <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> from your Supabase
        dashboard (Project Settings → API), then restart the dev server.
      </p>
    </div>
  );
}
