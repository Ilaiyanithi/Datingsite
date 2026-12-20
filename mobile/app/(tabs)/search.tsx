import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useAuth } from '@/lib/AuthContext';
import { supabase } from '@/lib/supabase';
import {
  FILTER_OPTIONS,
  getAvatarColor,
  getInitials,
  PRIMARY_PINK,
  STATUS_BADGE_COLORS,
  type Profile,
  type RelFilter,
} from '@/lib/types';

export default function SearchScreen() {
  const { user } = useAuth();
  const router = useRouter();

  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<RelFilter>('All');
  const [loading, setLoading] = useState(true);

  const loadProfiles = useCallback(async (uid: string) => {
    setLoading(true);
    try {
      const { data } = await supabase
        .from('profiles')
        .select('id,name,age,city,relationship_status,bio,avatar_url')
        .neq('id', uid);
      setProfiles((data as Profile[]) ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user?.id) void loadProfiles(user.id);
  }, [user?.id, loadProfiles]);

  const results = profiles.filter((p) => {
    if (filter !== 'All' && p.relationship_status !== filter) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      p.name.toLowerCase().includes(q) ||
      p.city.toLowerCase().includes(q) ||
      p.relationship_status.toLowerCase().includes(q)
    );
  });

  return (
    <View style={styles.container}>
      {/* Search Bar */}
      <View style={styles.searchHeader}>
        <View style={styles.inputWrap}>
          <SymbolView
            name={{ ios: 'magnifyingglass', android: 'search', web: 'search' }}
            size={18}
            tintColor="#9CA3AF"
          />
          <TextInput
            style={styles.input}
            placeholder="Search by name, city, or status..."
            placeholderTextColor="#9CA3AF"
            value={query}
            onChangeText={setQuery}
            autoCorrect={false}
          />
          {query.length > 0 ? (
            <Pressable onPress={() => setQuery('')} hitSlop={8}>
              <SymbolView
                name={{ ios: 'xmark.circle.fill', android: 'close', web: 'close' }}
                size={18}
                tintColor="#9CA3AF"
              />
            </Pressable>
          ) : null}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsContent}
          style={styles.chipsScroll}
        >
          {FILTER_OPTIONS.map((opt) => {
            const active = filter === opt;
            return (
              <Pressable
                key={opt}
                onPress={() => setFilter(opt)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {opt}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={PRIMARY_PINK} />
        </View>
      ) : (
        <FlatList
          data={results}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <View style={styles.center}>
              <Text style={styles.emptyTitle}>No profiles found</Text>
              <Text style={styles.emptySub}>
                Try searching a different name or relationship vibe.
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const b = STATUS_BADGE_COLORS[item.relationship_status];
            return (
              <Pressable
                onPress={() => router.push(`/profile/${item.id}`)}
                style={({ pressed }) => [
                  styles.rowCard,
                  pressed && { backgroundColor: '#FDF2F8' },
                ]}
              >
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

                <View style={styles.rowInfo}>
                  <Text style={styles.name} numberOfLines={1}>
                    {item.name}, {item.age}
                  </Text>
                  <View style={styles.metaRow}>
                    <Text style={styles.city} numberOfLines={1}>
                      {item.city}
                    </Text>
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
                  </View>
                </View>

                <SymbolView
                  name={{
                    ios: 'chevron.right',
                    android: 'chevron_right',
                    web: 'chevron_right',
                  }}
                  size={18}
                  tintColor="#9CA3AF"
                />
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
  searchHeader: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
    paddingTop: 12,
    paddingBottom: 10,
  },
  inputWrap: {
    marginHorizontal: 16,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: '#F9FAFB',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    gap: 8,
  },
  input: {
    flex: 1,
    fontSize: 14,
    color: '#111827',
    height: '100%',
  },
  chipsScroll: { marginTop: 10 },
  chipsContent: { paddingHorizontal: 16, gap: 8 },
  chip: {
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: '#FFFFFF',
  },
  chipActive: { backgroundColor: PRIMARY_PINK, borderColor: PRIMARY_PINK },
  chipText: { fontSize: 12, fontWeight: '600', color: '#4B5563' },
  chipTextActive: { color: '#FFFFFF' },
  listContent: { padding: 16, gap: 10, flexGrow: 1 },
  rowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#F3F4F6',
    padding: 12,
  },
  avatar: { width: 52, height: 52, borderRadius: 26 },
  avatarFallback: { alignItems: 'center', justifyContent: 'center' },
  initials: { color: '#FFFFFF', fontSize: 17, fontWeight: '800' },
  rowInfo: { flex: 1, gap: 4 },
  name: { fontSize: 15, fontWeight: '700', color: '#111827' },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  city: { fontSize: 12, color: '#6B7280' },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: 1,
  },
  badgeText: { fontSize: 10, fontWeight: '700' },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    gap: 6,
  },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: '#111827' },
  emptySub: { fontSize: 13, color: '#6B7280', textAlign: 'center' },
});
