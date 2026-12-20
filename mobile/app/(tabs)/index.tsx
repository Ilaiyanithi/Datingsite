import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useAuth } from '@/lib/AuthContext';
import { runMatchFlow } from '@/lib/matchFlow';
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

type CardActionState = 'idle' | 'loading' | 'sent' | 'matched';

function ProfileCard({
  profile,
  meId,
  myName,
  onSkip,
  onMutual,
  onError,
}: {
  profile: Profile;
  meId: string;
  myName: string;
  onSkip: (profileId: string) => void;
  onMutual: (profile: Profile, matchId: string) => void;
  onError: (msg: string) => void;
}) {
  const [state, setState] = useState<CardActionState>('idle');
  const badge = STATUS_BADGE_COLORS[profile.relationship_status] ?? {
    bg: '#FCE7F3',
    text: '#BE185D',
    border: '#FBCFE8',
  };

  async function handleMatch() {
    if (state !== 'idle' || !meId) return;
    setState('loading');
    try {
      const result = await runMatchFlow(meId, myName, profile.id, profile.name);
      if (result.case === 'mutual') {
        setState('matched');
        onMutual(profile, result.matchId);
      } else {
        setState('sent');
      }
    } catch (e) {
      setState('idle');
      onError((e as Error).message || 'Could not send match request.');
    }
  }

  return (
    <View style={styles.card}>
      {/* Photo / Avatar */}
      <View style={styles.photoContainer}>
        {profile.avatar_url ? (
          <Image
            source={{ uri: profile.avatar_url }}
            style={styles.photo}
            resizeMode="cover"
          />
        ) : (
          <View
            style={[
              styles.photoFallback,
              { backgroundColor: getAvatarColor(profile.name) },
            ]}
          >
            <Text style={styles.photoInitials}>{getInitials(profile.name)}</Text>
          </View>
        )}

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

      {/* Details */}
      <View style={styles.cardBody}>
        <View style={styles.nameRow}>
          <Text style={styles.nameText} numberOfLines={1}>
            {profile.name}, {profile.age}
          </Text>
          <View style={styles.cityRow}>
            <SymbolView
              name={{
                ios: 'mappin.and.ellipse',
                android: 'location_on',
                web: 'location_on',
              }}
              size={14}
              tintColor="#9CA3AF"
            />
            <Text style={styles.cityText} numberOfLines={1}>
              {profile.city}
            </Text>
          </View>
        </View>

        {profile.bio ? (
          <Text style={styles.bioText} numberOfLines={3}>
            {profile.bio}
          </Text>
        ) : null}

        {/* Actions */}
        <View style={styles.actionsRow}>
          <Pressable
            onPress={() => onSkip(profile.id)}
            disabled={state === 'loading'}
            style={({ pressed }) => [
              styles.skipButton,
              pressed && styles.buttonPressed,
            ]}
          >
            <SymbolView
              name={{ ios: 'xmark', android: 'close', web: 'close' }}
              size={18}
              tintColor="#6B7280"
            />
            <Text style={styles.skipButtonText}>Skip</Text>
          </Pressable>

          <Pressable
            onPress={handleMatch}
            disabled={state !== 'idle'}
            style={({ pressed }) => [
              styles.matchButton,
              state === 'sent' && styles.matchButtonSent,
              state === 'matched' && styles.matchButtonMatched,
              pressed && state === 'idle' && styles.buttonPressed,
            ]}
          >
            {state === 'loading' ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <>
                <SymbolView
                  name={{
                    ios: state !== 'idle' ? 'heart.fill' : 'heart',
                    android: 'favorite',
                    web: 'favorite',
                  }}
                  size={18}
                  tintColor="#FFFFFF"
                />
                <Text style={styles.matchButtonText}>
                  {state === 'sent'
                    ? 'Request Sent'
                    : state === 'matched'
                      ? 'Matched!'
                      : 'Match'}
                </Text>
              </>
            )}
          </Pressable>
        </View>
      </View>
    </View>
  );
}

