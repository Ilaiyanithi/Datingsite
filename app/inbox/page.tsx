import type { Metadata } from "next";
import { InboxClient } from "@/components/InboxClient";

export const metadata: Metadata = {
  title: "Inbox | Sparks",
  description: "Chat with your mutual matches on Sparks.",
};

export default function InboxPage() {
  return <InboxClient />;
}
