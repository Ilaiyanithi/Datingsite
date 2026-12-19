import { supabase } from "@/lib/supabase";

// ─── Exact Supabase column names ──────────────────────────────────────────────
// profiles      : id, name, age, city, bio, avatar_url, relationship_status
// matches       : id, sender_id, receiver_id, status
// notifications : id, user_id, text, is_read, created_at
// messages      : id, match_id, sender_id, content, created_at

export interface MatchResult {
  case: "sent" | "mutual";
  matchId: string;
}

function dbErr(op: string, e: { message: string } | null): never {
  throw new Error(`[${op}] ${e?.message ?? "unknown error"}`);
}

// ─── Profile guard ────────────────────────────────────────────────────────────

export async function ensureProfile(userId: string): Promise<void> {
  const { data, error } = await supabase
    .from("profiles")
    .select("id")
    .eq("id", userId)
    .maybeSingle();
  if (error) dbErr("profiles.select", error);
  if (!data) throw new Error("Complete your profile before matching.");
}

// ─── Insert notification (safe – no upsert needed) ───────────────────────────

async function insertNotif(userId: string, text: string) {
  const { error } = await supabase
    .from("notifications")
    .insert({ user_id: userId, text, is_read: false });
  if (error) dbErr("notifications.insert", error);
}

// ─── Insert a match row safely (insert, ignore duplicate) ────────────────────
// Works even if the table has NO unique constraint on (sender_id, receiver_id).

async function insertMatchRow(
  senderId: string,
  receiverId: string,
  status: string,
): Promise<string | null> {
  // Check if a row already exists in this direction
  const { data: existing } = await supabase
    .from("matches")
    .select("id")
    .eq("sender_id", senderId)
    .eq("receiver_id", receiverId)
    .maybeSingle();

  if (existing) {
    // Row exists — just update status
    await supabase
      .from("matches")
      .update({ status })
      .eq("id", existing.id);
    return existing.id;
  }

  // Insert fresh row
  const { data, error } = await supabase
    .from("matches")
    .insert({ sender_id: senderId, receiver_id: receiverId, status })
    .select("id")
    .single();
  if (error) dbErr("matches.insert", error);
  return data?.id ?? null;
}

// ─── Main match flow ──────────────────────────────────────────────────────────

export async function runMatchFlow(
  senderId: string,
  senderName: string,
  receiverId: string,
  receiverName: string,
): Promise<MatchResult> {
  await ensureProfile(senderId);

  // Check if receiver already sent us a pending or matched request
  const { data: reverse, error: chkErr } = await supabase
    .from("matches")
    .select("id, status")
    .eq("sender_id", receiverId)
    .eq("receiver_id", senderId)
    .maybeSingle();
  if (chkErr) dbErr("matches.select (reverse)", chkErr);

  if (reverse) {
    // ── CASE 2: mutual match ──────────────────────────────────────────────
    // Update existing reverse row to matched
    const { error: upErr } = await supabase
      .from("matches")
      .update({ status: "matched" })
      .eq("id", reverse.id);
    if (upErr) dbErr("matches.update (reverse→matched)", upErr);

    // Ensure our direction row also exists and is matched
    await insertMatchRow(senderId, receiverId, "matched");

    // Mutual notifications
    await insertNotif(senderId,  `It's a match! You and ${receiverName} can now message each other.`);
    await insertNotif(receiverId, `It's a match! You and ${senderName} can now message each other.`);

    return { case: "mutual", matchId: reverse.id };

  } else {
    // ── CASE 1: first request ─────────────────────────────────────────────
    const matchId = await insertMatchRow(senderId, receiverId, "pending");

    // Notify receiver
    await insertNotif(receiverId, `${senderName} sent you a match request!`);

    return { case: "sent", matchId: matchId ?? "" };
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
  // Mark original row matched
  const { error: upErr } = await supabase
    .from("matches")
    .update({ status: "matched" })
    .eq("id", matchId);
  if (upErr) dbErr("matches.update (accept)", upErr);

  // Ensure reverse direction row
  await insertMatchRow(acceptorId, requesterId, "matched");

  // Mutual notifications
  await insertNotif(acceptorId,  `It's a match! You and ${requesterName} can now message each other.`);
  await insertNotif(requesterId, `${acceptorName} accepted your request! You can now message each other.`);

  return matchId;
}
