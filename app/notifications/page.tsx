"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { Heart, MessageCircle, Bell, CheckCheck, Loader2, UserPlus } from "lucide-react";
import SparksNav, { AuthGuard } from "../components/SparksNav";
import { supabase, getCurrentUser } from "@/lib/supabase";

// ─── Types ───────────────────────────────────────────────────────────────────
// Exact schema: notifications(id, user_id, text, is_read, created_at)

interface Notification {
  id: string;
  text: string;
  is_read: boolean;
  created_at: string;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function notifMeta(text: string): {
  icon: React.ReactNode;
  color: string;
  navTarget: string | null;
} {
  const lower = text.toLowerCase();
  if (lower.includes("match request") || lower.includes("sent you")) {
    return {
      icon: <UserPlus size={14} />,
      color: "bg-purple-100 text-purple-500",
      navTarget: "/match?tab=requests",
    };
  }
  if (lower.includes("it's a match") || lower.includes("can now message") || lower.includes("accepted your")) {
    return {
      icon: <Heart size={14} fill="currentColor" />,
      color: "bg-rose-100 text-rose-500",
      navTarget: "/inbox",
    };
  }
  if (lower.includes("message")) {
    return {
      icon: <MessageCircle size={14} />,
      color: "bg-blue-100 text-blue-500",
      navTarget: "/inbox",
    };
  }
  return { icon: <Bell size={14} />, color: "bg-gray-100 text-gray-500", navTarget: null };
}

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins  = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days  = Math.floor(diff / 86400000);
  if (mins  <  1) return "Just now";
  if (mins  < 60) return `${mins}m ago`;
  if (hours < 24) return `${hours}h ago`;
  return `${days}d ago`;
}

// ─── Row ─────────────────────────────────────────────────────────────────────

