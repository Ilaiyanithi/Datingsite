import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useAuth } from '@/lib/AuthContext';
import { supabase } from '@/lib/supabase';
import {
  getAvatarColor,
  getInitials,
  PRIMARY_PINK,
  STATUS_BADGE_COLORS,
  type RelationshipStatus,
} from '@/lib/types';

interface InboxRow {
  profileId: string;
  matchId: string;
  matchIds: string[];
  name: string;
  age: number;
  city: string;
  relationship_status: RelationshipStatus;
  avatar_url: string | null;
  unreadCount: number;
  lastMessage: string | null;
  lastMessageTime: string | null;
}

function fmtTime(iso: string | null) {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

export default function InboxScreen() {
  const { user } = useAuth();
  const router = useRouter();

  const [rows, setRows] = useState<InboxRow[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);

  const loadInbox = useCallback(async (uid: string, isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      const { data: matchedRows } = await supabase
        .from('matches')
        .select('id,sender_id,receiver_id,created_at')
        .eq('status', 'matched')
        .or(`sender_id.eq.${uid},receiver_id.eq.${uid}`)
        .order('created_at', { ascending: true })
        .order('id', { ascending: true });

      // Group canonical matchId + any legacy duplicates by otherUserId
      const grouped = new Map<string, { canonicalId: string; allIds: string[] }>();
      for (const r of matchedRows ?? []) {
        const otherId = (r.sender_id === uid ? r.receiver_id : r.sender_id) as string;
        const mid = r.id as string;
        if (!otherId) continue;
        const existing = grouped.get(otherId);
        if (!existing) {
          grouped.set(otherId, { canonicalId: mid, allIds: [mid] });
        } else {
          existing.allIds.push(mid);
        }
      }

      if (grouped.size === 0) {
        setRows([]);
        return;
      }

      const otherIds = Array.from(grouped.keys());
      const allMatchIds = Array.from(grouped.values()).flatMap((g) => g.allIds);

      const [{ data: profileRows }, { data: messageRows }] = await Promise.all([
        supabase
          .from('profiles')
          .select('id,name,age,city,relationship_status,avatar_url')
          .in('id', otherIds),
        supabase
          .from('messages')
          .select('match_id,sender_id,content,is_read,created_at')
          .in('match_id', allMatchIds)
          .order('created_at', { ascending: false }),
      ]);

      const matchToProfile = new Map<string, string>();
      for (const [pid, g] of grouped) {
        for (const mid of g.allIds) matchToProfile.set(mid, pid);
      }

      const unreadByProfile = new Map<string, number>();
      const lastByProfile = new Map<string, { content: string; created_at: string }>();

      for (const msg of messageRows ?? []) {
        const pid = matchToProfile.get(msg.match_id as string);
        if (!pid) continue;
        if (!lastByProfile.has(pid)) {
          lastByProfile.set(pid, {
            content: msg.content as string,
            created_at: msg.created_at as string,
          });
        }
        if (msg.sender_id !== uid && !msg.is_read) {
          unreadByProfile.set(pid, (unreadByProfile.get(pid) ?? 0) + 1);
        }
      }

      const profileMap = new Map(
        (profileRows ?? []).map((p) => [p.id as string, p])
      );

      const nextRows: InboxRow[] = [];
      for (const [pid, g] of grouped) {
        const p = profileMap.get(pid);
        if (!p) continue;
        const last = lastByProfile.get(pid);
        nextRows.push({
          profileId: pid,
          matchId: g.canonicalId,
          matchIds: g.allIds,
          name: p.name as string,
          age: p.age as number,
          city: p.city as string,
          relationship_status: p.relationship_status as RelationshipStatus,
          avatar_url: (p.avatar_url as string | null) ?? null,
          unreadCount: unreadByProfile.get(pid) ?? 0,
          lastMessage: last?.content ?? null,
          lastMessageTime: last?.created_at ?? null,
        });
      }

      nextRows.sort((a, b) => {
        const ta = a.lastMessageTime ? new Date(a.lastMessageTime).getTime() : 0;
        const tb = b.lastMessageTime ? new Date(b.lastMessageTime).getTime() : 0;
        return tb - ta;
      });

      setRows(nextRows);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (user?.id) {
        void loadInbox(user.id);
      }
    }, [user?.id, loadInbox])
  );

  useEffect(() => {
    if (!user?.id) return;
    const uid = user.id;
    const suffix = `${uid}-${Math.random().toString(36).slice(2, 8)}`;

    const ch = supabase
      .channel(`mobile-inbox-list-${suffix}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages' },
        () => {
          void loadInbox(uid, true);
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
  }, [user?.id, loadInbox]);

  const filtered = rows.filter((r) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return r.name.toLowerCase().includes(q) || r.city.toLowerCase().includes(q);
  });

  return (
    <View style={styles.container}>
      <View style={styles.searchWrap}>
        <View style={styles.inputBox}>
          <SymbolView
            name={{ ios: 'magnifyingglass', android: 'search', web: 'search' }}
            size={18}
            tintColor="#9CA3AF"
          />
          <TextInput
            style={styles.input}
            placeholder="Search matches..."
            placeholderTextColor="#9CA3AF"
            value={search}
            onChangeText={setSearch}
          />
        </View>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={PRIMARY_PINK} />
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.matchId}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              tintColor={PRIMARY_PINK}
              colors={[PRIMARY_PINK]}
              onRefresh={() => {
                if (user?.id) void loadInbox(user.id, true);
              }}
            />
          }
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <View style={styles.center}>
              <SymbolView
                name={{
                  ios: 'bubble.left.and.bubble.right',
                  android: 'chat_bubble',
                  web: 'chat_bubble',
                }}
                size={42}
                tintColor="#F9A8D4"
              />
              <Text style={styles.emptyTitle}>No conversations yet</Text>
              <Text style={styles.emptySub}>
                Only mutual matches appear in your inbox.
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const b = STATUS_BADGE_COLORS[item.relationship_status];
            return (
              <Pressable
                onPress={() => router.push(`/chat/${item.matchId}`)}
                style={({ pressed }) => [
                  styles.row,
                  item.unreadCount > 0 && styles.rowUnread,
                  pressed && { backgroundColor: '#FDF2F8' },
                ]}
              >
                <View style={styles.avatarWrap}>
                  {item.avatar_url ? (
                    <Image
                      source={{ uri: item.avatar_url }}
                      style={styles.avatar}
                    />
                  ) : (
                    <View
                      style={[
                        styles.avatar,
                        styles.avatarFallback,
                        { backgroundColor: getAvatarColor(item.name) },
                      ]}
                    >
                      <Text style={styles.initials}>
                        {getInitials(item.name)}
                      </Text>
                    </View>
                  )}
                </View>

                <View style={styles.rowBody}>
                  <View style={styles.topLine}>
                    <Text
                      style={[
                        styles.name,
                        item.unreadCount > 0 && styles.nameBold,
                      ]}
                      numberOfLines={1}
                    >
                      {item.name}
                    </Text>
                    <Text style={styles.time}>
                      {fmtTime(item.lastMessageTime)}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.badge,
                      { backgroundColor: b.bg, borderColor: b.border },
                    ]}
                  >
                    <Text style={[styles.badgeText, { color: b.text }]}>
                      {item.relationship_status}
                    </Text>
                  </View>

                  <View style={styles.bottomLine}>
                    <Text
                      style={[
                        styles.preview,
                        item.unreadCount > 0 && styles.previewUnread,
                      ]}
                      numberOfLines={1}
                    >
                      {item.lastMessage ?? 'Say hi to start chatting!'}
                    </Text>
                    {item.unreadCount > 0 ? (
                      <View style={styles.unreadBadge}>
                        <Text style={styles.unreadText}>
                          {item.unreadCount > 99 ? '99+' : item.unreadCount}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </View>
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
  searchWrap: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  inputBox: {
    height: 42,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: '#F9FAFB',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    gap: 8,
  },
  input: { flex: 1, fontSize: 14, color: '#111827', height: '100%' },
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
  avatarWrap: { position: 'relative' },
  avatar: { width: 52, height: 52, borderRadius: 26 },
  avatarFallback: { alignItems: 'center', justifyContent: 'center' },
  initials: { color: '#FFFFFF', fontSize: 17, fontWeight: '800' },
  rowBody: { flex: 1, gap: 4 },
  topLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  name: { flex: 1, fontSize: 15, fontWeight: '600', color: '#111827' },
  nameBold: { fontWeight: '800' },
  time: { fontSize: 11, color: '#9CA3AF' },
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 1.5,
    borderRadius: 999,
    borderWidth: 1,
  },
  badgeText: { fontSize: 10, fontWeight: '700' },
  bottomLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  preview: { flex: 1, fontSize: 13, color: '#6B7280' },
  previewUnread: { color: '#111827', fontWeight: '600' },
  unreadBadge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#EF4444',
    paddingHorizontal: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadText: { color: '#FFFFFF', fontSize: 10, fontWeight: '800' },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 80,
    paddingHorizontal: 24,
    gap: 8,
  },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: '#111827' },
  emptySub: { fontSize: 13, color: '#6B7280', textAlign: 'center' },
});
