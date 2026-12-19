"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  type ReactNode,
} from "react";
import { supabase, getCurrentUser } from "@/lib/supabase";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface UserProfile {
  id: string;
  name: string;
  avatar_url: string | null;
}

interface UserContextValue {
  profile: UserProfile | null;
  /** Call this after a successful profile save to push the new avatar/name to the navbar instantly. */
  refreshProfile: () => Promise<void>;
}

// ─── Context ──────────────────────────────────────────────────────────────────

const UserContext = createContext<UserContextValue>({
  profile: null,
  refreshProfile: async () => {},
});

export function useUserContext() {
  return useContext(UserContext);
}

// ─── Provider ─────────────────────────────────────────────────────────────────

export function UserProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<UserProfile | null>(null);

  const refreshProfile = useCallback(async () => {
    try {
      const user = await getCurrentUser();
      if (!user) { setProfile(null); return; }

      const { data } = await supabase
        .from("profiles")
        .select("id, name, avatar_url")
        .eq("id", user.id)
        .single();

      if (data) {
        setProfile({ id: data.id, name: data.name ?? "", avatar_url: data.avatar_url ?? null });
      } else {
        // Profile row doesn't exist yet — seed with email prefix so navbar has something
        const emailPrefix = user.email?.split("@")[0] ?? "You";
        setProfile({ id: user.id, name: emailPrefix, avatar_url: null });
      }
    } catch {
      // Missing/invalid Supabase config or failed request — render logged-out.
      setProfile(null);
    }
  }, []);

  // Load on mount + re-load whenever the Supabase auth state changes (login/logout)
  useEffect(() => {
    refreshProfile();
    const { data: { subscription } } = supabase.auth.onAuthStateChange(() => {
      refreshProfile();
    });
    return () => subscription.unsubscribe();
  }, [refreshProfile]);

  return (
    <UserContext.Provider value={{ profile, refreshProfile }}>
      {children}
    </UserContext.Provider>
  );
}
