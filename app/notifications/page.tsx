"use client";

import { useState } from "react";
import { Heart, MessageCircle, UserPlus, Star, Bell, CheckCheck } from "lucide-react";
import SparksNav from "../components/SparksNav";

// ─── Types ───────────────────────────────────────────────────────────────────

type NotifType = "match" | "message" | "like" | "follow";

interface Notification {
  id: number;
  type: NotifType;
  title: string;
  body: string;
  time: string;
  read: boolean;
  avatarUrl: string;
}

// ─── Data ─────────────────────────────────────────────────────────────────────

const INITIAL_NOTIFS: Notification[] = [
  {
    id: 1,
    type: "match",
    title: "New Match! 🎉",
    body: "Priya Sharma matched with you! You can now send her a message.",
    time: "2 min ago",
    read: false,
    avatarUrl: "https://i.pravatar.cc/80?img=47",
  },
  {
    id: 2,
    type: "message",
    title: "New message from Arjun",
    body: "Arjun Nair: \"Hey! Saw you're into hiking too — trails near Nandi Hills?\"",
    time: "15 min ago",
    read: false,
    avatarUrl: "https://i.pravatar.cc/80?img=11",
  },
  {
    id: 3,
    type: "like",
    title: "Meera liked your profile",
    body: "Meera Iyer gave your profile a heart. Check hers out!",
    time: "1 hr ago",
    read: false,
    avatarUrl: "https://i.pravatar.cc/80?img=48",
  },
  {
    id: 4,
    type: "match",
    title: "It's a Match! 💘",
    body: "You and Karthik Raj both swiped right. Break the ice!",
    time: "3 hr ago",
    read: true,
    avatarUrl: "https://i.pravatar.cc/80?img=15",
  },
  {
    id: 5,
    type: "follow",
    title: "Divya Menon viewed your profile",
    body: "Divya from Coimbatore checked you out — maybe make the first move?",
    time: "Yesterday",
    read: true,
    avatarUrl: "https://i.pravatar.cc/80?img=49",
  },
  {
    id: 6,
    type: "message",
    title: "New message from Rahul",
    body: "Rahul Verma: \"Still figuring things out but your bio cracked me up 😄\"",
    time: "Yesterday",
    read: true,
    avatarUrl: "https://i.pravatar.cc/80?img=12",
  },
  {
    id: 7,
    type: "like",
    title: "3 people liked your profile",
    body: "Your profile is on fire today — 3 new likes since this morning.",
    time: "2 days ago",
    read: true,
    avatarUrl: "https://i.pravatar.cc/80?img=20",
  },
];

// ─── Icon map ─────────────────────────────────────────────────────────────────

const TYPE_META: Record<NotifType, { icon: React.ReactNode; color: string }> = {
  match:   { icon: <Heart size={14} fill="currentColor" />,    color: "bg-rose-100 text-rose-500"   },
  message: { icon: <MessageCircle size={14} />,                color: "bg-blue-100 text-blue-500"   },
  like:    { icon: <Star size={14} fill="currentColor" />,     color: "bg-yellow-100 text-yellow-500" },
  follow:  { icon: <UserPlus size={14} />,                     color: "bg-purple-100 text-purple-500" },
};

// ─── Single Notification Row ──────────────────────────────────────────────────

function NotifRow({
  notif,
  onRead,
}: {
  notif: Notification;
  onRead: (id: number) => void;
}) {
  const meta = TYPE_META[notif.type];

  return (
    <li
      onClick={() => onRead(notif.id)}
      className={`flex items-start gap-4 px-4 py-4 cursor-pointer transition-colors hover:bg-rose-50/50 rounded-xl ${
        !notif.read ? "bg-pink-50/60" : "bg-white"
      }`}
    >
      {/* Avatar + type badge */}
      <div className="relative flex-shrink-0">
        <img
          src={notif.avatarUrl}
          alt=""
          className="w-12 h-12 rounded-full object-cover ring-2 ring-white shadow-sm"
        />
        <span className={`absolute -bottom-1 -right-1 w-5 h-5 rounded-full flex items-center justify-center ${meta.color} shadow-sm`}>
          {meta.icon}
        </span>
      </div>

      {/* Text */}
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <p className={`text-sm leading-snug ${!notif.read ? "font-semibold text-gray-900" : "font-medium text-gray-700"}`}>
            {notif.title}
          </p>
          <span className="text-xs text-gray-400 flex-shrink-0 mt-0.5">{notif.time}</span>
        </div>
        <p className="mt-0.5 text-xs text-gray-500 leading-relaxed line-clamp-2">{notif.body}</p>
      </div>

      {/* Unread dot */}
      {!notif.read && (
        <span className="flex-shrink-0 mt-1.5 w-2.5 h-2.5 rounded-full bg-rose-500 ring-2 ring-white" />
      )}
    </li>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function NotificationsPage() {
  const [notifs, setNotifs] = useState<Notification[]>(INITIAL_NOTIFS);

  const unreadCount = notifs.filter((n) => !n.read).length;

  function markRead(id: number) {
    setNotifs((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
  }

  function markAllRead() {
    setNotifs((prev) => prev.map((n) => ({ ...n, read: true })));
  }

  const unread = notifs.filter((n) => !n.read);
  const read   = notifs.filter((n) => n.read);

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <SparksNav notifCount={unreadCount} />

      <main className="flex-1 max-w-3xl mx-auto w-full px-4 sm:px-6 py-8 pb-24 md:pb-10">

        {/* ── Page header ── */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-extrabold text-gray-900">Notifications</h1>
            {unreadCount > 0 ? (
              <p className="text-sm text-gray-500 mt-0.5">
                You have{" "}
                <span className="font-semibold text-rose-500">{unreadCount} unread</span>{" "}
                {unreadCount === 1 ? "notification" : "notifications"}.
              </p>
            ) : (
              <p className="text-sm text-gray-500 mt-0.5">You're all caught up 🎉</p>
            )}
          </div>

          {unreadCount > 0 && (
            <button
              onClick={markAllRead}
              className="flex items-center gap-1.5 px-4 py-2 rounded-full border border-gray-200 text-sm font-medium text-gray-600 hover:border-rose-300 hover:text-rose-500 hover:bg-rose-50 transition-colors"
            >
              <CheckCheck size={15} />
              Mark all as read
            </button>
          )}
        </div>

        {/* ── Notification list ── */}
        {notifs.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-gray-400">
            <Bell size={48} className="mb-4 opacity-30" />
            <p className="text-base font-medium">No notifications yet.</p>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden divide-y divide-gray-50">

            {/* Unread section */}
            {unread.length > 0 && (
              <div>
                <div className="px-4 py-2.5 bg-gray-50 border-b border-gray-100">
                  <span className="text-xs font-bold uppercase tracking-wider text-gray-400">New</span>
                </div>
                <ul>
                  {unread.map((n) => (
                    <NotifRow key={n.id} notif={n} onRead={markRead} />
                  ))}
                </ul>
              </div>
            )}

            {/* Read / earlier section */}
            {read.length > 0 && (
              <div>
                <div className="px-4 py-2.5 bg-gray-50 border-b border-gray-100">
                  <span className="text-xs font-bold uppercase tracking-wider text-gray-400">Earlier</span>
                </div>
                <ul>
                  {read.map((n) => (
                    <NotifRow key={n.id} notif={n} onRead={markRead} />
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