function NotifRow({
  notif,
  onRead,
  onClick,
}: {
  notif: Notification;
  onRead: (id: string) => void;
  onClick: (notif: Notification) => void;
}) {
  const { icon, color, navTarget } = notifMeta(notif.text);

  return (
    <li
      onClick={() => { onRead(notif.id); onClick(notif); }}
      className={`flex items-start gap-4 px-4 py-4 cursor-pointer transition-colors
        hover:bg-rose-50/50 ${!notif.is_read ? "bg-pink-50/60" : "bg-white"}`}
    >
      <div className={`flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center ${color}`}>
        {icon}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <p className={`text-sm leading-snug ${!notif.is_read ? "font-semibold text-gray-900" : "font-medium text-gray-700"}`}>
            {notif.text}
          </p>
          <span className="text-xs text-gray-400 flex-shrink-0 mt-0.5">{timeAgo(notif.created_at)}</span>
        </div>
        {navTarget && (
          <p className="mt-1 text-[10px] text-rose-400 font-medium">
            {navTarget.includes("requests") ? "Tap to view Requests →" : "Tap to open Inbox →"}
          </p>
        )}
      </div>
      {!notif.is_read && (
        <span className="flex-shrink-0 mt-1.5 w-2.5 h-2.5 rounded-full bg-rose-500 ring-2 ring-white" />
      )}
    </li>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function NotificationsPage() {
  const router = useRouter();
  const [notifs,  setNotifs]  = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);

  // ── Load from DB ────────────────────────────────────────────────────────

  const loadNotifs = useCallback(async () => {
    setLoading(true);
    try {
    const user = await getCurrentUser();
    if (!user) { setNotifs([]); return; }

    const { data, error } = await supabase
      .from("notifications")
      .select("id, text, is_read, created_at")   // exact columns only
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (error) console.error("notifications.select:", error.message);
    setNotifs((data as Notification[]) ?? []);
    } catch (e) {
      console.warn("[Notifications] load failed:", (e as Error).message);
      setNotifs([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadNotifs(); }, [loadNotifs]);

  // ── Real-time subscription ──────────────────────────────────────────────
  // Build the channel BEFORE calling subscribe() so .on() runs first.

  useEffect(() => {
    let cancelled = false;

    void getCurrentUser().then(user => {
      if (!user || cancelled) return;
      const uid = user.id;

      // Always remove any previous channel first
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
        channelRef.current = null;
      }

      // Build → attach listener → subscribe (correct order)
      const ch = supabase
        .channel(`notifs-${uid}`)
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "notifications",
            filter: `user_id=eq.${uid}`,
          },
          (payload) => {
            setNotifs((prev) => [payload.new as Notification, ...prev]);
          }
        );

      ch.subscribe();
      channelRef.current = ch;
    });

    return () => {
      cancelled = true;
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
        channelRef.current = null;
      }
    };
  }, []); // runs once on mount

  // ── Derived ─────────────────────────────────────────────────────────────

  const unreadCount = notifs.filter((n) => !n.is_read).length;
  const unread      = notifs.filter((n) => !n.is_read);
  const read        = notifs.filter((n) =>  n.is_read);

  // ── Actions ─────────────────────────────────────────────────────────────

  async function markRead(id: string) {
    setNotifs((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    await supabase.from("notifications").update({ is_read: true }).eq("id", id);
  }

  async function markAllRead() {
    const user = await getCurrentUser();
    if (!user) return;
    setNotifs((prev) => prev.map((n) => ({ ...n, is_read: true })));
    await supabase.from("notifications").update({ is_read: true }).eq("user_id", user.id);
  }

  function handleClick(notif: Notification) {
    const lower = notif.text.toLowerCase();
    if (lower.includes("match request") || lower.includes("sent you")) {
      router.push("/match?tab=requests");
    } else if (
      lower.includes("it's a match") ||
      lower.includes("can now message") ||
      lower.includes("accepted your")
    ) {
      router.push("/inbox");
    }
  }

  // ── Render ───────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <AuthGuard />
      <SparksNav notifCount={unreadCount} />

      <main className="flex-1 max-w-3xl mx-auto w-full px-4 sm:px-6 py-8 pb-24 md:pb-10">

        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-extrabold text-gray-900">Notifications</h1>
            {!loading && (
              <p className="text-sm text-gray-500 mt-0.5">
                {unreadCount > 0 ? (
                  <>You have <span className="font-semibold text-rose-500">{unreadCount} unread</span>.</>
                ) : (
                  "You're all caught up 🎉"
                )}
              </p>
            )}
          </div>
          {unreadCount > 0 && (
            <button
              onClick={markAllRead}
              className="flex items-center gap-1.5 px-4 py-2 rounded-full border border-gray-200
                text-sm font-medium text-gray-600 hover:border-rose-300 hover:text-rose-500
                hover:bg-rose-50 transition-colors"
            >
              <CheckCheck size={15} /> Mark all as read
            </button>
          )}
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-24">
            <Loader2 size={32} className="animate-spin text-rose-400" />
          </div>
        ) : notifs.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-gray-400">
            <Bell size={48} className="mb-4 opacity-30" />
            <p className="text-base font-medium">No notifications yet.</p>
            <p className="text-sm mt-1">We&apos;ll let you know when something happens.</p>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden divide-y divide-gray-50">
            {unread.length > 0 && (
              <div>
                <div className="px-4 py-2.5 bg-gray-50 border-b border-gray-100">
                  <span className="text-xs font-bold uppercase tracking-wider text-gray-400">New</span>
                </div>
                <ul>
                  {unread.map((n) => (
                    <NotifRow key={n.id} notif={n} onRead={markRead} onClick={handleClick} />
                  ))}
                </ul>
              </div>
            )}
            {read.length > 0 && (
              <div>
                <div className="px-4 py-2.5 bg-gray-50 border-b border-gray-100">
                  <span className="text-xs font-bold uppercase tracking-wider text-gray-400">Earlier</span>
                </div>
                <ul>
                  {read.map((n) => (
                    <NotifRow key={n.id} notif={n} onRead={markRead} onClick={handleClick} />
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
