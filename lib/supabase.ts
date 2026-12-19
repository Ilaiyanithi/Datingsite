import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const supabaseUrl  = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/** True when both public Supabase env vars are present in .env.local. */
export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnon);

if (!isSupabaseConfigured && typeof window !== "undefined") {
  console.warn(
    "[Sparks] Missing NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY. " +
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
