import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const rawUrl = (process.env.EXPO_PUBLIC_SUPABASE_URL ?? '').trim();
const rawAnon = (process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '').trim();

let supabaseUrl: string | null = rawUrl.length > 0 ? rawUrl : null;
if (supabaseUrl) {
  try {
    new URL(supabaseUrl);
  } catch {
    supabaseUrl = null;
  }
}
const supabaseAnon = rawAnon.length > 0 ? rawAnon : null;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnon);

if (!isSupabaseConfigured) {
  console.warn(
    '[ilaiyaah] Missing EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_ANON_KEY in mobile/.env.'
  );
}

export const supabase: SupabaseClient = createClient(
  supabaseUrl ?? 'https://placeholder.supabase.co',
  supabaseAnon ?? 'public-placeholder-anon-key',
  {
    auth: {
      storage: AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  }
);

export async function getCurrentUser() {
  try {
    if (!isSupabaseConfigured) return null;
    const {
      data: { user },
    } = await supabase.auth.getUser();
    return user ?? null;
  } catch {
    return null;
  }
}
