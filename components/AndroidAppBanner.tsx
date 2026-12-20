"use client";

import { useEffect, useState } from "react";
import { Smartphone, Download } from "lucide-react";

/**
 * "Get the Laya Android App" showcase with a Download APK button.
 *
 * Hidden inside the installed Android APK / PWA (standalone display mode,
 * iOS standalone, or a Trusted Web Activity referrer) and only shown in a
 * regular browser tab. Visibility starts false and flips on only after the
 * client-side standalone check passes, so the banner never flashes inside
 * the installed app — including during SSR/prerender.
 */
export default function AndroidAppBanner({
  variant = "row",
  subtitle = "Install on your phone — fullscreen, faster, no browser needed.",
}: {
  variant?: "row" | "centered";
  subtitle?: string;
}) {
  const [showBanner, setShowBanner] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      window.matchMedia("(display-mode: fullscreen)").matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true ||
      document.referrer.startsWith("android-app://");
    if (!isStandalone) {
      setShowBanner(true);
    }
  }, []);

  if (!showBanner) return null;

  const centered = variant === "centered";

  return (
    <div
      className={
        centered
          ? "mt-6 flex flex-col items-center gap-3 rounded-2xl border border-pink-100 bg-white/70 p-4 text-center sm:flex-row sm:text-left"
          : "mb-6 flex flex-col gap-3 rounded-2xl border border-pink-100 bg-gradient-to-r from-rose-50 via-pink-50 to-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between"
      }
    >
      <div className={centered ? "" : "flex items-center gap-3"}>
        {centered ? (
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-500 text-white shadow-sm">
            <Smartphone size={20} />
          </div>
        ) : (
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-500 text-white shadow-sm">
            <Smartphone size={20} />
          </div>
        )}
        <div className={centered ? "flex-1" : ""}>
          <p className="text-sm font-bold text-gray-900">Get the ilaiyaah Android App</p>
          <p className="text-xs text-gray-500">{subtitle}</p>
        </div>
      </div>
      <a
        href="/Laya.apk"
        download="Laya.apk"
        className="inline-flex w-full items-center justify-center gap-2 rounded-full
          bg-rose-500 px-5 py-2.5 text-sm font-semibold text-white shadow-sm
          transition-colors hover:bg-rose-600 active:scale-[0.98] sm:w-auto"
      >
        <Download size={16} /> Download APK
      </a>
    </div>
  );
}
