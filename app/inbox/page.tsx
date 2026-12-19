import { Suspense } from "react";
import type { Metadata } from "next";
import { InboxClient } from "@/components/InboxClient";

export const metadata: Metadata = {
  title: "Inbox | Laya",
  description: "Chat with your mutual matches on Laya.",
};

export default function InboxPage() {
  return (
    <Suspense fallback={null}>
      <InboxClient />
    </Suspense>
  );
}
