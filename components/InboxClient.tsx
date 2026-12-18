"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  CheckCheck,
  Heart,
  Info,
  Lock,
  MessageCircleHeart,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

type RelationshipStatus =
  | "Friendship"
  | "Situationship"
  | "Benching"
  | "Living Together"
  | "Casual"
  | "Serious";

interface ChatMessage {
  id: string;
  sender: "me" | "them";
  text: string;
  time: string;
}

interface MatchedUser {
  id: string;
  name: string;
  age: number;
  city: string;
  initials: string;
  avatarGradient: string;
  status: RelationshipStatus;
  online: boolean;
  lastActive: string;
  matchedOn: string;
  unreadCount: number;
  messages: ChatMessage[];
}

const STATUS_BADGE_STYLES: Record<RelationshipStatus, string> = {
  Serious:
    "bg-rose-50 text-rose-600 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-900/60",
  Casual:
    "bg-pink-50 text-pink-600 border-pink-200 dark:bg-pink-950/50 dark:text-pink-300 dark:border-pink-900/60",
  Friendship:
    "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900/60",
  Situationship:
    "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-900/60",
  "Living Together":
    "bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/50 dark:text-violet-300 dark:border-violet-900/60",
  Benching:
    "bg-zinc-100 text-zinc-600 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700",
};

const INITIAL_MATCHES: MatchedUser[] = [
  {
    id: "ananya",
    name: "Ananya Sharma",
    age: 25,
    city: "Bengaluru",
    initials: "AS",
    avatarGradient: "from-rose-400 to-pink-500",
    status: "Serious",
    online: true,
    lastActive: "Online now",
    matchedOn: "Matched 2 days ago",
    unreadCount: 2,
    messages: [
      {
        id: "m1",
        sender: "them",
        text: "Hey! Saw on your profile you love weekend filter coffee hunts in Indiranagar ☕",
        time: "10:12 AM",
      },
      {
        id: "m2",
        sender: "me",
        text: "Yes! Still trying to find the best spot. Any secret favorites?",
        time: "10:15 AM",
      },
      {
        id: "m3",
        sender: "them",
        text: "Third Wave is nice, but there's a tiny place off 12th Main that makes the best cold brew.",
        time: "10:17 AM",
      },
      {
        id: "m4",
        sender: "them",
        text: "Want to check it out this Saturday morning?",
        time: "10:18 AM",
      },
    ],
  },
  {
    id: "rohan",
    name: "Rohan Verma",
    age: 27,
    city: "Mumbai",
    initials: "RV",
    avatarGradient: "from-pink-500 to-fuchsia-500",
    status: "Casual",
    online: true,
    lastActive: "Online now",
    matchedOn: "Matched yesterday",
    unreadCount: 0,
    messages: [
      {
        id: "r1",
        sender: "me",
        text: "That Marine Drive sunset photo on your profile is unreal.",
        time: "Yesterday",
      },
      {
        id: "r2",
        sender: "them",
        text: "Haha thank you! Taken right before the rain started pouring.",
        time: "Yesterday",
      },
      {
        id: "r3",
        sender: "me",
        text: "Best timing honestly. Do you shoot on your phone or a camera?",
        time: "Yesterday",
      },
      {
        id: "r4",
        sender: "them",
        text: "Just my phone! Good lighting does all the heavy lifting.",
        time: "9:40 AM",
      },
    ],
  },
  {
    id: "meera",
    name: "Meera Nair",
    age: 24,
    city: "Kochi",
    initials: "MN",
    avatarGradient: "from-rose-500 to-orange-400",
    status: "Friendship",
    online: false,
    lastActive: "Active 2h ago",
    matchedOn: "Matched 4 days ago",
    unreadCount: 1,
    messages: [
      {
        id: "me1",
        sender: "them",
        text: "Hi! Always happy to meet fellow indie playlist nerds.",
        time: "Mon",
      },
      {
        id: "me2",
        sender: "me",
        text: "Drop me your current favorite song on repeat!",
        time: "Mon",
      },
      {
        id: "me3",
        sender: "them",
        text: "Right now it's literally anything by Prateek Kuhad or The Local Train. Yours?",
        time: "8:05 AM",
      },
    ],
  },
  {
    id: "kabir",
    name: "Kabir Mehta",
    age: 26,
    city: "Delhi",
    initials: "KM",
    avatarGradient: "from-fuchsia-400 to-rose-500",
    status: "Situationship",
    online: false,
    lastActive: "Active 5h ago",
    matchedOn: "Matched 5 days ago",
    unreadCount: 0,
    messages: [
      {
        id: "k1",
        sender: "them",
        text: "Okay serious debate: momos in Hauz Khas or Amar Colony?",
        time: "Sun",
      },
      {
        id: "k2",
        sender: "me",
        text: "Amar Colony every single time, no contest.",
        time: "Sun",
      },
      {
        id: "k3",
        sender: "them",
        text: "Correct answer. We're definitely going to get along.",
        time: "Sun",
      },
    ],
  },
  {
    id: "diya",
    name: "Diya Kapoor",
    age: 28,
    city: "Pune",
    initials: "DK",
    avatarGradient: "from-pink-400 to-rose-600",
    status: "Living Together",
    online: true,
    lastActive: "Online now",
    matchedOn: "Matched 1 week ago",
    unreadCount: 0,
    messages: [
      {
        id: "d1",
        sender: "me",
        text: "Love that you're into cooking Thai food! What's your go-to dish?",
        time: "Fri",
      },
      {
        id: "d2",
        sender: "them",
        text: "Green curry from scratch. Still perfecting the spice balance though!",
        time: "Fri",
      },
    ],
  },
];

