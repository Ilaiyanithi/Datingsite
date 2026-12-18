"use client";

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  ChevronDown,
  MapPin,
  User,
  X,
} from "lucide-react";
import { AuthBrandHeader } from "@/components/AuthBrandHeader";
import { GoogleButton } from "@/components/GoogleButton";
import { PhoneOtpForm } from "@/components/PhoneOtpForm";

const RELATIONSHIP_STATUS_OPTIONS = [
  "Friendship",
  "Situationship",
  "Benching",
  "Living Together",
  "Casual",
  "Serious",
] as const;

type RelationshipStatus = (typeof RELATIONSHIP_STATUS_OPTIONS)[number];

const BIO_MAX_LENGTH = 160;

export function SignupFlow() {
  const [step, setStep] = useState<1 | 2>(1);
  const [authMethod, setAuthMethod] = useState<string>("");

  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [age, setAge] = useState("");
  const [city, setCity] = useState("");
  const [bio, setBio] = useState("");
  const [relationshipStatus, setRelationshipStatus] = useState<RelationshipStatus | "">("");
  const [error, setError] = useState("");
  const [completed, setCompleted] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (photoPreview) {
        URL.revokeObjectURL(photoPreview);
      }
    };
  }, [photoPreview]);

  function handleGoogleContinue() {
    setAuthMethod("Google");
    setError("");
    setStep(2);
  }

  function handlePhoneVerified(phone: string) {
    setAuthMethod(phone);
    setError("");
    setStep(2);
  }

  function handlePhotoChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Please select a valid image file.");
      return;
    }
    setError("");
    if (photoPreview) {
      URL.revokeObjectURL(photoPreview);
    }
    setPhotoPreview(URL.createObjectURL(file));
  }

  function handleRemovePhoto() {
    if (photoPreview) {
      URL.revokeObjectURL(photoPreview);
    }
    setPhotoPreview(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  function handleProfileSubmit(e: FormEvent) {
    e.preventDefault();
    const numericAge = Number(age);

    if (!name.trim()) {
      setError("Please enter your name.");
      return;
    }
    if (!age || Number.isNaN(numericAge) || numericAge < 18 || numericAge > 99) {
      setError("Please enter a valid age between 18 and 99.");
      return;
    }
    if (!city.trim()) {
      setError("Please enter your city.");
      return;
    }
    if (!relationshipStatus) {
      setError("Please select your relationship status.");
      return;
    }

    setError("");
    setCompleted(true);
  }

  return (
    <div className="w-full max-w-[480px] rounded-3xl border border-zinc-200/80 bg-white p-6 shadow-sm sm:p-8 dark:border-zinc-800/80 dark:bg-zinc-900">
      {/* Step indicator */}
      <div className="mb-6">
        <div className="mb-2 flex items-center justify-between text-xs font-medium text-zinc-500 dark:text-zinc-400">
          <span>Step {step} of 2</span>
          <span>{step === 1 ? "Verify Account" : "Profile Details"}</span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
          <div
            className="h-full rounded-full bg-gradient-to-r from-rose-500 to-pink-500 transition-all duration-300"
            style={{ width: step === 1 ? "50%" : "100%" }}
          />
        </div>
      </div>

      {step === 1 ? (
        <>
          <AuthBrandHeader
            title="Create your account"
            subtitle="Start with Google or verify your phone number to set up your profile."
          />

          <div className="space-y-5">
            <GoogleButton
              label="Continue with Google"
              onClick={handleGoogleContinue}
            />

            <div className="relative flex items-center" role="separator" aria-label="or">
              <div className="flex-grow border-t border-zinc-200 dark:border-zinc-800" />
              <span className="mx-3 shrink-0 text-xs font-medium uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                or
              </span>
              <div className="flex-grow border-t border-zinc-200 dark:border-zinc-800" />
            </div>

            <PhoneOtpForm
              verifyLabel="Verify & Continue"
              onVerified={handlePhoneVerified}
            />
          </div>
        </>
      ) : (
        <>
          <div className="mb-5 flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                setStep(1);
                setCompleted(false);
                setError("");
              }}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 transition-colors hover:text-zinc-800 cursor-pointer dark:text-zinc-400 dark:hover:text-zinc-200"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Back</span>
            </button>
            {authMethod && (
              <span className="rounded-full bg-zinc-100 px-2.5 py-1 text-[11px] font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                Verified: {authMethod}
              </span>
            )}
          </div>

          <div className="mb-6">
            <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              Set up your profile
            </h1>
            <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
              Add a photo and a few details so people can get to know you.
            </p>
          </div>

          {completed ? (
            <div className="space-y-5 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 text-center dark:border-emerald-900/60 dark:bg-emerald-950/30">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-900/50 dark:text-emerald-400">
                <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
                  Profile ready, {name.trim()}!
                </h2>
                <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                  {age} · {city.trim()} · {relationshipStatus}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCompleted(false)}
                className="inline-flex h-10 items-center justify-center rounded-xl border border-zinc-200 bg-white px-4 text-xs font-semibold text-zinc-700 transition-colors hover:bg-zinc-50 cursor-pointer dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                Edit details
              </button>
            </div>
          ) : (
            <form onSubmit={handleProfileSubmit} className="space-y-4" noValidate>
              {/* Profile photo upload */}
              <div className="flex flex-col items-center pb-1">
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    aria-label={photoPreview ? "Change profile photo" : "Upload profile photo"}
                    className="group relative flex h-28 w-28 items-center justify-center overflow-hidden rounded-full border-2 border-dashed border-zinc-300 bg-zinc-50 transition-colors hover:border-rose-400 hover:bg-rose-50/40 focus:outline-none focus:ring-2 focus:ring-rose-500/30 cursor-pointer dark:border-zinc-700 dark:bg-zinc-800/60 dark:hover:border-rose-500"
                  >
                    {photoPreview ? (
                      <>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={photoPreview}
                          alt="Profile preview"
                          className="h-full w-full object-cover"
                        />
                        <span className="absolute inset-0 flex items-center justify-center bg-black/40 text-white opacity-0 transition-opacity group-hover:opacity-100">
                          <Camera className="h-5 w-5" aria-hidden="true" />
                        </span>
                      </>
                    ) : (
                      <div className="flex flex-col items-center gap-1 text-zinc-400 group-hover:text-rose-500 dark:text-zinc-500">
                        <Camera className="h-6 w-6" aria-hidden="true" />
                        <span className="text-[11px] font-medium">Add photo</span>
                      </div>
                    )}
                  </button>

                  {photoPreview && (
                    <button
                      type="button"
                      onClick={handleRemovePhoto}
                      aria-label="Remove profile photo"
                      className="absolute -right-1 -top-1 flex h-7 w-7 items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-600 shadow-sm transition-colors hover:bg-zinc-100 hover:text-zinc-900 cursor-pointer dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoChange}
                  className="hidden"
                />
                <p className="mt-2 text-xs text-zinc-400 dark:text-zinc-500">
                  Upload a clear photo (JPG, PNG, or WebP)
                </p>
              </div>

              {/* Name */}
              <div>
                <label
                  htmlFor="profile-name"
                  className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                >
                  Name
                </label>
                <div className="relative flex items-center">
                  <User
                    className="pointer-events-none absolute left-3.5 h-4 w-4 text-zinc-400"
                    aria-hidden="true"
                  />
                  <input
                    id="profile-name"
                    type="text"
                    autoComplete="name"
                    placeholder="Your full name"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (error) setError("");
                    }}
                    className="h-11 w-full rounded-xl border border-zinc-200 bg-white pl-10 pr-3.5 text-sm text-zinc-900 placeholder:text-zinc-400 transition-colors focus:border-rose-500 focus:outline-none focus:ring-2 focus:ring-rose-500/20 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500"
                  />
                </div>
              </div>

              {/* Age & City */}
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-1">
                  <label
                    htmlFor="profile-age"
                    className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                  >
                    Age
                  </label>
                  <input
                    id="profile-age"
                    type="number"
                    inputMode="numeric"
                    min={18}
                    max={99}
                    placeholder="24"
                    value={age}
                    onChange={(e) => {
                      setAge(e.target.value);
                      if (error) setError("");
                    }}
                    className="h-11 w-full rounded-xl border border-zinc-200 bg-white px-3.5 text-sm text-zinc-900 placeholder:text-zinc-400 transition-colors focus:border-rose-500 focus:outline-none focus:ring-2 focus:ring-rose-500/20 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500"
                  />
                </div>

                <div className="col-span-2">
                  <label
                    htmlFor="profile-city"
                    className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                  >
                    City
                  </label>
                  <div className="relative flex items-center">
                    <MapPin
                      className="pointer-events-none absolute left-3 h-4 w-4 text-zinc-400"
                      aria-hidden="true"
                    />
                    <input
                      id="profile-city"
                      type="text"
                      autoComplete="address-level2"
                      placeholder="Mumbai, Bengaluru..."
                      value={city}
                      onChange={(e) => {
                        setCity(e.target.value);
                        if (error) setError("");
                      }}
                      className="h-11 w-full rounded-xl border border-zinc-200 bg-white pl-9 pr-3.5 text-sm text-zinc-900 placeholder:text-zinc-400 transition-colors focus:border-rose-500 focus:outline-none focus:ring-2 focus:ring-rose-500/20 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500"
                    />
                  </div>
                </div>
              </div>

              {/* Relationship Status */}
              <div>
                <label
                  htmlFor="profile-relationship-status"
                  className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                >
                  Relationship Status
                </label>
                <div className="relative">
                  <select
                    id="profile-relationship-status"
                    value={relationshipStatus}
                    onChange={(e) => {
                      setRelationshipStatus(e.target.value as RelationshipStatus | "");
                      if (error) setError("");
                    }}
                    className="h-11 w-full appearance-none rounded-xl border border-zinc-200 bg-white pl-3.5 pr-10 text-sm text-zinc-900 transition-colors focus:border-rose-500 focus:outline-none focus:ring-2 focus:ring-rose-500/20 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
                  >
                    <option value="">Select what you&apos;re looking for</option>
                    {RELATIONSHIP_STATUS_OPTIONS.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400"
                    aria-hidden="true"
                  />
                </div>
              </div>

              {/* Short Bio */}
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="profile-bio"
                    className="text-xs font-medium text-zinc-700 dark:text-zinc-300"
                  >
                    Short Bio
                  </label>
                  <span className="text-[11px] text-zinc-400 dark:text-zinc-500">
                    {bio.length}/{BIO_MAX_LENGTH}
                  </span>
                </div>
                <textarea
                  id="profile-bio"
                  rows={3}
                  maxLength={BIO_MAX_LENGTH}
                  placeholder="Coffee enthusiast, weekend hiker, and always down for good conversation..."
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="w-full resize-none rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 transition-colors focus:border-rose-500 focus:outline-none focus:ring-2 focus:ring-rose-500/20 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder:text-zinc-500"
                />
              </div>

              {error && (
                <p
                  role="alert"
                  className="text-xs font-medium text-rose-600 dark:text-rose-400"
                >
                  {error}
                </p>
              )}

              <button
                type="submit"
                className="mt-2 flex h-12 w-full items-center justify-center rounded-xl bg-rose-500 px-4 text-sm font-semibold text-white shadow-sm shadow-rose-500/20 transition-colors hover:bg-rose-600 active:bg-rose-700 focus:outline-none focus:ring-2 focus:ring-rose-500/40 cursor-pointer"
              >
                Complete Profile
              </button>
            </form>
          )}
        </>
      )}

      <p className="mt-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
        Already have an account?{" "}
        <Link
          href="/login"
          className="font-semibold text-rose-600 transition-colors hover:text-rose-500 dark:text-rose-400 dark:hover:text-rose-300"
        >
          Log in
        </Link>
      </p>
    </div>
  );
}
