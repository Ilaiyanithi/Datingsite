"use client";

import { useState, type FormEvent } from "react";
import { ArrowRight, CheckCircle2, Phone, ShieldCheck } from "lucide-react";

interface PhoneOtpFormProps {
  verifyLabel?: string;
  onVerified?: (phone: string) => void;
}

export function PhoneOtpForm({
  verifyLabel = "Verify & Login",
  onVerified,
}: PhoneOtpFormProps) {
  const [countryCode, setCountryCode] = useState("+91");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [verified, setVerified] = useState(false);
  const [error, setError] = useState("");

  const cleanPhone = phone.replace(/\D/g, "");

  function handleSendOtp(e: FormEvent) {
    e.preventDefault();
    if (cleanPhone.length < 10) {
      setError("Please enter a valid 10-digit phone number.");
      return;
    }
    setError("");
    setOtpSent(true);
    setVerified(false);
    setOtp("");
  }

  function handleVerifyOtp(e: FormEvent) {
    e.preventDefault();
    const cleanOtp = otp.replace(/\D/g, "");
    if (cleanOtp.length !== 6) {
      setError("Please enter the 6-digit OTP.");
      return;
    }
    setError("");
    setVerified(true);
    onVerified?.(`${countryCode} ${cleanPhone}`);
  }

  function handleChangePhone() {
    setOtpSent(false);
    setVerified(false);
    setOtp("");
    setError("");
  }

  return (
    <form
      onSubmit={otpSent ? handleVerifyOtp : handleSendOtp}
      className="space-y-4"
      noValidate
    >
      <div>
        <label
          htmlFor="phone-input"
          className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
        >
          Phone Number
        </label>
        <div className="flex items-stretch rounded-xl border border-zinc-200 bg-white transition-colors focus-within:border-rose-500 focus-within:ring-2 focus-within:ring-rose-500/20 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center border-r border-zinc-200 pl-3 pr-2 dark:border-zinc-800">
            <select
              aria-label="Country code"
              value={countryCode}
              onChange={(e) => setCountryCode(e.target.value)}
              disabled={otpSent}
              className="bg-transparent text-sm font-medium text-zinc-800 focus:outline-none disabled:opacity-70 dark:text-zinc-100"
            >
              <option value="+91">+91</option>
              <option value="+1">+1</option>
              <option value="+44">+44</option>
              <option value="+61">+61</option>
              <option value="+971">+971</option>
            </select>
          </div>
          <div className="relative flex flex-1 items-center">
            <Phone
              className="pointer-events-none absolute left-3 h-4 w-4 text-zinc-400"
              aria-hidden="true"
            />
            <input
              id="phone-input"
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              placeholder="98765 43210"
              value={phone}
              disabled={otpSent}
              maxLength={10}
              onChange={(e) => {
                setPhone(e.target.value.replace(/\D/g, ""));
                if (error) setError("");
              }}
              className="h-12 w-full bg-transparent pl-9 pr-3 text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none disabled:opacity-70 dark:text-zinc-100 dark:placeholder:text-zinc-500"
            />
          </div>
        </div>
        {otpSent && (
          <div className="mt-1.5 flex items-center justify-between text-xs">
            <span className="text-zinc-500 dark:text-zinc-400">
              Code sent to {countryCode} {cleanPhone}
            </span>
            <button
              type="button"
              onClick={handleChangePhone}
              className="font-medium text-rose-600 hover:text-rose-500 cursor-pointer dark:text-rose-400"
            >
              Change
            </button>
          </div>
        )}
      </div>

      {!otpSent ? (
        <button
          type="submit"
          className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-rose-500 px-4 text-sm font-semibold text-white shadow-sm shadow-rose-500/20 transition-colors hover:bg-rose-600 active:bg-rose-700 focus:outline-none focus:ring-2 focus:ring-rose-500/40 cursor-pointer"
        >
          <span>Send OTP</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      ) : (
        <div className="space-y-4">
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="otp-input"
                className="text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                6-Digit OTP
              </label>
              <button
                type="button"
                onClick={() => {
                  setOtp("");
                  setError("");
                }}
                className="text-xs font-medium text-zinc-500 hover:text-zinc-800 cursor-pointer dark:text-zinc-400 dark:hover:text-zinc-200"
              >
                Resend OTP
              </button>
            </div>
            <div className="relative flex items-center">
              <ShieldCheck
                className="pointer-events-none absolute left-3.5 h-4 w-4 text-zinc-400"
                aria-hidden="true"
              />
              <input
                id="otp-input"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="• • • • • •"
                value={otp}
                maxLength={6}
                onChange={(e) => {
                  setOtp(e.target.value.replace(/\D/g, "").slice(0, 6));
                  if (error) setError("");
                }}
                className="h-12 w-full rounded-xl border border-zinc-200 bg-white pl-10 pr-4 text-center text-base font-semibold tracking-[0.45em] text-zinc-900 placeholder:tracking-[0.25em] placeholder:text-zinc-300 transition-colors focus:border-rose-500 focus:outline-none focus:ring-2 focus:ring-rose-500/20 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-600"
              />
            </div>
          </div>

          <button
            type="submit"
            className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-rose-500 px-4 text-sm font-semibold text-white shadow-sm shadow-rose-500/20 transition-colors hover:bg-rose-600 active:bg-rose-700 focus:outline-none focus:ring-2 focus:ring-rose-500/40 cursor-pointer"
          >
            <span>{verifyLabel}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {error && (
        <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
          {error}
        </p>
      )}

      {verified && !onVerified && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>OTP verified successfully (UI preview).</span>
        </div>
      )}
    </form>
  );
}