function formatCurrentTime() {
  return new Date().toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });
}

export function InboxClient() {
  const [matches, setMatches] = useState<MatchedUser[]>(INITIAL_MATCHES);
  const [selectedId, setSelectedId] = useState<string>(INITIAL_MATCHES[0].id);
  const [mobileChatOpen, setMobileChatOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [draftMessage, setDraftMessage] = useState("");
  const [showAccessInfo, setShowAccessInfo] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const selectedUser =
    matches.find((user) => user.id === selectedId) ?? matches[0];

  const filteredMatches = matches.filter((user) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      user.name.toLowerCase().includes(q) ||
      user.status.toLowerCase().includes(q) ||
      user.city.toLowerCase().includes(q)
    );
  });

  const totalUnread = matches.reduce((sum, u) => sum + u.unreadCount, 0);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [selectedId, selectedUser?.messages.length]);

  function handleSelectUser(userId: string) {
    setSelectedId(userId);
    setMobileChatOpen(true);
    setMatches((prev) =>
      prev.map((user) =>
        user.id === userId ? { ...user, unreadCount: 0 } : user
      )
    );
  }

  function handleSendMessage(e: FormEvent) {
    e.preventDefault();
    const trimmed = draftMessage.trim();
    if (!trimmed || !selectedUser) return;

    const newMessage: ChatMessage = {
      id: `${selectedUser.id}-${Date.now()}`,
      sender: "me",
      text: trimmed,
      time: formatCurrentTime(),
    };

    setMatches((prev) =>
      prev.map((user) =>
        user.id === selectedUser.id
          ? { ...user, messages: [...user.messages, newMessage] }
          : user
      )
    );
    setDraftMessage("");
  }

  return (
    <div className="flex min-h-screen flex-col bg-zinc-50 dark:bg-zinc-950">
      {/* Top Header */}
      <header className="sticky top-0 z-20 border-b border-zinc-200/80 bg-white/95 backdrop-blur dark:border-zinc-800/80 dark:bg-zinc-900/95">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-rose-500 to-pink-600 text-white shadow-sm shadow-rose-500/25">
              <Heart className="h-4.5 w-4.5 fill-current" aria-hidden="true" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-base font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
                Sparks
              </span>
              <span className="text-xs font-medium text-zinc-400 dark:text-zinc-500">
                Inbox
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-medium text-rose-600 sm:inline-flex dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Matched Users Only
            </span>
            <Link
              href="/login"
              className="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              Account
            </Link>
          </div>
        </div>
      </header>

      {/* Main Split Container */}
      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col px-0 py-0 sm:px-6 sm:py-6">
        <div className="flex flex-1 overflow-hidden border-zinc-200/80 bg-white sm:h-[calc(100vh-7rem)] sm:min-h-[560px] sm:rounded-3xl sm:border sm:shadow-sm dark:border-zinc-800/80 dark:bg-zinc-900">
          {/* Left Sidebar (30% on desktop) */}
          <aside
            className={`${
              mobileChatOpen ? "hidden md:flex" : "flex"
            } w-full flex-col border-r border-zinc-200/80 md:w-[30%] md:min-w-[290px] dark:border-zinc-800/80`}
          >
            {/* Sidebar Header */}
            <div className="border-b border-zinc-100 p-4 dark:border-zinc-800/70">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <h1 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
                    Matched Users
                  </h1>
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-100 px-1.5 text-[11px] font-semibold text-rose-600 dark:bg-rose-950/60 dark:text-rose-300">
                    {matches.length}
                  </span>
                </div>
                {totalUnread > 0 && (
                  <span className="text-[11px] font-medium text-rose-500 dark:text-rose-400">
                    {totalUnread} unread
                  </span>
                )}
              </div>

              {/* Search */}
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  placeholder="Search matches..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50 pl-9 pr-3 text-sm text-zinc-900 placeholder:text-zinc-400 transition-colors focus:border-rose-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/15 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500"
                />
              </div>

              {/* Access Rule Notice */}
              <div className="mt-3 rounded-xl border border-rose-100 bg-rose-50/70 p-2.5 dark:border-rose-900/40 dark:bg-rose-950/25">
                <div className="flex items-start gap-2">
                  <Lock
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-500 dark:text-rose-400"
                    aria-hidden="true"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-[11px] leading-relaxed text-zinc-600 dark:text-zinc-300">
                      Only <span className="font-semibold text-rose-600 dark:text-rose-400">Matched</span> users appear here and can be messaged.
                    </p>
                    <button
                      type="button"
                      onClick={() => setShowAccessInfo((v) => !v)}
                      className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-rose-600 hover:text-rose-500 cursor-pointer dark:text-rose-400"
                    >
                      <Info className="h-3 w-3" aria-hidden="true" />
                      <span>
                        {showAccessInfo ? "Hide rule details" : "3 pending likes hidden"}
                      </span>
                    </button>
                  </div>
                </div>
                {showAccessInfo && (
                  <p className="mt-2 border-t border-rose-200/60 pt-2 text-[11px] leading-relaxed text-zinc-500 dark:border-rose-900/50 dark:text-zinc-400">
                    Unmatched users and one-way likes stay locked out of your inbox until both sides spark a mutual match.
                  </p>
                )}
              </div>
            </div>

            {/* Matched Users List */}
            <div className="flex-1 overflow-y-auto divide-y divide-zinc-100 dark:divide-zinc-800/60">
              {filteredMatches.length === 0 ? (
                <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
                  <MessageCircleHeart
                    className="mb-2 h-8 w-8 text-zinc-300 dark:text-zinc-700"
                    aria-hidden="true"
                  />
                  <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                    No matches found
                  </p>
                  <p className="mt-1 text-xs text-zinc-400 dark:text-zinc-500">
                    Try another name or relationship status.
                  </p>
                </div>
              ) : (
                filteredMatches.map((user) => {
                  const lastMessage = user.messages[user.messages.length - 1];
                  const isActive = user.id === selectedUser?.id;

                  return (
                    <button
                      key={user.id}
                      type="button"
                      onClick={() => handleSelectUser(user.id)}
                      className={`flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors cursor-pointer ${
                        isActive
                          ? "bg-rose-50/80 dark:bg-rose-950/30"
                          : "hover:bg-zinc-50 dark:hover:bg-zinc-800/40"
                      }`}
                    >
                      {/* Avatar + Online dot */}
                      <div className="relative shrink-0">
                        <div
                          className={`flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br ${user.avatarGradient} text-sm font-semibold text-white shadow-xs`}
                        >
                          {user.initials}
                        </div>
                        <span
                          aria-label={user.online ? "Online" : "Offline"}
                          className={`absolute bottom-0 right-0 h-3.5 w-3.5 rounded-full border-2 border-white dark:border-zinc-900 ${
                            user.online ? "bg-emerald-500" : "bg-zinc-300 dark:bg-zinc-600"
                          }`}
                        />
                      </div>

                      {/* Details */}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                            {user.name}
                          </span>
                          <span className="shrink-0 text-[11px] text-zinc-400 dark:text-zinc-500">
                            {lastMessage?.time}
                          </span>
                        </div>

                        <div className="mt-1 flex items-center gap-1.5">
                          <span
                            className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium ${STATUS_BADGE_STYLES[user.status]}`}
                          >
                            {user.status}
                          </span>
                        </div>

                        <div className="mt-1.5 flex items-center justify-between gap-2">
                          <p
                            className={`truncate text-xs ${
                              user.unreadCount > 0
                                ? "font-medium text-zinc-800 dark:text-zinc-200"
                                : "text-zinc-500 dark:text-zinc-400"
                            }`}
                          >
                            {lastMessage?.sender === "me" && (
                              <span className="text-zinc-400 dark:text-zinc-500">
                                You:{" "}
                              </span>
                            )}
                            {lastMessage?.text}
                          </p>
                          {user.unreadCount > 0 && (
                            <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-rose-500 px-1.5 text-[10px] font-semibold text-white">
                              {user.unreadCount}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </aside>

          {/* Right Chat Window (70% on desktop) */}
          <section
            className={`${
              mobileChatOpen ? "flex" : "hidden md:flex"
            } min-w-0 flex-1 flex-col bg-white md:w-[70%] dark:bg-zinc-900`}
          >
            {selectedUser ? (
              <>
                {/* Chat Header */}
                <div className="flex items-center justify-between border-b border-zinc-200/80 px-4 py-3.5 sm:px-6 dark:border-zinc-800/80">
                  <div className="flex min-w-0 items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setMobileChatOpen(false)}
                      aria-label="Back to matched users"
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-zinc-600 transition-colors hover:bg-zinc-100 md:hidden cursor-pointer dark:text-zinc-300 dark:hover:bg-zinc-800"
                    >
                      <ArrowLeft className="h-5 w-5" aria-hidden="true" />
                    </button>

                    <div className="relative shrink-0">
                      <div
                        className={`flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-br ${selectedUser.avatarGradient} text-sm font-semibold text-white`}
                      >
                        {selectedUser.initials}
                      </div>
                      <span
                        className={`absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-white dark:border-zinc-900 ${
                          selectedUser.online
                            ? "bg-emerald-500"
                            : "bg-zinc-300 dark:bg-zinc-600"
                        }`}
                      />
                    </div>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="truncate text-sm font-semibold text-zinc-900 sm:text-base dark:text-zinc-50">
                          {selectedUser.name}, {selectedUser.age}
                        </h2>
                        <span
                          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium ${STATUS_BADGE_STYLES[selectedUser.status]}`}
                        >
                          {selectedUser.status}
                        </span>
                      </div>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        {selectedUser.online ? (
                          <span className="text-emerald-600 dark:text-emerald-400">
                            ● {selectedUser.lastActive}
                          </span>
                        ) : (
                          selectedUser.lastActive
                        )}{" "}
                        · {selectedUser.city}
                      </p>
                    </div>
                  </div>

                  <span className="hidden items-center gap-1 rounded-full bg-rose-50 px-2.5 py-1 text-[11px] font-medium text-rose-600 sm:inline-flex dark:bg-rose-950/50 dark:text-rose-300">
                    <Sparkles className="h-3 w-3" aria-hidden="true" />
                    Matched
                  </span>
                </div>

                {/* Scrollable Messages */}
                <div className="flex-1 overflow-y-auto bg-zinc-50/50 px-4 py-5 sm:px-6 dark:bg-zinc-950/40">
                  <div className="mb-5 flex justify-center">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3 py-1 text-[11px] font-medium text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
                      <Heart className="h-3 w-3 fill-rose-500 text-rose-500" aria-hidden="true" />
                      {selectedUser.matchedOn} · Only you two can see this chat
                    </span>
                  </div>

                  <div className="space-y-3">
                    {selectedUser.messages.map((message) => {
                      const isMe = message.sender === "me";
                      return (
                        <div
                          key={message.id}
                          className={`flex ${isMe ? "justify-end" : "justify-start"}`}
                        >
                          <div className="max-w-[82%] sm:max-w-[70%]">
                            <div
                              className={`rounded-2xl px-4 py-2.5 text-sm leading-relaxed shadow-xs ${
                                isMe
                                  ? "rounded-br-sm bg-rose-500 text-white"
                                  : "rounded-bl-sm bg-zinc-100 text-zinc-900 dark:bg-zinc-800 dark:text-zinc-100"
                              }`}
                            >
                              {message.text}
                            </div>
                            <div
                              className={`mt-1 flex items-center gap-1 text-[10px] text-zinc-400 dark:text-zinc-500 ${
                                isMe ? "justify-end" : "justify-start"
                              }`}
                            >
                              <span>{message.time}</span>
                              {isMe && (
                                message.time === "Yesterday" || message.time === "Sun" || message.time === "Fri" || message.time === "Mon" ? (
                                  <CheckCheck className="h-3 w-3 text-rose-400" aria-hidden="true" />
                                ) : (
                                  <Check className="h-3 w-3 text-zinc-400" aria-hidden="true" />
                                )
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                    <div ref={messagesEndRef} />
                  </div>
                </div>

                {/* Bottom Message Composer */}
                <form
                  onSubmit={handleSendMessage}
                  className="border-t border-zinc-200/80 bg-white px-4 py-3 sm:px-6 sm:py-4 dark:border-zinc-800/80 dark:bg-zinc-900"
                >
                  <div className="flex items-center gap-2.5">
                    <input
                      type="text"
                      placeholder={`Message ${selectedUser.name.split(" ")[0]}...`}
                      value={draftMessage}
                      onChange={(e) => setDraftMessage(e.target.value)}
                      className="h-11 flex-1 rounded-full border border-zinc-200 bg-zinc-50 px-4 text-sm text-zinc-900 placeholder:text-zinc-400 transition-colors focus:border-rose-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/20 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500"
                    />
                    <button
                      type="submit"
                      disabled={!draftMessage.trim()}
                      aria-label="Send message"
                      className="flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-full bg-rose-500 px-5 text-sm font-semibold text-white shadow-sm shadow-rose-500/20 transition-colors hover:bg-rose-600 active:bg-rose-700 focus:outline-none focus:ring-2 focus:ring-rose-500/40 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                    >
                      <Send className="h-4 w-4" aria-hidden="true" />
                      <span className="hidden sm:inline">Send</span>
                    </button>
                  </div>
                </form>
              </>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
                <MessageCircleHeart
                  className="mb-3 h-10 w-10 text-rose-300"
                  aria-hidden="true"
                />
                <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                  Select a matched user to start chatting
                </p>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
