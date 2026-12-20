"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  Camera, CheckCircle, AlertCircle, MapPin, User, FileText, Heart, Loader2, LogOut,
} from "lucide-react";
import SparksNav from "../components/SparksNav";
import { useUserContext } from "../components/UserContext";
import { supabase, getCurrentUser } from "@/lib/supabase";
import FyvorexBadge from "@/components/FyvorexBadge";

// ─── Types ────────────────────────────────────────────────────────────────────

type RelationshipStatus =
  | "Friendship" | "Situationship" | "Benching"
  | "Living Together" | "Casual" | "Serious";

const STATUS_OPTIONS: RelationshipStatus[] = [
  "Friendship", "Situationship", "Benching",
  "Living Together", "Casual", "Serious",
];

const STATUS_COLORS: Record<RelationshipStatus, string> = {
  Friendship: "bg-blue-100 text-blue-700 border-blue-200",
  Situationship: "bg-purple-100 text-purple-700 border-purple-200",
  Benching: "bg-yellow-100 text-yellow-700 border-yellow-200",
  "Living Together": "bg-green-100 text-green-700 border-green-200",
  Casual: "bg-orange-100 text-orange-700 border-orange-200",
  Serious: "bg-rose-100 text-rose-700 border-rose-200",
};

// ─── Canvas resize → base64 ───────────────────────────────────────────────────

function resizeToBase64(file: File, maxPx = 250, quality = 0.7): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const scale = Math.min(1, maxPx / Math.max(img.width, img.height));
      const w = Math.round(img.width * scale);
      const h = Math.round(img.height * scale);
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      canvas.getContext("2d")!.drawImage(img, 0, 0, w, h);
      resolve(canvas.toDataURL("image/jpeg", quality));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Image load failed")); };
    img.src = url;
  });
}

// ─── Toast ────────────────────────────────────────────────────────────────────

type ToastState = { type: "success" | "error"; msg: string } | null;

function Toast({ toast }: { toast: ToastState }) {
  if (!toast) return null;
  const isOk = toast.type === "success";
  return (
    <div className={`fixed top-5 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2.5
      bg-white shadow-lg rounded-full px-5 py-3 border transition-all duration-300
      ${isOk ? "border-green-200" : "border-rose-200"}`}
    >
      {isOk
        ? <CheckCircle size={17} className="text-green-500 flex-shrink-0" />
        : <AlertCircle size={17} className="text-rose-500 flex-shrink-0" />}
      <span className="text-sm font-semibold text-gray-800 max-w-xs">{toast.msg}</span>
    </div>
  );
}

// ─── Field wrapper ────────────────────────────────────────────────────────────

function Field({ label, icon, children }: {
  label: string; icon: React.ReactNode; children: React.ReactNode;
}) {
  return (
    <div>
      <label className="flex items-center gap-1.5 text-sm font-semibold text-gray-700 mb-1.5">
        <span className="text-rose-400">{icon}</span>{label}
      </label>
      {children}
    </div>
  );
}

const inputClass =
  "w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm text-gray-800 bg-white " +
  "focus:outline-none focus:ring-2 focus:ring-rose-300 focus:border-transparent transition placeholder:text-gray-400";

// ─── Initials avatar fallback ─────────────────────────────────────────────────

