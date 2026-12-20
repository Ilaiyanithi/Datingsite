import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const rawUrl  = (process.env.NEXT_PUBLIC_SUPABASE_URL  ?? "").trim();
const rawAnon = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "").trim();

// An env var that is undefined, empty, whitespace-only, or not a parseable URL
// counts as missing. `?? ""` alone is not enough because .env.local can define
// an EMPTY value (`NEXT_PUBLIC_SUPABASE_URL=`), which previously slipped
// through as "" and still made createClient throw "supabaseUrl is required".
let supabaseUrl: string | null = rawUrl.length > 0 ? rawUrl : null;
if (supabaseUrl) {
  try { new URL(supabaseUrl); }
  catch { supabaseUrl = null; }
}
const supabaseAnon = rawAnon.length > 0 ? rawAnon : null;

/** True when both public Supabase env vars are present in .env.local. */
export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnon);

if (!isSupabaseConfigured && typeof window !== "undefined") {
  console.warn(
    "[ilaiyaah] Missing NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY. " +
    "Create .env.local with your Supabase project's API values and restart the dev server."
  );
}

// Create the client with placeholder credentials when env vars are missing so
// module evaluation never throws. Previously `createClient(undefined, ...)`
// crashed at import time, and because UserContext imports this module from the
// root layout, the whole app failed to render. With placeholders the UI boots
// and each data call fails soft instead (see getCurrentUser below).
export const supabase: SupabaseClient = createClient(
  supabaseUrl  ?? "https://placeholder.supabase.co",
  supabaseAnon ?? "public-placeholder-anon-key",
);

/**
 * Current logged-in user, or null when Supabase isn't configured, the session
 * can't be read, or the request fails (e.g. placeholder credentials).
 * Use this instead of `supabase.auth.getUser()` so pages degrade gracefully.
 */
export async function getCurrentUser() {
  try {
    if (!isSupabaseConfigured) return null;
    const { data: { user } } = await supabase.auth.getUser();
    return user ?? null;
  } catch {
    return null;
  }
}
