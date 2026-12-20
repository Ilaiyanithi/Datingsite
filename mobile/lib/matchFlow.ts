import { supabase } from '@/lib/supabase';

// Exact Supabase column names matching the root Next.js web app:
// profiles      : id, name, age, city, bio, avatar_url, relationship_status
// matches       : id, sender_id, receiver_id, status, created_at
// notifications : id, user_id, text, is_read, created_at
// messages      : id, match_id, sender_id, content, created_at

export interface MatchResult {
  case: 'sent' | 'mutual';
  matchId: string;
}

interface MatchRow {
  id: string;
  sender_id: string;
  receiver_id: string;
  status: string;
  created_at: string | null;
}

function dbErr(op: string, e: { message: string } | null): never {
  throw new Error(`[${op}] ${e?.message ?? 'unknown error'}`);
}

export async function ensureProfile(userId: string): Promise<void> {
  const { data, error } = await supabase
    .from('profiles')
    .select('id')
    .eq('id', userId)
    .maybeSingle();
  if (error) dbErr('profiles.select', error);
  if (!data) throw new Error('Complete your profile before matching.');
}

async function insertNotif(userId: string, text: string) {
  const { error } = await supabase
    .from('notifications')
    .insert({ user_id: userId, text, is_read: false });
  if (error) dbErr('notifications.insert', error);
}

function pairFilter(a: string, b: string): string {
  return `and(sender_id.eq.${a},receiver_id.eq.${b}),and(sender_id.eq.${b},receiver_id.eq.${a})`;
}

async function fetchPairRows(a: string, b: string): Promise<MatchRow[]> {
  const { data, error } = await supabase
    .from('matches')
    .select('id,sender_id,receiver_id,status,created_at')
    .or(pairFilter(a, b))
    .order('created_at', { ascending: true })
    .order('id', { ascending: true });
  if (error) dbErr('matches.select (pair)', error);
  return (data as MatchRow[]) ?? [];
}

async function setPairStatus(rows: MatchRow[], status: string): Promise<void> {
  for (const row of rows) {
    const { error } = await supabase
      .from('matches')
      .update({ status })
      .eq('id', row.id);
    if (error) dbErr('matches.update (pair status)', error);
  }
}

async function upsertMatchRow(
  senderId: string,
  receiverId: string,
  status: string
): Promise<string> {
  const rows = await fetchPairRows(senderId, receiverId);

  if (rows.length > 0) {
    await setPairStatus(rows, status);
    return rows[0].id;
  }

  const { data, error } = await supabase
    .from('matches')
    .insert({ sender_id: senderId, receiver_id: receiverId, status })
    .select('id')
    .single();
  if (error) dbErr('matches.insert', error);
  return (data?.id as string) ?? '';
}

export async function runMatchFlow(
  senderId: string,
  senderName: string,
  receiverId: string,
  receiverName: string
): Promise<MatchResult> {
  await ensureProfile(senderId);

  const rows = await fetchPairRows(senderId, receiverId);
  const canonicalId = rows.length > 0 ? rows[0].id : null;

  const alreadyMatched = rows.some((r) => r.status === 'matched');
  const reversePending = rows.some(
    (r) =>
      r.sender_id === receiverId &&
      r.receiver_id === senderId &&
      r.status === 'pending'
  );

  if (alreadyMatched || reversePending) {
    const isNewMutual = !alreadyMatched;
    await setPairStatus(rows, 'matched');

    if (isNewMutual) {
      await Promise.all([
        insertNotif(
          senderId,
          `It's a match! You and ${receiverName} can now message each other.`
        ),
        insertNotif(
          receiverId,
          `It's a match! You and ${senderName} can now message each other.`
        ),
      ]);
    }

    return { case: 'mutual', matchId: canonicalId as string };
  }

  const matchId = await upsertMatchRow(senderId, receiverId, 'pending');
  await insertNotif(receiverId, `${senderName} sent you a match request!`);
  return { case: 'sent', matchId };
}

export async function acceptMatchRequest(
  matchId: string,
  acceptorId: string,
  acceptorName: string,
  requesterId: string,
  requesterName: string
): Promise<string> {
  const rows = await fetchPairRows(acceptorId, requesterId);

  if (rows.length === 0) {
    const { error } = await supabase
      .from('matches')
      .update({ status: 'matched' })
      .eq('id', matchId);
    if (error) dbErr('matches.update (accept)', error);
    await Promise.all([
      insertNotif(
        acceptorId,
        `It's a match! You and ${requesterName} can now message each other.`
      ),
      insertNotif(
        requesterId,
        `${acceptorName} accepted your request! You can now message each other.`
      ),
    ]);
    return matchId;
  }

  await setPairStatus(rows, 'matched');
  await Promise.all([
    insertNotif(
      acceptorId,
      `It's a match! You and ${requesterName} can now message each other.`
    ),
    insertNotif(
      requesterId,
      `${acceptorName} accepted your request! You can now message each other.`
    ),
  ]);

  return rows[0].id;
}