function InitialsAvatar({ name, className = "" }: { name: string; className?: string }) {
  const initials = name.trim().split(/\s+/).filter(Boolean)
    .map((w) => w[0].toUpperCase()).slice(0, 2).join("") || "?";
  return (
    <div className={`flex items-center justify-center rounded-full bg-gradient-to-br
      from-rose-400 to-pink-500 text-white font-bold select-none ${className}`}>
      {initials}
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function ProfilePage() {
  const router = useRouter();
  const { refreshProfile } = useUserContext();

  // Form state — all empty until loaded from Supabase
  const [userId, setUserId] = useState("");
  const [name, setName] = useState("");
  const [age, setAge] = useState("");
  const [city, setCity] = useState("");
  const [bio, setBio] = useState("");
  const [status, setStatus] = useState<RelationshipStatus | "">("");
  const [photoSrc, setPhotoSrc] = useState<string | null>(null); // null = no photo

  // UI state
  const [pageLoading, setPageLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<ToastState>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  function showToast(type: "success" | "error", msg: string) {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ type, msg });
    toastTimer.current = setTimeout(() => setToast(null), 3500);
  }

  // ── Load profile on mount ────────────────────────────────────────────────

  const loadProfile = useCallback(async () => {
    setPageLoading(true);

    const user = await getCurrentUser();
    if (!user) { router.replace("/login"); setPageLoading(false); return; }

    setUserId(user.id);

    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("name, age, city, bio, relationship_status, avatar_url")
        .eq("id", user.id)
        .single();

      if (error && error.code !== "PGRST116") {
        // PGRST116 = no rows, that's fine — means first-time setup
        showToast("error", `Could not load profile: ${error.message}`);
      }

      if (data) {
        setName(data.name ?? "");
        setAge(data.age != null ? String(data.age) : "");
        setCity(data.city ?? "");
        setBio(data.bio ?? "");
        setStatus((data.relationship_status as RelationshipStatus) ?? "");
        setPhotoSrc(data.avatar_url ?? null);
      } else {
        // No profile row yet — seed name from email prefix so the form isn't blank
        const emailPrefix = user.email?.split("@")[0] ?? "";
        setName(emailPrefix);
      }
    } catch {
      showToast("error", "Could not load profile — check your Supabase configuration.");
    }

    setPageLoading(false);
  }, [router]);

  useEffect(() => {
    loadProfile();
    return () => { if (toastTimer.current) clearTimeout(toastTimer.current); };
  }, [loadProfile]);

  // ── Photo pick → canvas resize → base64 ─────────────────────────────────

  async function handlePhotoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const b64 = await resizeToBase64(file, 250, 0.7);
      setPhotoSrc(b64);
    } catch {
      showToast("error", "Could not process the image. Try a different file.");
    }
    // Reset input so the same file can be re-selected
    e.target.value = "";
  }

  // ── Save ─────────────────────────────────────────────────────────────────

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!userId) return;

    if (!name.trim()) return showToast("error", "Name is required.");
    const ageNum = Number(age);
    if (!age || ageNum < 18 || ageNum > 99)
      return showToast("error", "Enter a valid age (18–99).");
    if (!city.trim()) return showToast("error", "City is required.");
    if (!status) return showToast("error", "Please select a relationship status.");

    setSaving(true);

    const { error } = await supabase.from("profiles").upsert({
      id: userId,
      name: name.trim(),
      age: ageNum,
      city: city.trim(),
      bio: bio.trim(),
      relationship_status: status,
      avatar_url: photoSrc ?? null,
    }, { onConflict: "id" });

    setSaving(false);

    if (error) {
      showToast("error", error.message);
    } else {
      showToast("success", "Profile saved!");
      // Push updated name + avatar to the Navbar instantly
      await refreshProfile();
    }
  }

  // ── Logout ───────────────────────────────────────────────────────────────

  async function handleLogout() {
    await supabase.auth.signOut();
    router.replace("/login");
  }

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <SparksNav notifCount={0} />
      <Toast toast={toast} />

      <main className="flex-1 max-w-3xl mx-auto w-full px-4 sm:px-6 py-8 pb-24 md:pb-10">
        <div className="mb-6">
          <h1 className="text-2xl font-extrabold text-gray-900">Your Profile</h1>
          <p className="text-sm text-gray-500 mt-1">Keep your info fresh — better profile, better matches.</p>
        </div>

        {pageLoading ? (
          <div className="flex items-center justify-center py-24">
            <Loader2 size={32} className="animate-spin text-rose-400" />
          </div>
        ) : (
          <form onSubmit={handleSave} className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">

            {/* ── Banner + Avatar ── */}
            <div className="relative">
              <div className="h-32 bg-gradient-to-br from-rose-400 via-pink-400 to-orange-300" />

              {/* Avatar */}
              <div className="absolute left-6 -bottom-12 group">
                <div className="relative w-24 h-24 rounded-full ring-4 ring-white overflow-hidden shadow-md bg-gray-100">
                  {photoSrc ? (
                    <img src={photoSrc} alt="Profile" className="w-full h-full object-cover" />
                  ) : (
                    <InitialsAvatar name={name || "?"} className="w-full h-full text-2xl" />
                  )}
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity rounded-full"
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

              {/* Live status badge */}
              {status && (
                <span className={`absolute top-3 right-4 text-xs font-semibold px-3 py-1 rounded-full border ${STATUS_COLORS[status as RelationshipStatus]}`}>
                  {status}
                </span>
              )}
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
              <span className="ml-2 text-xs text-gray-400">(resized locally, saved to your profile)</span>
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
                  className={`${inputClass} ${!status ? "text-gray-400" : ""}`}
                  value={status}
                  onChange={(e) => setStatus(e.target.value as RelationshipStatus)}
                >
                  <option value="" disabled>Select…</option>
                  {STATUS_OPTIONS.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </Field>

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
            <div className="px-6 py-4 border-t border-gray-100 flex items-center justify-end">
              <button
                type="submit"
                disabled={saving}
                className="flex items-center gap-2 px-6 py-2 rounded-full bg-rose-500 text-white text-sm font-semibold hover:bg-rose-600 active:scale-95 disabled:opacity-70 disabled:cursor-not-allowed transition-all shadow-sm"
              >
                {saving && <Loader2 size={15} className="animate-spin" />}
                {saving ? "Saving…" : "Save Changes"}
              </button>
            </div>
          </form>
        )}
      </main>

      {/* Logout — the profile screen owns sign-out on mobile since the header
          no longer carries a Logout button. Sits above the developer credit. */}
      <div className="mx-auto w-full max-w-3xl px-4 pb-2 sm:px-6 md:pb-0">
        <button
          onClick={handleLogout}
          className="flex w-full items-center justify-center gap-2 rounded-full border border-red-200
            bg-white py-3 text-sm font-semibold text-red-600 shadow-sm transition-colors
            hover:bg-red-50 active:scale-[0.98] cursor-pointer"
        >
          <LogOut size={16} /> Logout
        </button>
      </div>

      {/* Developer credit — bottom of the profile container, clear of the fixed mobile nav */}
      <footer className="shrink-0 bg-gray-50 pb-24 pt-6 text-center md:pb-6">
        <FyvorexBadge />
      </footer>
    </div>
  );
}
