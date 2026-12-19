import { supabase } from "@/lib/supabase";

// ─── Exact Supabase column names ──────────────────────────────────────────────
// profiles      : id, name, age, city, bio, avatar_url, relationship_status
// matches       : id, sender_id, receiver_id, status, created_at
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

// ─── Pair helpers ────────────────────────────────────────────────────────────
// A "pair" is two users regardless of who sent the request. A pair must map to
// exactly ONE canonical matches row — never two rows in opposite directions.

interface MatchRow {
  id: string;
  sender_id: string;
  receiver_id: string;
  status: string;
  created_at: string | null;
}

function pairFilter(a: string, b: string): string {
  // Matches rows in EITHER direction between the two users.
  return `and(sender_id.eq.${a},receiver_id.eq.${b}),and(sender_id.eq.${b},receiver_id.eq.${a})`;
}

async function fetchPairRows(a: string, b: string): Promise<MatchRow[]> {
  const { data, error } = await supabase
    .from("matches")
    .select("id,sender_id,receiver_id,status,created_at")
    .or(pairFilter(a, b))
    // Oldest row first — this is the canonical row for the pair.
    .order("created_at", { ascending: true })
    .order("id", { ascending: true });
  if (error) dbErr("matches.select (pair)", error);
  return (data as MatchRow[]) ?? [];
}

/** Flip every row belonging to the pair to `status` (never inserts a new row). */
async function setPairStatus(rows: MatchRow[], status: string): Promise<void> {
  const ids = rows.map(r => r.id);
  for (const id of ids) {
    const { error } = await supabase
      .from("matches")
      .update({ status })
      .eq("id", id);
    if (error) dbErr("matches.update (pair status)", error);
  }
}

/**
 * Create-or-activate the single row for a pair.
 * Checks BOTH directions; if any row exists (either direction) it is UPDATED
 * and its id returned. A new row is inserted only when the pair has none.
 */
async function upsertMatchRow(
  senderId: string,
  receiverId: string,
  status: string,
): Promise<string> {
  const rows = await fetchPairRows(senderId, receiverId);

  if (rows.length > 0) {
    // Canonical row = oldest row of the pair. Keep duplicates in sync too.
    await setPairStatus(rows, status);
    return rows[0].id;
  }

  const { data, error } = await supabase
    .from("matches")
    .insert({ sender_id: senderId, receiver_id: receiverId, status })
    .select("id")
    .single();
  if (error) dbErr("matches.insert", error);
  return (data?.id as string) ?? "";
}

// ─── Main match flow ──────────────────────────────────────────────────────────

export async function runMatchFlow(
  senderId: string,
  senderName: string,
  receiverId: string,
  receiverName: string,
): Promise<MatchResult> {
  await ensureProfile(senderId);

  const rows = await fetchPairRows(senderId, receiverId);
  const canonicalId = rows.length > 0 ? rows[0].id : null;

  const alreadyMatched = rows.some(r => r.status === "matched");
  const reversePending = rows.some(
    r => r.sender_id === receiverId && r.receiver_id === senderId && r.status === "pending",
  );

  if (alreadyMatched || reversePending) {
    // ── MUTUAL: the pair already shares a row — update it, never insert ──
    const isNewMutual = !alreadyMatched;

    // Flip every existing row of the pair (canonical + any legacy duplicates)
    // to matched so neither user sees a stale pending request.
    await setPairStatus(rows, "matched");

    if (isNewMutual) {
      await insertNotif(senderId,  `It's a match! You and ${receiverName} can now message each other.`);
      await insertNotif(receiverId, `It's a match! You and ${senderName} can now message each other.`);
    }

    return { case: "mutual", matchId: canonicalId as string };

  }

  // ── FIRST REQUEST (or re-request after decline) for this pair ──────────
  // If any row for the pair exists (either direction, e.g. previously
  // declined), it is re-activated. No second row is ever inserted.
  const matchId = await upsertMatchRow(senderId, receiverId, "pending");

  await insertNotif(receiverId, `${senderName} sent you a match request!`);

  return { case: "sent", matchId };
}

// ─── Accept a pending request ─────────────────────────────────────────────────

export async function acceptMatchRequest(
  matchId: string,
  acceptorId: string,
  acceptorName: string,
  requesterId: string,
  requesterName: string,
): Promise<string> {
  // The pending row may be any row of the pair — resolve the canonical one.
  const rows = await fetchPairRows(acceptorId, requesterId);

  if (rows.length === 0) {
    // Defensive: the pending row vanished between load and accept.
    const { error } = await supabase
      .from("matches")
      .update({ status: "matched" })
      .eq("id", matchId);
    if (error) dbErr("matches.update (accept)", error);
    await insertNotif(acceptorId,  `It's a match! You and ${requesterName} can now message each other.`);
    await insertNotif(requesterId, `${acceptorName} accepted your request! You can now message each other.`);
    return matchId;
  }

  // Mark EVERY row of the pair matched — no second row is ever inserted.
  await setPairStatus(rows, "matched");

  await insertNotif(acceptorId,  `It's a match! You and ${requesterName} can now message each other.`);
  await insertNotif(requesterId, `${acceptorName} accepted your request! You can now message each other.`);

  // Canonical id = oldest row of the pair, identical for both users.
  return rows[0].id;
}
