"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Bell, Home, Heart, MessageCircle, User, LogOut } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useUserContext } from "@/app/components/UserContext";

export const NAV_LINKS = [
  { id: "home", href: "/", icon: <Home size={18} />, label: "Home" },
  { id: "match", href: "/match", icon: <Heart size={18} />, label: "Match" },
  { id: "inbox", href: "/inbox", icon: <MessageCircle size={18} />, label: "Inbox" },
  {
    id: "notifications",
    href: "/notifications",
    icon: <Bell size={18} />,
    label: "Notifications",
  },
  { id: "profile", href: "/profile", icon: <User size={18} />, label: "Profile" },
];

export const MOBILE_NAV_LINKS = [
  { id: "home", href: "/", icon: <Home size={22} />, label: "Home" },
  { id: "match", href: "/match", icon: <Heart size={22} />, label: "Match" },
  { id: "inbox", href: "/inbox", icon: <MessageCircle size={22} />, label: "Inbox" },
  {
    id: "notifications",
    href: "/notifications",
    icon: <Bell size={22} />,
    label: "Alerts",
  },
  { id: "profile", href: "/profile", icon: <User size={22} />, label: "Profile" },
];

const HIDDEN_ROUTES = new Set(["/login", "/signup"]);

// ─── Avatar widget ────────────────────────────────────────────────────────────
// Shows photo if available, otherwise initials in a rose gradient circle.

function NavAvatar() {
  const { profile } = useUserContext();

  if (profile?.avatar_url) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={profile.avatar_url}
        alt={profile.name || "Your profile"}
        className="w-9 h-9 rounded-full object-cover ring-2 ring-rose-200"
      />
    );
  }

  const initials = (profile?.name ?? "")
    .trim().split(/\s+/).filter(Boolean)
    .map((w) => w[0].toUpperCase()).slice(0, 2).join("") || "?";

  return (
    <div className="w-9 h-9 rounded-full ring-2 ring-rose-200 bg-gradient-to-br from-rose-400 to-pink-500 flex items-center justify-center text-white text-xs font-bold select-none">
      {initials}
    </div>
  );
}

// ─── Auth guard ───────────────────────────────────────────────────────────────
// Drop <AuthGuard /> at the top of any protected page to redirect
// unauthenticated visitors to /login.

export function AuthGuard() {
  const router = useRouter();
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (!data.session) router.replace("/login");
    });
  }, [router]);
  return null;
}

// ─── Navbar ───────────────────────────────────────────────────────────────────

export default function Navbar({ notifCount = 0 }: { notifCount?: number }) {
  const pathname = usePathname();
  const router = useRouter();

  // Hide navigation bar on /login and /signup
  if (HIDDEN_ROUTES.has(pathname)) {
    return null;
  }

  async function handleLogout() {
    await supabase.auth.signOut();
    router.replace("/login");
  }

  return (
    <>
      {/* ── DESKTOP TOP NAVBAR ── */}
      <header className="hidden md:flex sticky top-0 z-40 bg-white border-b border-gray-100 shadow-sm">
        <div className="max-w-7xl mx-auto w-full px-6 lg:px-8 flex items-center justify-between h-16">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2 flex-shrink-0">
            <span className="text-2xl">💘</span>
            <span className="text-xl font-extrabold tracking-tight text-rose-500">
              Sparks
            </span>
          </Link>

          {/* Nav links */}
          <nav className="flex items-center gap-1" aria-label="Main navigation">
            {NAV_LINKS.map((link) => {
              const active = pathname === link.href;
              return (
                <Link
                  key={link.id}
                  href={link.href}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium transition-colors ${
                    active
                      ? "bg-rose-50 text-rose-500"
                      : "text-gray-500 hover:text-gray-800 hover:bg-gray-50"
                  }`}
                >
                  {link.icon}
                  {link.label}
                </Link>
              );
            })}
          </nav>

          {/* Right: bell + avatar + logout */}
          <div className="flex items-center gap-3">
            <Link
              href="/notifications"
              className="relative p-2 rounded-full hover:bg-gray-50 transition-colors"
              aria-label="Notifications"
            >
              <Bell size={20} className="text-gray-600" />
              {notifCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full border-2 border-white" />
              )}
            </Link>

            <Link href="/profile" aria-label="Your profile">
              <NavAvatar />
            </Link>

            <button
              onClick={handleLogout}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium text-gray-500 hover:text-rose-500 hover:bg-rose-50 transition-colors cursor-pointer"
              aria-label="Logout"
            >
              <LogOut size={16} />
              <span className="hidden lg:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>

      {/* ── MOBILE TOP HEADER ── */}
      <header className="md:hidden sticky top-0 z-40 bg-white border-b border-gray-100 shadow-sm">
        <div className="flex items-center justify-between px-4 py-3">
          <Link href="/" className="flex items-center gap-2">
            <span className="text-2xl">💘</span>
            <span className="text-xl font-extrabold tracking-tight text-rose-500">
              Sparks
            </span>
          </Link>

          <div className="flex items-center gap-1">
            <Link
              href="/notifications"
              className="relative p-2 rounded-full hover:bg-gray-50 transition-colors"
              aria-label="Notifications"
            >
              <Bell size={22} className="text-gray-700" />
              {notifCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 bg-red-500 rounded-full border-2 border-white" />
              )}
            </Link>

            <button
              onClick={handleLogout}
              className="p-2 rounded-full text-gray-500 hover:text-rose-500 hover:bg-rose-50 transition-colors cursor-pointer"
              aria-label="Logout"
            >
              <LogOut size={20} />
            </button>
          </div>
        </div>
      </header>

      {/* ── MOBILE BOTTOM NAV ── */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-gray-100 shadow-[0_-2px_12px_rgba(0,0,0,0.06)]"
      >
        <div className="flex">
          {MOBILE_NAV_LINKS.map((tab) => {
            const active = pathname === tab.href;
            return (
              <Link
                key={tab.id}
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={`flex-1 flex flex-col items-center justify-center py-3 gap-0.5 transition-colors relative ${
                  active ? "text-rose-500" : "text-gray-400 hover:text-gray-600"
                }`}
                aria-label={tab.label}
              >
                {tab.icon}
                <span className="text-[10px] font-medium">{tab.label}</span>
                {active && (
                  <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-6 h-0.5 bg-rose-500 rounded-full" />
                )}
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
