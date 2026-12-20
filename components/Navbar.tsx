"use client";

import { Suspense, useEffect, useState, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Bell, Home, Heart, MessageCircle, Search, User, LogOut } from "lucide-react";
import { supabase, getCurrentUser } from "@/lib/supabase";
import { useUserContext } from "@/app/components/UserContext";

// ─── Nav link definitions ─────────────────────────────────────────────────────

export const NAV_LINKS = [
  { id: "home", href: "/", icon: <Home size={18} />, label: "Home" },
  { id: "match", href: "/match", icon: <Heart size={18} />, label: "Match" },
  { id: "inbox", href: "/inbox", icon: <MessageCircle size={18} />, label: "Inbox" },
  { id: "notifications", href: "/notifications", icon: <Bell size={18} />, label: "Notifications" },
  { id: "profile", href: "/profile", icon: <User size={18} />, label: "Profile" },
];

export const MOBILE_NAV_LINKS = [
  { id: "home", href: "/", icon: <Home size={22} />, label: "Home" },
  { id: "match", href: "/match", icon: <Heart size={22} />, label: "Match" },
  { id: "inbox", href: "/inbox", icon: <MessageCircle size={22} />, label: "Inbox" },
  { id: "search", href: "/search", icon: <Search size={22} />, label: "Search" },
  { id: "profile", href: "/profile", icon: <User size={22} />, label: "Profile" },
];

const HIDDEN_ROUTES = new Set(["/login", "/signup"]);

// ─── Live badge counts hook ───────────────────────────────────────────────────

