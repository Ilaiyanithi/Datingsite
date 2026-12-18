import type { Metadata } from "next";
import { SignupFlow } from "@/components/SignupFlow";

export const metadata: Metadata = {
  title: "Sign Up | Spark",
  description: "Create your account and set up your dating profile.",
};

export default function SignupPage() {
  return (
    <main className="flex min-h-screen w-full items-center justify-center bg-zinc-50 px-4 py-10 dark:bg-zinc-950">
      <SignupFlow />
    </main>
  );
}
