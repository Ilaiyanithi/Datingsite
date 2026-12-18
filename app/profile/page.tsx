"use client";

import { useState, useRef, useEffect } from "react";
import { Camera, CheckCircle, MapPin, User, FileText, Heart } from "lucide-react";
import SparksNav from "../components/SparksNav";

type RelationshipStatus =
  | "Friendship"
  | "Situationship"
  | "Benching"
  | "Living Together"
  | "Casual"
  | "Serious";

const STATUS_OPTIONS: RelationshipStatus[] = [
  "Friendship",
  "Situationship",
  "Benching",
  "Living Together",
  "Casual",
  "Serious",
];

const STATUS_COLORS: Record<RelationshipStatus, string> = {
  Friendship:        "bg-blue-100 text-blue-700 border-blue-200",
  Situationship:     "bg-purple-100 text-purple-700 border-purple-200",
  Benching:          "bg-yellow-100 text-yellow-700 border-yellow-200",
  "Living Together": "bg-green-100 text-green-700 border-green-200",
  Casual:            "bg-orange-100 text-orange-700 border-orange-200",
  Serious:           "bg-rose-100 text-rose-700 border-rose-200",
};

// ─── Toast ────────────────────────────────────────────────────────────────────

function Toast({ visible }: { visible: boolean }) {
  return (
    <div
      className={`fixed top-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2.5 bg-white border border-green-200 shadow-lg rounded-full px-5 py-3 transition-all duration-300 ${
        visible ? "opacity-100 translate-y-0" : "opacity-0 -translate-y-3 pointer-events-none"
      }`}
    >
      <CheckCircle size={18} className="text-green-500 flex-shrink-0" />
      <span className="text-sm font-semibold text-gray-800">Profile saved successfully!</span>
    </div>
  );
}

// ─── Field wrapper ────────────────────────────────────────────────────────────

function Field({ label, icon, children }: { label: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div>
      <label className="flex items-center gap-1.5 text-sm font-semibold text-gray-700 mb-1.5">
        <span className="text-rose-400">{icon}</span>
        {label}
      </label>
      {children}
    </div>
  );
}

const inputClass =
  "w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm text-gray-800 bg-white focus:outline-none focus:ring-2 focus:ring-rose-300 focus:border-transparent transition placeholder:text-gray-400";

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function ProfilePage() {
  const [name,       setName]       = useState("Anika Reddy");
  const [age,        setAge]        = useState("25");
  const [city,       setCity]       = useState("Bengaluru");
  const [bio,        setBio]        = useState("Chasing sunsets and good conversations ☀️");
  const [status,     setStatus]     = useState<RelationshipStatus>("Casual");
  const [photoSrc,   setPhotoSrc]   = useState("https://i.pravatar.cc/400?img=33");
  const [toastOpen,  setToastOpen]  = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Clean up timer on unmount
  useEffect(() => () => { if (toastTimer.current) clearTimeout(toastTimer.current); }, []);

  function handlePhotoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => setPhotoSrc(ev.target?.result as string);
    reader.readAsDataURL(file);
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setToastOpen(true);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastOpen(false), 3000);
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <SparksNav notifCount={3} />
      <Toast visible={toastOpen} />

      <main className="flex-1 max-w-3xl mx-auto w-full px-4 sm:px-6 py-8 pb-24 md:pb-10">

        {/* Page heading */}
        <div className="mb-6">
          <h1 className="text-2xl font-extrabold text-gray-900">Your Profile</h1>
          <p className="text-sm text-gray-500 mt-1">Keep your info fresh — better profile, better matches.</p>
        </div>

        <form onSubmit={handleSave} className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">

          {/* ── Banner + Avatar ── */}
          <div className="relative">
            {/* Banner gradient */}
            <div className="h-32 bg-gradient-to-br from-rose-400 via-pink-400 to-orange-300" />

            {/* Avatar */}
            <div className="absolute left-6 -bottom-12 group">
              <div className="relative w-24 h-24 rounded-full ring-4 ring-white overflow-hidden shadow-md">
                <img src={photoSrc} alt="Profile" className="w-full h-full object-cover" />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                  aria-label="Change photo"
                >
                  <Camera size={20} className="text-white" />
                </button>
              </div>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handlePhotoChange}
              />
            </div>

            {/* Status badge top-right of banner */}
            <span className={`absolute top-3 right-4 text-xs font-semibold px-3 py-1 rounded-full border ${STATUS_COLORS[status]}`}>
              {status}
            </span>
          </div>

          {/* Upload hint */}
          <div className="mt-14 px-6 pb-0">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 text-xs text-rose-500 font-medium hover:underline"
            >
              <Camera size={13} /> Change profile photo
            </button>
          </div>

          {/* ── Form fields ── */}
          <div className="px-6 py-5 grid grid-cols-1 sm:grid-cols-2 gap-5">

            <Field label="Full Name" icon={<User size={14} />}>
              <input
                className={inputClass}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                required
              />
            </Field>

            <Field label="Age" icon={<span className="text-xs font-bold">🎂</span>}>
              <input
                className={inputClass}
                type="number"
                min={18}
                max={99}
                value={age}
                onChange={(e) => setAge(e.target.value)}
                placeholder="e.g. 25"
                required
              />
            </Field>

            <Field label="City" icon={<MapPin size={14} />}>
              <input
                className={inputClass}
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="e.g. Chennai"
                required
              />
            </Field>

            <Field label="Relationship Status" icon={<Heart size={14} />}>
              <select
                className={inputClass}
                value={status}
                onChange={(e) => setStatus(e.target.value as RelationshipStatus)}
              >
                {STATUS_OPTIONS.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </Field>

            {/* Bio — full width */}
            <div className="sm:col-span-2">
              <Field label="Bio" icon={<FileText size={14} />}>
                <textarea
                  className={`${inputClass} resize-none h-28`}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Say something interesting about yourself…"
                  maxLength={160}
                />
                <p className="text-right text-xs text-gray-400 mt-1">{bio.length}/160</p>
              </Field>
            </div>
          </div>

          {/* ── Save button ── */}
          <div className="px-6 py-4 border-t border-gray-100 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => {
                setName("Anika Reddy");
                setAge("25");
                setCity("Bengaluru");
                setBio("Chasing sunsets and good conversations ☀️");
                setStatus("Casual");
                setPhotoSrc("https://i.pravatar.cc/400?img=33");
              }}
              className="px-5 py-2 rounded-full text-sm font-medium text-gray-500 hover:bg-gray-100 transition-colors"
            >
              Reset
            </button>
            <button
              type="submit"
              className="px-6 py-2 rounded-full bg-rose-500 text-white text-sm font-semibold hover:bg-rose-600 active:scale-95 transition-all shadow-sm"
            >
              Save Changes
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