function useLiveBadges(externalInboxUnread?: number) {
  const [inboxUnread, setInboxUnread] = useState(externalInboxUnread ?? 0);
  const [notifUnread, setNotifUnread] = useState(0);
  const inboxChRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const notifChRef = useRef<ReturnType<typeof supabase.channel> | null>(null);

  // Prefer the value passed from InboxClient (more accurate) if provided
  useEffect(() => {
    if (externalInboxUnread !== undefined) setInboxUnread(externalInboxUnread);
  }, [externalInboxUnread]);

  useEffect(() => {
    let active = true;

    async function fetchCounts(userId: string) {
      try {
        // Run matches and unread notifications queries in parallel
        const unreadNotifPromise = supabase
          .from("notifications")
          .select("id", { count: "exact", head: true })
          .eq("user_id", userId)
          .eq("is_read", false);

        if (externalInboxUnread === undefined) {
          const [{ data: sent }, { data: received }, { count: nCount }] = await Promise.all([
            supabase.from("matches").select("id").eq("sender_id", userId).eq("status", "matched"),
            supabase.from("matches").select("id").eq("receiver_id", userId).eq("status", "matched"),
            unreadNotifPromise,
          ]);
          if (!active) return;
          setNotifUnread(nCount ?? 0);

          const allMatchIds = [
            ...(sent ?? []).map(r => r.id as string),
            ...(received ?? []).map(r => r.id as string),
          ];
          if (allMatchIds.length > 0) {
            const { count } = await supabase
              .from("messages")
              .select("id", { count: "exact", head: true })
              .in("match_id", allMatchIds)
              .neq("sender_id", userId)
              .eq("is_read", false);
            if (!active) return;
            setInboxUnread(count ?? 0);
          } else {
            setInboxUnread(0);
          }
        } else {
          const { count: nCount } = await unreadNotifPromise;
          if (!active) return;
          setNotifUnread(nCount ?? 0);
        }
      } catch {
        // Unconfigured Supabase or failed request — badges simply stay at 0.
      }
    }

    function subscribeChannels(userId: string) {
      if (!active) return;

      try {
        const suffix = `${userId}-${Math.random().toString(36).slice(2, 8)}`;

        // Real-time: new/updated messages (created once per mount)
        const msgCh = supabase
          .channel(`navbar-msgs-${suffix}`)
          .on("postgres_changes", {
            event: "INSERT", schema: "public", table: "messages",
          }, (payload) => {
            const msg = payload.new as { sender_id: string; is_read: boolean };
            if (msg.sender_id !== userId && !msg.is_read) {
              if (externalInboxUnread === undefined) {
                setInboxUnread(n => n + 1);
              }
            }
          })
          .on("postgres_changes", {
            event: "UPDATE", schema: "public", table: "messages",
          }, () => {
            // Re-fetch counts only — never recreate channels here
            if (externalInboxUnread === undefined) {
              void fetchCounts(userId);
            }
          })
          .subscribe();
        inboxChRef.current = msgCh;

        // Real-time: new/updated notifications (created once per mount)
        const notifCh = supabase
          .channel(`navbar-notifs-${suffix}`)
          .on("postgres_changes", {
            event: "INSERT", schema: "public", table: "notifications",
            filter: `user_id=eq.${userId}`,
          }, () => {
            setNotifUnread(n => n + 1);
          })
          .on("postgres_changes", {
            event: "UPDATE", schema: "public", table: "notifications",
            filter: `user_id=eq.${userId}`,
          }, () => {
            void fetchCounts(userId);
          })
          .subscribe();
        notifChRef.current = notifCh;
      } catch {
        // Unconfigured Supabase or failed request — badges simply stay at 0.
      }
    }

    void getCurrentUser().then(user => {
      if (!user || !active) return;
      void fetchCounts(user.id);
      subscribeChannels(user.id);
    });

    return () => {
      active = false;
      if (inboxChRef.current) {
        supabase.removeChannel(inboxChRef.current);
        inboxChRef.current = null;
      }
      if (notifChRef.current) {
        supabase.removeChannel(notifChRef.current);
        notifChRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { inboxUnread, notifUnread };
}

// ─── Small badge chip ─────────────────────────────────────────────────────────

function Badge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span className="inline-flex items-center justify-center min-w-4 h-4 rounded-full
      bg-rose-500 px-1 text-[10px] font-bold text-white leading-none">
      {count > 99 ? "99+" : count}
    </span>
  );
}

// ─── Avatar ───────────────────────────────────────────────────────────────────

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
    .map(w => w[0].toUpperCase()).slice(0, 2).join("") || "?";
  return (
    <div className="w-9 h-9 rounded-full ring-2 ring-rose-200 bg-gradient-to-br
      from-rose-400 to-pink-500 flex items-center justify-center text-white text-xs font-bold select-none">
      {initials}
    </div>
  );
}

// ─── Bottom-nav avatar (logged-in user photo or initial) ─────────────────────

function NavTabAvatar({ active }: { active: boolean }) {
  const { profile } = useUserContext();
  if (profile?.avatar_url) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={profile.avatar_url}
        alt={profile.name || "Your profile"}
        className={`h-6 w-6 rounded-full object-cover ${active ? "ring-2 ring-pink-500" : "ring-1 ring-gray-200"}`}
      />
    );
  }
  const initial = (profile?.name ?? "").trim().charAt(0).toUpperCase() || "?";
  return (
    <div className={`flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br
      from-rose-400 to-pink-500 text-[10px] font-bold text-white select-none
      ${active ? "ring-2 ring-pink-500" : ""}`}>
      {initial}
    </div>
  );
}

// ─── AuthGuard ────────────────────────────────────────────────────────────────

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

/**
 * URL data (`usePathname`) must be consumed inside a <Suspense> boundary on
 * dynamic routes (e.g. /profile/[id]) or the production build fails with
 * "Next.js encountered URL data usePathname() in a Client Component outside
 * of <Suspense>". The default export wraps the real content in Suspense so
 * every page mounting the navbar is covered.
 */
export default function Navbar(props: {
  notifCount?: number;
  inboxUnread?: number;
}) {
  return (
    <Suspense fallback={<div className="h-16 bg-white border-b border-gray-100" />}>
      <NavbarContent {...props} />
    </Suspense>
  );
}