export default function HomeScreen() {
  const { user, profile: myProfile } = useAuth();
  const router = useRouter();

  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [skippedIds, setSkippedIds] = useState<Set<string>>(new Set());
  const [activeFilter, setActiveFilter] = useState<RelFilter>('All');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [mutualMatch, setMutualMatch] = useState<{
    profile: Profile;
    matchId: string;
  } | null>(null);

  const loadProfiles = useCallback(
    async (uid: string, isRefresh = false) => {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setErrorMsg(null);

      try {
        // Match root Next.js app/page.tsx: query matches (status = 'matched', both directions)
        // and discoverable profiles in parallel.
        const [
          { data: matchedRows, error: matchErr },
          { data: profileRows, error: profErr },
        ] = await Promise.all([
          supabase
            .from('matches')
            .select('id,sender_id,receiver_id,created_at')
            .eq('status', 'matched')
            .or(`sender_id.eq.${uid},receiver_id.eq.${uid}`)
            .order('created_at', { ascending: true })
            .order('id', { ascending: true }),
          supabase
            .from('profiles')
            .select('id,name,age,city,relationship_status,bio,avatar_url')
            .neq('id', uid),
        ]);

        if (matchErr) {
          setErrorMsg(`Failed to load matches: ${matchErr.message}`);
        }
        if (profErr) {
          setErrorMsg(`Failed to load profiles: ${profErr.message}`);
        }

        const matchedUserIds = new Set<string>();
        for (const row of matchedRows ?? []) {
          const otherId = row.sender_id === uid ? row.receiver_id : row.sender_id;
          if (otherId) matchedUserIds.add(otherId as string);
        }

        const visible = ((profileRows as Profile[]) ?? []).filter(
          (p) => !matchedUserIds.has(p.id)
        );
        setProfiles(visible);
      } catch (e) {
        setErrorMsg((e as Error).message || 'Could not load profiles.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    []
  );

  useEffect(() => {
    if (user?.id) {
      void loadProfiles(user.id);
    }
  }, [user?.id, loadProfiles]);

  const handleSkip = useCallback((profileId: string) => {
    setSkippedIds((prev) => {
      const next = new Set(prev);
      next.add(profileId);
      return next;
    });
  }, []);

  const handleMutual = useCallback((prof: Profile, matchId: string) => {
    setProfiles((prev) => prev.filter((item) => item.id !== prof.id));
    setMutualMatch({ profile: prof, matchId });
  }, []);

  const visibleProfiles = profiles.filter((p) => {
    if (skippedIds.has(p.id)) return false;
    if (activeFilter !== 'All' && p.relationship_status !== activeFilter) {
      return false;
    }
    return true;
  });

  return (
    <View style={styles.container}>
      {/* Error Banner */}
      {errorMsg ? (
        <View style={styles.errorBanner}>
          <Text style={styles.errorBannerText}>{errorMsg}</Text>
          <Pressable onPress={() => setErrorMsg(null)} hitSlop={8}>
            <Text style={styles.errorDismiss}>×</Text>
          </Pressable>
        </View>
      ) : null}

      {/* Feed */}
      <ScrollView
        contentContainerStyle={styles.feedContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            tintColor={PRIMARY_PINK}
            colors={[PRIMARY_PINK]}
            onRefresh={() => {
              if (user?.id) {
                setSkippedIds(new Set());
                void loadProfiles(user.id, true);
              }
            }}
          />
        }
      >
        {/* "Discover People" + count row ABOVE filter chips (matches web app/page.tsx) */}
        <View style={styles.feedHeader}>
          <Text style={styles.feedTitle}>Discover People</Text>
          <Text style={styles.feedCount}>
            {loading
              ? '…'
              : `${visibleProfiles.length} ${
                  visibleProfiles.length === 1 ? 'profile' : 'profiles'
                }`}
          </Text>
        </View>

        {/* Horizontal Relationship Filter Chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filtersContent}
          style={styles.filtersScroll}
        >
          {FILTER_OPTIONS.map((option) => {
            const active = activeFilter === option;
            return (
              <Pressable
                key={option}
                onPress={() => setActiveFilter(option)}
                style={[styles.filterChip, active && styles.filterChipActive]}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    active && styles.filterChipTextActive,
                  ]}
                >
                  {option}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {loading ? (
          <View style={styles.centerState}>
            <ActivityIndicator size="large" color={PRIMARY_PINK} />
          </View>
        ) : visibleProfiles.length === 0 ? (
          <View style={styles.centerState}>
            <SymbolView
              name={{
                ios: 'sparkles',
                android: 'auto_awesome',
                web: 'auto_awesome',
              }}
              size={44}
              tintColor="#F9A8D4"
            />
            <Text style={styles.emptyTitle}>
              {activeFilter === 'All'
                ? 'No more profiles right now'
                : `No ${activeFilter} profiles yet`}
            </Text>
            <Text style={styles.emptySubtitle}>
              Pull down to refresh or try another filter.
            </Text>
            {activeFilter !== 'All' ? (
              <Pressable
                onPress={() => setActiveFilter('All')}
                style={styles.resetButton}
              >
                <Text style={styles.resetButtonText}>Show all profiles</Text>
              </Pressable>
            ) : null}
          </View>
        ) : (
          visibleProfiles.map((p) => (
            <ProfileCard
              key={p.id}
              profile={p}
              meId={user?.id ?? ''}
              myName={myProfile?.name ?? 'Someone'}
              onSkip={handleSkip}
              onMutual={handleMutual}
              onError={setErrorMsg}
            />
          ))
        )}

        {/* Subtle FYVOREX footer */}
        <Pressable
          onPress={() => {
            void Linking.openURL('https://www.fyvorex.com');
          }}
          style={styles.footerCredit}
        >
          <Text style={styles.footerCreditText}>
            Developed by <Text style={styles.footerBrand}>FYVOREX</Text>
          </Text>
        </Pressable>
      </ScrollView>

      {/* Mutual Match Modal */}
      <Modal
        visible={Boolean(mutualMatch)}
        transparent
        animationType="fade"
        onRequestClose={() => setMutualMatch(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalEyebrow}>IT&apos;S A MATCH!</Text>
            <Text style={styles.modalTitle}>
              You &amp; {mutualMatch?.profile.name}
            </Text>
            <Text style={styles.modalSubtitle}>
              You both liked each other. Start a conversation in Inbox!
            </Text>
            <Pressable
              onPress={() => {
                setMutualMatch(null);
                router.push('/(tabs)/inbox');
              }}
              style={styles.modalPrimaryBtn}
            >
              <Text style={styles.modalPrimaryText}>Go to Inbox</Text>
            </Pressable>
            <Pressable
              onPress={() => setMutualMatch(null)}
              style={styles.modalSecondaryBtn}
            >
              <Text style={styles.modalSecondaryText}>Keep Browsing</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  filtersScroll: {
    marginHorizontal: -16,
    marginTop: -6,
  },
  filtersContent: {
    paddingHorizontal: 16,
    paddingBottom: 2,
    gap: 8,
  },
  footerCredit: {
    marginTop: 12,
    paddingVertical: 10,
    alignItems: 'center',
  },
  footerCreditText: {
    fontSize: 12,
    color: '#9CA3AF',
  },
  footerBrand: {
    fontWeight: '700',
    color: '#4B5563',
    letterSpacing: 0.8,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: '#FFFFFF',
  },
  filterChipActive: {
    backgroundColor: PRIMARY_PINK,
    borderColor: PRIMARY_PINK,
  },
  filterChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#4B5563',
  },
  filterChipTextActive: {
    color: '#FFFFFF',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FEF2F2',
    borderBottomWidth: 1,
    borderBottomColor: '#FECACA',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 13,
    color: '#B91C1C',
    fontWeight: '500',
  },
  errorDismiss: {
    fontSize: 20,
    color: '#EF4444',
    paddingLeft: 12,
  },
  feedContent: {
    padding: 16,
    paddingBottom: 28,
    gap: 16,
  },
  feedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  feedTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#111827',
  },
  feedCount: {
    fontSize: 13,
    color: '#9CA3AF',
    fontWeight: '500',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#F3F4F6',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
  },
  photoContainer: {
    width: '100%',
    height: 320,
    position: 'relative',
    backgroundColor: '#FDF2F8',
  },
  photo: {
    width: '100%',
    height: '100%',
  },
  photoFallback: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoInitials: {
    fontSize: 56,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  badge: {
    position: 'absolute',
    top: 14,
    left: 14,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  cardBody: {
    padding: 16,
    gap: 10,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  nameText: {
    flex: 1,
    fontSize: 20,
    fontWeight: '800',
    color: '#111827',
  },
  cityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    maxWidth: '42%',
  },
  cityText: {
    fontSize: 13,
    color: '#6B7280',
    fontWeight: '500',
  },
  bioText: {
    fontSize: 14,
    lineHeight: 20,
    color: '#4B5563',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 6,
  },
  skipButton: {
    flex: 1,
    height: 46,
    borderRadius: 23,
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  skipButtonText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#6B7280',
  },
  matchButton: {
    flex: 1,
    height: 46,
    borderRadius: 23,
    backgroundColor: PRIMARY_PINK,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    shadowColor: PRIMARY_PINK,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 2,
  },
  matchButtonSent: {
    backgroundColor: '#F59E0B',
  },
  matchButtonMatched: {
    backgroundColor: '#10B981',
  },
  matchButtonText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  buttonPressed: {
    opacity: 0.82,
    transform: [{ scale: 0.98 }],
  },
  centerState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 72,
    paddingHorizontal: 24,
    gap: 10,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#111827',
    marginTop: 4,
  },
  emptySubtitle: {
    fontSize: 13,
    color: '#6B7280',
    textAlign: 'center',
  },
  resetButton: {
    marginTop: 8,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: PRIMARY_PINK,
  },
  resetButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  modalCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#FFFFFF',
    borderRadius: 28,
    padding: 24,
    alignItems: 'center',
  },
  modalEyebrow: {
    fontSize: 12,
    fontWeight: '800',
    color: PRIMARY_PINK,
    letterSpacing: 1.5,
    marginBottom: 6,
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#111827',
    textAlign: 'center',
  },
  modalSubtitle: {
    marginTop: 6,
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
    marginBottom: 20,
  },
  modalPrimaryBtn: {
    width: '100%',
    height: 48,
    borderRadius: 24,
    backgroundColor: PRIMARY_PINK,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  modalPrimaryText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  modalSecondaryBtn: {
    width: '100%',
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSecondaryText: {
    color: '#4B5563',
    fontSize: 14,
    fontWeight: '600',
  },
});
