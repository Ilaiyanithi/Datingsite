import { supabase } from "@/lib/supabase";

// ─── Schema (exact column names) ─────────────────────────────────────────────
// profiles   : id, name, age, city, bio, avatar_url, relationship_status
// matches    : id, sender_id, receiver_id, status
// notifications: id, user_id, text, is_read
// messages   : id, match_id, sender_id, content

export interface MatchResult {
  case: "sent" | "mutual";
  matchId: string;
  error?: string;
}

/** Throws a formatted string so callers can surface it in the UI. */
function dbErr(op: string, e: { message: string } | null): never {
  throw new Error(`[${op}] ${e?.message ?? "unknown error"}`);
}

// ─── Ensure caller has a profiles row (FK guard) ──────────────────────────────

export async function ensureProfile(userId: string): Promise<void> {
  const { data, error } = await supabase
    .from("profiles")
    .select("id")
    .eq("id", userId)
    .maybeSingle();
  if (error) dbErr("profiles.select", error);
  if (!data) throw new Error("Your profile is incomplete. Please save your profile before matching.");
}

// ─── Case 1 / Case 2 match flow ───────────────────────────────────────────────

export async function runMatchFlow(
  senderId: string,
  senderName: string,
  receiverId: string,
  receiverName: string,
): Promise<MatchResult> {

  // Guard: sender must have a profiles row
  await ensureProfile(senderId);

  // Check if receiver already sent a pending request to us
  const { data: existing, error: chkErr } = await supabase
    .from("matches")
    .select("id, status")
    .eq("sender_id", receiverId)
    .eq("receiver_id", senderId)
    .maybeSingle();
  if (chkErr) dbErr("matches.select (reverse check)", chkErr);

  if (existing) {
    // ── CASE 2: mutual match ──────────────────────────────────────────────
    const { error: upErr } = await supabase
      .from("matches")
      .update({ status: "matched" })
      .eq("id", existing.id);
    if (upErr) dbErr("matches.update (set matched)", upErr);

    // Upsert our own direction too
    const { error: upsErr } = await supabase
      .from("matches")
      .upsert(
        { sender_id: senderId, receiver_id: receiverId, status: "matched" },
        { onConflict: "sender_id,receiver_id" }
      );
    if (upsErr) dbErr("matches.upsert (our direction)", upsErr);

    // Notifications — exact schema: user_id, text, is_read
    const { error: nErr } = await supabase.from("notifications").insert([
      {
        user_id: senderId,
        text: `It's a match! You and ${receiverName} can now message each other.`,
        is_read: false,
      },
      {
        user_id: receiverId,
        text: `It's a match! You and ${senderName} can now message each other.`,
        is_read: false,
      },
    ]);
    if (nErr) dbErr("notifications.insert (mutual)", nErr);

    return { case: "mutual", matchId: existing.id };

  } else {
    // ── CASE 1: first request ─────────────────────────────────────────────
    const { data: inserted, error: insErr } = await supabase
      .from("matches")
      .upsert(
        { sender_id: senderId, receiver_id: receiverId, status: "pending" },
        { onConflict: "sender_id,receiver_id" }
      )
      .select("id")
      .single();
    if (insErr || !inserted) dbErr("matches.upsert (pending)", insErr);

    // Notify receiver
    const { error: nErr } = await supabase.from("notifications").insert({
      user_id: receiverId,
      text: `${senderName} sent you a match request!`,
      is_read: false,
    });
    if (nErr) dbErr("notifications.insert (request)", nErr);

    return { case: "sent", matchId: inserted!.id };
  }
}

// ─── Accept a pending request ─────────────────────────────────────────────────

export async function acceptMatchRequest(
  matchId: string,
  acceptorId: string,
  acceptorName: string,
  requesterId: string,
  requesterName: string,
): Promise<string> {

  const { error: upErr } = await supabase
    .from("matches")
    .update({ status: "matched" })
    .eq("id", matchId);
  if (upErr) dbErr("matches.update (accept)", upErr);

  // Reverse row so both directions are matched
  const { error: upsErr } = await supabase
    .from("matches")
    .upsert(
      { sender_id: acceptorId, receiver_id: requesterId, status: "matched" },
      { onConflict: "sender_id,receiver_id" }
    );
  if (upsErr) dbErr("matches.upsert (reverse accept)", upsErr);

  // Notifications
  const { error: nErr } = await supabase.from("notifications").insert([
    {
      user_id: acceptorId,
      text: `It's a match! You and ${requesterName} can now message each other.`,
      is_read: false,
    },
    {
      user_id: requesterId,
      text: `${acceptorName} accepted your request! You can now message each other.`,
      is_read: false,
    },
  ]);
  if (nErr) dbErr("notifications.insert (accept mutual)", nErr);

  return matchId;
}