function NavbarContent({
  notifCount = 0,     // legacy prop — still accepted but badges come from live hook
  inboxUnread,        // passed from InboxClient for exact count
}: {
  notifCount?: number;
  inboxUnread?: number;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { inboxUnread: liveInbox, notifUnread: liveNotif } = useLiveBadges(inboxUnread);

  // Also account for the legacy notifCount prop for pages that pass it
  const notifBadge = Math.max(liveNotif, notifCount);

  if (HIDDEN_ROUTES.has(pathname)) return null;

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
          <Link href="/" prefetch={true} className="flex items-center gap-2 flex-shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo.png"
              alt="ilaiyaah logo"
              className="h-9 w-9 rounded-lg object-cover mix-blend-multiply"
            />
            <span className="text-xl font-extrabold tracking-tight text-rose-500">ilaiyaah</span>
          </Link>

          {/* Nav links with badges */}
          <nav className="flex items-center gap-1" aria-label="Main navigation">
            {NAV_LINKS.map(link => {
              const active = pathname === link.href;
              const badge = link.id === "inbox"
                ? liveInbox
                : link.id === "notifications"
                  ? notifBadge
                  : 0;
              return (
                <Link
                  key={link.id}
                  href={link.href}
                  prefetch={true}
                  aria-current={active ? "page" : undefined}
                  className={`relative flex items-center gap-1.5 px-4 py-2 rounded-full text-sm
                    font-medium transition-colors ${active
                      ? "bg-rose-50 text-rose-500"
                      : "text-gray-500 hover:text-gray-800 hover:bg-gray-50"
                    }`}
                >
                  {link.icon}
                  {link.label}
                  {badge > 0 && (
                    <span className="ml-0.5">
                      <Badge count={badge} />
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Right: bell + avatar + logout */}
          <div className="flex items-center gap-3">
            <Link
              href="/notifications"
              prefetch={true}
              className="relative p-2 rounded-full hover:bg-gray-50 transition-colors"
              aria-label="Notifications"
            >
              <Bell size={20} className="text-gray-600" />
              {notifBadge > 0 && (
                <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full border-2 border-white" />
              )}
            </Link>

            <Link href="/profile" prefetch={true} aria-label="Your profile">
              <NavAvatar />
            </Link>

            <button
              onClick={handleLogout}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium
                text-gray-500 hover:text-rose-500 hover:bg-rose-50 transition-colors cursor-pointer"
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
        {/* 3-column grid: spacer | perfectly centered logo | bell far right */}
        <div className="grid grid-cols-3 items-center px-4 py-3">
          <span aria-hidden="true" />

          <Link href="/" prefetch={true} className="flex items-center justify-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo.png"
              alt="ilaiyaah logo"
              className="h-8 w-8 rounded-lg object-cover mix-blend-multiply"
            />
            <span className="text-xl font-extrabold tracking-tight text-rose-500">ilaiyaah</span>
          </Link>

          <div className="flex items-center justify-end">
            <Link
              href="/notifications"
              prefetch={true}
              className="relative p-2 rounded-full hover:bg-gray-50 transition-colors"
              aria-label="Notifications"
            >
              <Bell size={22} className="text-gray-700" />
              {notifBadge > 0 && (
                <span className="absolute top-1 right-1 w-2.5 h-2.5 bg-red-500 rounded-full border-2 border-white" />
              )}
            </Link>
          </div>
        </div>
      </header>

      {/* ── MOBILE BOTTOM NAV ── */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-gray-100 shadow-[0_-2px_12px_rgba(0,0,0,0.06)]"
      >
        <div className="flex">
          {MOBILE_NAV_LINKS.map(tab => {
            const active = pathname === tab.href;
            const badge = tab.id === "inbox" ? liveInbox : 0;
            return (
              <Link
                key={tab.id}
                href={tab.href}
                prefetch={true}
                aria-current={active ? "page" : undefined}
                className={`flex-1 flex flex-col items-center justify-center py-3 gap-0.5
                  transition-colors relative ${active ? "text-rose-500" : "text-gray-400 hover:text-gray-600"
                  }`}
                aria-label={tab.label}
              >
                <div className="relative">
                  {tab.id === "profile"
                    ? <NavTabAvatar active={active} />
                    : tab.icon}
                  {badge > 0 && (
                    <span className="absolute -top-1 -right-2 min-w-4 h-4 rounded-full bg-rose-500
                      flex items-center justify-center px-0.5 text-[9px] font-bold text-white">
                      {badge > 9 ? "9+" : badge}
                    </span>
                  )}
                </div>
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
