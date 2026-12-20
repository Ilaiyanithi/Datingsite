import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useAuth } from '@/lib/AuthContext';
import { supabase } from '@/lib/supabase';
import { PRIMARY_PINK } from '@/lib/types';

interface NotificationRow {
  id: string;
  text: string;
  is_read: boolean;
  created_at: string;
}

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  if (hours < 24) return `${hours}h ago`;
  return `${days}d ago`;
}

function getNotifMeta(text: string): {
  bg: string;
  tint: string;
  icon: { ios: 'heart.fill' | 'bubble.left.fill' | 'person.fill.badge.plus' | 'bell.fill'; android: 'favorite' | 'chat_bubble' | 'person_add' | 'notifications' };
  route: '/(tabs)/match' | '/(tabs)/inbox' | null;
} {
  const lower = text.toLowerCase();
  if (lower.includes('match request') || lower.includes('sent you a match')) {
    return {
      bg: '#F3E8FF',
      tint: '#9333EA',
      icon: { ios: 'person.fill.badge.plus', android: 'person_add' },
      route: '/(tabs)/match',
    };
  }
  if (
    lower.includes("it's a match") ||
    lower.includes('can now message') ||
    lower.includes('accepted your')
  ) {
    return {
      bg: '#FFE4E6',
      tint: PRIMARY_PINK,
      icon: { ios: 'heart.fill', android: 'favorite' },
      route: '/(tabs)/inbox',
    };
  }
  if (lower.includes('message')) {
    return {
      bg: '#DBEAFE',
      tint: '#2563EB',
      icon: { ios: 'bubble.left.fill', android: 'chat_bubble' },
      route: '/(tabs)/inbox',
    };
  }
  return {
    bg: '#F3F4F6',
    tint: '#6B7280',
    icon: { ios: 'bell.fill', android: 'notifications' },
    route: null,
  };
}

export default function NotificationsScreen() {
  const { user } = useAuth();
  const router = useRouter();

  const [items, setItems] = useState<NotificationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);

  const loadNotifs = useCallback(async (uid: string, isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const { data } = await supabase
        .from('notifications')
        .select('id,text,is_read,created_at')
        .eq('user_id', uid)
        .order('created_at', { ascending: false });
      setItems((data as NotificationRow[]) ?? []);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (!user?.id) return;
    const uid = user.id;
    void loadNotifs(uid);

    const suffix = `${uid}-${Math.random().toString(36).slice(2, 7)}`;
    const ch = supabase
      .channel(`mobile-notifs-screen-${suffix}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${uid}`,
        },
        (payload) => {
          const next = payload.new as NotificationRow;
          setItems((prev) =>
            prev.some((n) => n.id === next.id) ? prev : [next, ...prev]
          );
        }
      )
      .subscribe();
    channelRef.current = ch;

    return () => {
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
        channelRef.current = null;
      }
    };
  }, [user?.id, loadNotifs]);

  async function markOneRead(item: NotificationRow) {
    if (!item.is_read) {
      setItems((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, is_read: true } : n))
      );
      void supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('id', item.id);
    }
    const meta = getNotifMeta(item.text);
    if (meta.route === '/(tabs)/match') {
      router.push({ pathname: '/(tabs)/match', params: { tab: 'requests' } });
    } else if (meta.route === '/(tabs)/inbox') {
      router.push('/(tabs)/inbox');
    }
  }

  async function markAllRead() {
    if (!user?.id) return;
    setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
    await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('user_id', user.id)
      .eq('is_read', false);
  }

  const unreadCount = items.filter((n) => !n.is_read).length;

  return (
    <View style={styles.container}>
      <Stack.Screen
        options={{
          title: 'Notifications',
          headerRight: () =>
            unreadCount > 0 ? (
              <Pressable onPress={() => void markAllRead()} hitSlop={8}>
                <Text style={styles.markAllText}>Mark all read</Text>
              </Pressable>
            ) : null,
        }}
      />

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={PRIMARY_PINK} />
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              tintColor={PRIMARY_PINK}
              colors={[PRIMARY_PINK]}
              onRefresh={() => {
                if (user?.id) void loadNotifs(user.id, true);
              }}
            />
          }
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <View style={styles.center}>
              <SymbolView
                name={{
                  ios: 'bell',
                  android: 'notifications',
                  web: 'notifications',
                }}
                size={42}
                tintColor="#F9A8D4"
              />
              <Text style={styles.emptyTitle}>No notifications yet</Text>
              <Text style={styles.emptySub}>
                Match requests, matches, and messages will show up here.
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const meta = getNotifMeta(item.text);
            return (
              <Pressable
                onPress={() => void markOneRead(item)}
                style={({ pressed }) => [
                  styles.row,
                  !item.is_read && styles.rowUnread,
                  pressed && { opacity: 0.85 },
                ]}
              >
                <View style={[styles.iconCircle, { backgroundColor: meta.bg }]}>
                  <SymbolView
                    name={{
                      ios: meta.icon.ios,
                      android: meta.icon.android,
                      web: meta.icon.android,
                    }}
                    size={18}
                    tintColor={meta.tint}
                  />
                </View>

                <View style={styles.body}>
                  <Text
                    style={[
                      styles.text,
                      !item.is_read && styles.textUnread,
                    ]}
                  >
                    {item.text}
                  </Text>
                  <Text style={styles.time}>{timeAgo(item.created_at)}</Text>
                </View>

                {!item.is_read ? <View style={styles.dot} /> : null}
              </Pressable>
            );
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F9FAFB' },
  markAllText: {
    color: PRIMARY_PINK,
    fontSize: 13,
    fontWeight: '700',
    marginRight: 4,
  },
  listContent: { flexGrow: 1, backgroundColor: '#FFFFFF' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
    backgroundColor: '#FFFFFF',
  },
  rowUnread: { backgroundColor: '#FFF1F2' },
  iconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { flex: 1, gap: 4 },
  text: { fontSize: 14, color: '#374151', lineHeight: 19 },
  textUnread: { color: '#111827', fontWeight: '600' },
  time: { fontSize: 11, color: '#9CA3AF' },
  dot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    backgroundColor: PRIMARY_PINK,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 80,
    paddingHorizontal: 28,
    gap: 8,
  },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: '#111827' },
  emptySub: { fontSize: 13, color: '#6B7280', textAlign: 'center' },
});
