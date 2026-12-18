"use client";

// Legacy localStorage helpers — kept for backwards compat with any
// remaining callers, but auth is now driven by Supabase sessions.
// See components/Navbar.tsx for the AuthGuard implementation.

const AUTH_KEY = "sparks_authed";

export function getIsAuthed(): boolean {
  if (typeof window === "undefined") return false;
  return localStorage.getItem(AUTH_KEY) === "true";
}

export function setAuthed(value: boolean): void {
  if (typeof window === "undefined") return;
  if (value) {
    localStorage.setItem(AUTH_KEY, "true");
  } else {
    localStorage.removeItem(AUTH_KEY);
  }
}
