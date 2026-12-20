import { useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';

export function useLiveBadges(userId?: string | null) {
  const [inboxUnread, setInboxUnread] = useState(0);
  const [notifUnread, setNotifUnread] = useState(0);
  const msgChRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const notifChRef = useRef<ReturnType<typeof supabase.channel> | null>(null);

  useEffect(() => {
    if (!userId) {
      setInboxUnread(0);
      setNotifUnread(0);
      return;
    }

    let active = true;

    async function fetchCounts(uid: string) {
      try {
        const [{ data: sent }, { data: received }, { count: nCount }] =
          await Promise.all([
            supabase
              .from('matches')
              .select('id')
              .eq('sender_id', uid)
              .eq('status', 'matched'),
            supabase
              .from('matches')
              .select('id')
              .eq('receiver_id', uid)
              .eq('status', 'matched'),
            supabase
              .from('notifications')
              .select('id', { count: 'exact', head: true })
              .eq('user_id', uid)
              .eq('is_read', false),
          ]);

        if (!active) return;
        setNotifUnread(nCount ?? 0);

        const matchIds = [
          ...(sent ?? []).map((r) => r.id as string),
          ...(received ?? []).map((r) => r.id as string),
        ];

        if (matchIds.length > 0) {
          const { count } = await supabase
            .from('messages')
            .select('id', { count: 'exact', head: true })
            .in('match_id', matchIds)
            .neq('sender_id', uid)
            .eq('is_read', false);
          if (!active) return;
          setInboxUnread(count ?? 0);
        } else {
          setInboxUnread(0);
        }
      } catch {
        // Keep current counts on transient errors
      }
    }

    const suffix = `${userId}-${Math.random().toString(36).slice(2, 8)}`;

    // Subscribe once per mount (separate from fetchCounts to avoid post-subscribe .on() errors)
    const msgCh = supabase
      .channel(`mobile-badges-msgs-${suffix}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages' },
        (payload) => {
          const msg = payload.new as { sender_id?: string; is_read?: boolean };
          if (msg.sender_id && msg.sender_id !== userId && !msg.is_read) {
            setInboxUnread((n) => n + 1);
          }
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'messages' },
        () => {
          void fetchCounts(userId);
        }
      )
      .subscribe();
    msgChRef.current = msgCh;

    const notifCh = supabase
      .channel(`mobile-badges-notifs-${suffix}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${userId}`,
        },
        () => {
          setNotifUnread((n) => n + 1);
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${userId}`,
        },
        () => {
          void fetchCounts(userId);
        }
      )
      .subscribe();
    notifChRef.current = notifCh;

    void fetchCounts(userId);

    return () => {
      active = false;
      if (msgChRef.current) {
        supabase.removeChannel(msgChRef.current);
        msgChRef.current = null;
      }
      if (notifChRef.current) {
        supabase.removeChannel(notifChRef.current);
        notifChRef.current = null;
      }
    };
  }, [userId]);

  return { inboxUnread, notifUnread };
}
