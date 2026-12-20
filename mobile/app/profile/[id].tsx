import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useAuth } from '@/lib/AuthContext';
import { runMatchFlow } from '@/lib/matchFlow';
import { supabase } from '@/lib/supabase';
import {
  getAvatarColor,
  getInitials,
  PRIMARY_PINK,
  STATUS_BADGE_COLORS,
  type Profile,
} from '@/lib/types';

export default function PublicProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user, profile: myProfile } = useAuth();
  const router = useRouter();

  const [profile, setProfile] = useState<Profile | null>(null);
  const [matchId, setMatchId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [matching, setMatching] = useState(false);

  useEffect(() => {
    let active = true;

    async function load() {
      if (!id) {
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const [{ data: prof }, matchRes] = await Promise.all([
          supabase
            .from('profiles')
            .select('id,name,age,city,bio,relationship_status,avatar_url')
            .eq('id', id)
            .maybeSingle(),
          user?.id && user.id !== id
            ? supabase
                .from('matches')
                .select('id')
                .eq('status', 'matched')
                .or(
                  `and(sender_id.eq.${user.id},receiver_id.eq.${id}),and(sender_id.eq.${id},receiver_id.eq.${user.id})`
                )
                .order('created_at', { ascending: true })
                .limit(1)
            : Promise.resolve({ data: null }),
        ]);

        if (!active) return;
        setProfile((prof as Profile) ?? null);
        if (matchRes.data && matchRes.data.length > 0) {
          setMatchId(matchRes.data[0].id as string);
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [id, user?.id]);

  async function handleMatch() {
    if (!user?.id || !profile || matching) return;
    setMatching(true);
    try {
      const res = await runMatchFlow(
        user.id,
        myProfile?.name ?? 'Someone',
        profile.id,
        profile.name
      );
      if (res.case === 'mutual') {
        setMatchId(res.matchId);
        Alert.alert("It's a Match!", `You and ${profile.name} can now message each other.`);
      } else {
        Alert.alert('Request Sent', `Your match request was sent to ${profile.name}.`);
      }
    } catch (e) {
      Alert.alert('Error', (e as Error).message);
    } finally {
      setMatching(false);
    }
  }

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={PRIMARY_PINK} />
      </View>
    );
  }

  if (!profile) {
    return (
      <View style={styles.center}>
        <Text style={styles.notFoundTitle}>Profile not found</Text>
        <Text style={styles.notFoundSub}>
          This profile may no longer be available.
        </Text>
      </View>
    );
  }

  const badge = STATUS_BADGE_COLORS[profile.relationship_status];

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <Stack.Screen options={{ title: profile.name }} />

      <View style={styles.card}>
        <View style={styles.banner} />
        <View style={styles.avatarWrap}>
          {profile.avatar_url ? (
            <Image
              source={{ uri: profile.avatar_url }}
              style={styles.avatar}
              resizeMode="cover"
            />
          ) : (
            <View
              style={[
                styles.avatar,
                styles.avatarFallback,
                { backgroundColor: getAvatarColor(profile.name) },
              ]}
            >
              <Text style={styles.initials}>{getInitials(profile.name)}</Text>
            </View>
          )}
        </View>

        <View style={styles.body}>
          <View style={styles.nameRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>
                {profile.name}, {profile.age}
              </Text>
              <View style={styles.cityRow}>
                <SymbolView
                  name={{
                    ios: 'mappin.and.ellipse',
                    android: 'location_on',
                    web: 'location_on',
                  }}
                  size={15}
                  tintColor={PRIMARY_PINK}
                />
                <Text style={styles.city}>{profile.city}</Text>
              </View>
            </View>

            <View
              style={[
                styles.badge,
                { backgroundColor: badge.bg, borderColor: badge.border },
              ]}
            >
              <Text style={[styles.badgeText, { color: badge.text }]}>
                {profile.relationship_status}
              </Text>
            </View>
          </View>

          <View style={styles.bioCard}>
            <Text style={styles.bioLabel}>ABOUT</Text>
            <Text style={styles.bioText}>
              {profile.bio?.trim()
                ? profile.bio
                : "This user hasn't added a bio yet."}
            </Text>
          </View>

          {user?.id !== profile.id ? (
            matchId ? (
              <Pressable
                onPress={() => router.push(`/chat/${matchId}`)}
                style={styles.primaryBtn}
              >
                <SymbolView
                  name={{
                    ios: 'bubble.left.fill',
                    android: 'chat_bubble',
                    web: 'chat_bubble',
                  }}
                  size={18}
                  tintColor="#FFFFFF"
                />
                <Text style={styles.primaryBtnText}>Message</Text>
              </Pressable>
            ) : (
              <Pressable
                onPress={() => void handleMatch()}
                disabled={matching}
                style={styles.primaryBtn}
              >
                {matching ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <>
                    <SymbolView
                      name={{
                        ios: 'heart.fill',
                        android: 'favorite',
                        web: 'favorite',
                      }}
                      size={18}
                      tintColor="#FFFFFF"
                    />
                    <Text style={styles.primaryBtnText}>Match</Text>
                  </>
                )}
              </Pressable>
            )
          ) : null}
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F9FAFB' },
  content: { padding: 16, paddingBottom: 32 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#F3F4F6',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
  },
  banner: { height: 130, backgroundColor: PRIMARY_PINK },
  avatarWrap: {
    width: 112,
    height: 112,
    borderRadius: 56,
    borderWidth: 4,
    borderColor: '#FFFFFF',
    backgroundColor: '#FFFFFF',
    marginTop: -56,
    marginLeft: 20,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 3,
  },
  avatar: { width: '100%', height: '100%' },
  avatarFallback: { alignItems: 'center', justifyContent: 'center' },
  initials: { color: '#FFFFFF', fontSize: 36, fontWeight: '800' },
  body: { padding: 20, gap: 16 },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  name: { fontSize: 24, fontWeight: '800', color: '#111827' },
  cityRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  city: { fontSize: 14, color: '#6B7280' },
  badge: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  badgeText: { fontSize: 12, fontWeight: '700' },
  bioCard: {
    backgroundColor: '#F9FAFB',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#F3F4F6',
    padding: 14,
    gap: 6,
  },
  bioLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
    color: '#9CA3AF',
  },
  bioText: { fontSize: 14, color: '#374151', lineHeight: 20 },
  primaryBtn: {
    height: 50,
    borderRadius: 25,
    backgroundColor: PRIMARY_PINK,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F9FAFB',
    padding: 24,
    gap: 8,
  },
  notFoundTitle: { fontSize: 18, fontWeight: '700', color: '#111827' },
  notFoundSub: { fontSize: 13, color: '#6B7280', textAlign: 'center' },
});
