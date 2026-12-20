import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useAuth } from '@/lib/AuthContext';
import { acceptMatchRequest, runMatchFlow } from '@/lib/matchFlow';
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

type TabId = 'discover' | 'requests' | 'matches';

interface MatchRequest {
  matchId: string;
  profile: Profile;
}

interface MutualMatch {
  matchId: string;
  profile: Profile;
}

function AvatarImage({
  profile,
  style,
  initialsSize = 24,
}: {
  profile: Profile;
  style: object;
  initialsSize?: number;
}) {
  if (profile.avatar_url) {
    return (
      <Image
        source={{ uri: profile.avatar_url }}
        style={style}
        resizeMode="cover"
      />
    );
  }
  return (
    <View
      style={[
        style,
        {
          backgroundColor: getAvatarColor(profile.name),
          alignItems: 'center',
          justifyContent: 'center',
        },
      ]}
    >
      <Text
        style={{ color: '#FFFFFF', fontWeight: '800', fontSize: initialsSize }}
      >
        {getInitials(profile.name)}
      </Text>
    </View>
  );
}

export default function MatchScreen() {
  const { user, profile: myProfile } = useAuth();
  const router = useRouter();
  const params = useLocalSearchParams<{ tab?: string }>();

  const [tab, setTab] = useState<TabId>('discover');
  const [filter, setFilter] = useState<RelFilter>('All');
  const [deck, setDeck] = useState<Profile[]>([]);
  const [requests, setRequests] = useState<MatchRequest[]>([]);
  const [matches, setMatches] = useState<MutualMatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [acting, setActing] = useState(false);
  const [popup, setPopup] = useState<{ profile: Profile; matchId: string } | null>(
    null
  );

  useEffect(() => {
    if (params.tab === 'requests' || params.tab === 'matches') {
      setTab(params.tab);
    }
  }, [params.tab]);

  const loadAll = useCallback(async (uid: string, isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      const [
        { data: matchedRows },
        { data: allProfiles },
        { data: sentRows },
        { data: receivedRows },
      ] = await Promise.all([
        supabase
          .from('matches')
          .select('id,sender_id,receiver_id,status,created_at')
          .eq('status', 'matched')
          .or(`sender_id.eq.${uid},receiver_id.eq.${uid}`)
          .order('created_at', { ascending: true })
          .order('id', { ascending: true }),
        supabase
          .from('profiles')
          .select('id,name,age,city,relationship_status,bio,avatar_url')
          .neq('id', uid),
        supabase
          .from('matches')
          .select('id,sender_id,receiver_id,status,created_at')
          .eq('sender_id', uid)
          .order('created_at', { ascending: true })
          .order('id', { ascending: true }),
        supabase
          .from('matches')
          .select('id,sender_id,receiver_id,status,created_at')
          .eq('receiver_id', uid)
          .order('created_at', { ascending: true })
          .order('id', { ascending: true }),
      ]);

      const profiles = (allProfiles as Profile[]) ?? [];
      const profileMap = new Map(profiles.map((p) => [p.id, p]));

      const matchedIds = new Map<string, string>();
      for (const row of matchedRows ?? []) {
        const otherId = row.sender_id === uid ? row.receiver_id : row.sender_id;
        if (otherId && !matchedIds.has(otherId as string)) {
          matchedIds.set(otherId as string, row.id as string);
        }
      }

      const sentToIds = new Set(
        (sentRows ?? []).map((r) => r.receiver_id as string)
      );

      const pendingFromIds = new Map<string, string>();
      (receivedRows ?? [])
        .filter((r) => r.status === 'pending')
        .forEach((r) => {
          const sid = r.sender_id as string;
          if (!pendingFromIds.has(sid)) {
            pendingFromIds.set(sid, r.id as string);
          }
        });

      setDeck(
        profiles.filter(
          (p) =>
            !matchedIds.has(p.id) &&
            !sentToIds.has(p.id) &&
            !pendingFromIds.has(p.id)
        )
      );

      const reqs: MatchRequest[] = [];
      for (const [sid, mid] of pendingFromIds) {
        if (matchedIds.has(sid)) continue;
        const prof = profileMap.get(sid);
        if (prof) reqs.push({ matchId: mid, profile: prof });
      }
      setRequests(reqs);

      const mms: MutualMatch[] = [];
      for (const [pid, mid] of matchedIds) {
        const prof = profileMap.get(pid);
        if (prof) mms.push({ matchId: mid, profile: prof });
      }
      setMatches(mms);
    } catch (e) {
      Alert.alert('Error', (e as Error).message || 'Could not load matches.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (user?.id) {
      void loadAll(user.id);
    }
  }, [user?.id, loadAll]);

  const filteredDeck =
    filter === 'All' ? deck : deck.filter((p) => p.relationship_status === filter);
  const currentCard = filteredDeck[0] ?? null;

  async function handleDiscoverMatch(target: Profile) {
    if (!user?.id || acting) return;
    setActing(true);
    try {
      const result = await runMatchFlow(
        user.id,
        myProfile?.name ?? 'Someone',
        target.id,
        target.name
      );
      setDeck((prev) => prev.filter((p) => p.id !== target.id));
      if (result.case === 'mutual') {
        setMatches((prev) =>
          prev.some((m) => m.profile.id === target.id)
            ? prev
            : [...prev, { matchId: result.matchId, profile: target }]
        );
        setPopup({ profile: target, matchId: result.matchId });
      }
    } catch (e) {
      Alert.alert('Error', (e as Error).message);
    } finally {
      setActing(false);
    }
  }

  function handleDiscoverSkip(targetId: string) {
    setDeck((prev) => prev.filter((p) => p.id !== targetId));
  }

  async function handleAccept(req: MatchRequest) {
    if (!user?.id) return;
    try {
      const matchId = await acceptMatchRequest(
        req.matchId,
        user.id,
        myProfile?.name ?? 'Someone',
        req.profile.id,
        req.profile.name
      );
      setRequests((prev) =>
        prev.filter((r) => r.matchId !== req.matchId && r.profile.id !== req.profile.id)
      );
      setDeck((prev) => prev.filter((p) => p.id !== req.profile.id));
      setMatches((prev) =>
        prev.some((m) => m.profile.id === req.profile.id)
          ? prev
          : [...prev, { matchId, profile: req.profile }]
      );
      setPopup({ profile: req.profile, matchId });
    } catch (e) {
      Alert.alert('Error', (e as Error).message);
    }
  }

  async function handleDecline(req: MatchRequest) {
    const { error } = await supabase
      .from('matches')
      .update({ status: 'declined' })
      .eq('id', req.matchId);
    if (error) {
      Alert.alert('Decline failed', error.message);
      return;
    }
    setRequests((prev) => prev.filter((r) => r.matchId !== req.matchId));
  }

  const TABS: { id: TabId; label: string; count?: number }[] = [
    { id: 'discover', label: 'Discover' },
    { id: 'requests', label: 'Requests', count: requests.length },
    { id: 'matches', label: 'Matches', count: matches.length },
  ];

  return (
    <View style={styles.container}>
      {/* 3-tab segmented control */}
      <View style={styles.tabsOuter}>
        <View style={styles.tabsBar}>
          {TABS.map((t) => {
            const active = tab === t.id;
            return (
              <Pressable
                key={t.id}
                onPress={() => setTab(t.id)}
                style={[styles.tabPill, active && styles.tabPillActive]}
              >
                <Text
                  style={[styles.tabPillText, active && styles.tabPillTextActive]}
                >
                  {t.label}
                </Text>
                {t.count && t.count > 0 ? (
                  <View style={styles.tabBadge}>
                    <Text style={styles.tabBadgeText}>{t.count}</Text>
                  </View>
                ) : null}
              </Pressable>
            );
          })}
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            tintColor={PRIMARY_PINK}
            colors={[PRIMARY_PINK]}
            onRefresh={() => {
              if (user?.id) void loadAll(user.id, true);
            }}
          />
        }
      >
        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={PRIMARY_PINK} />
          </View>
        ) : tab === 'discover' ? (
          <>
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
                    <Text
                      style={[styles.chipText, active && styles.chipTextActive]}
                    >
                      {opt}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {currentCard ? (
              <View style={styles.deckCard}>
                <Pressable
                  onPress={() => router.push(`/profile/${currentCard.id}`)}
                  style={styles.deckPhotoWrap}
                >
                  <AvatarImage
                    profile={currentCard}
                    style={styles.deckPhoto}
                    initialsSize={56}
                  />
                  <View
                    style={[
                      styles.deckBadge,
                      {
                        backgroundColor:
                          STATUS_BADGE_COLORS[currentCard.relationship_status].bg,
                        borderColor:
                          STATUS_BADGE_COLORS[currentCard.relationship_status].border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.deckBadgeText,
                        {
                          color:
                            STATUS_BADGE_COLORS[currentCard.relationship_status].text,
                        },
                      ]}
                    >
                      {currentCard.relationship_status}
                    </Text>
                  </View>
                  <View style={styles.deckCountPill}>
                    <Text style={styles.deckCountText}>
                      1 / {filteredDeck.length}
                    </Text>
                  </View>
                </Pressable>

                <View style={styles.deckBody}>
                  <Text style={styles.deckName}>
                    {currentCard.name}, {currentCard.age}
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
                    <Text style={styles.cityText}>{currentCard.city}</Text>
                  </View>
                  {currentCard.bio ? (
                    <Text style={styles.deckBio}>{currentCard.bio}</Text>
                  ) : null}

                  <View style={styles.actionsRow}>
                    <Pressable
                      onPress={() => handleDiscoverSkip(currentCard.id)}
                      disabled={acting}
                      style={({ pressed }) => [
                        styles.skipBtn,
                        pressed && { opacity: 0.8 },
                      ]}
                    >
                      <SymbolView
                        name={{ ios: 'xmark', android: 'close', web: 'close' }}
                        size={18}
                        tintColor="#6B7280"
                      />
                      <Text style={styles.skipBtnText}>Skip</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => void handleDiscoverMatch(currentCard)}
                      disabled={acting}
                      style={({ pressed }) => [
                        styles.matchBtn,
                        pressed && { opacity: 0.85 },
                      ]}
                    >
                      {acting ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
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
                          <Text style={styles.matchBtnText}>Match</Text>
                        </>
                      )}
                    </Pressable>
                  </View>
                </View>
              </View>
            ) : (
              <View style={styles.center}>
                <Text style={styles.emptyTitle}>You&apos;ve seen everyone!</Text>
                <Text style={styles.emptySub}>
                  Pull down to refresh or try another filter.
                </Text>
                {filter !== 'All' ? (
                  <Pressable
                    onPress={() => setFilter('All')}
                    style={styles.resetBtn}
                  >
                    <Text style={styles.resetBtnText}>Show All</Text>
                  </Pressable>
                ) : null}
              </View>
            )}
          </>
        ) : tab === 'requests' ? (
          requests.length === 0 ? (
            <View style={styles.center}>
              <Text style={styles.emptyTitle}>No pending requests</Text>
              <Text style={styles.emptySub}>
                When someone likes you, it will appear here.
              </Text>
            </View>
          ) : (
            <View style={styles.listGap}>
              {requests.map((req) => {
                const b = STATUS_BADGE_COLORS[req.profile.relationship_status];
                return (
                  <View key={req.matchId} style={styles.reqCard}>
                    <Pressable
                      onPress={() => router.push(`/profile/${req.profile.id}`)}
                      style={styles.reqProfileTouch}
                    >
                      <AvatarImage
                        profile={req.profile}
                        style={styles.reqAvatar}
                        initialsSize={20}
                      />
                      <View style={styles.reqInfo}>
                        <Text style={styles.reqName} numberOfLines={1}>
                          {req.profile.name}, {req.profile.age}
                        </Text>
                        <Text style={styles.cityText} numberOfLines={1}>
                          {req.profile.city}
                        </Text>
                        <View
                          style={[
                            styles.smallBadge,
                            { backgroundColor: b.bg, borderColor: b.border },
                          ]}
                        >
                          <Text style={[styles.smallBadgeText, { color: b.text }]}>
                            {req.profile.relationship_status}
                          </Text>
                        </View>
                      </View>
                    </Pressable>
                    <View style={styles.reqActions}>
                      <Pressable
                        onPress={() => void handleAccept(req)}
                        style={styles.acceptBtn}
                      >
                        <Text style={styles.acceptBtnText}>Accept</Text>
                      </Pressable>
                      <Pressable
                        onPress={() => void handleDecline(req)}
                        style={styles.declineBtn}
                      >
                        <Text style={styles.declineBtnText}>Decline</Text>
                      </Pressable>
                    </View>
                  </View>
                );
              })}
            </View>
          )
        ) : matches.length === 0 ? (
          <View style={styles.center}>
            <Text style={styles.emptyTitle}>No mutual matches yet</Text>
            <Text style={styles.emptySub}>
              Keep discovering to find your next spark!
            </Text>
          </View>
        ) : (
          <View style={styles.grid}>
            {matches.map((m) => {
              const b = STATUS_BADGE_COLORS[m.profile.relationship_status];
              return (
                <View key={m.matchId} style={styles.gridCard}>
                  <Pressable
                    onPress={() => router.push(`/profile/${m.profile.id}`)}
                    style={styles.gridPhotoWrap}
                  >
                    <AvatarImage
                      profile={m.profile}
                      style={styles.gridPhoto}
                      initialsSize={26}
                    />
                    <View
                      style={[
                        styles.gridBadge,
                        { backgroundColor: b.bg, borderColor: b.border },
                      ]}
                    >
                      <Text style={[styles.gridBadgeText, { color: b.text }]}>
                        {m.profile.relationship_status}
                      </Text>
                    </View>
                  </Pressable>
                  <View style={styles.gridBody}>
                    <Pressable
                      onPress={() => router.push(`/profile/${m.profile.id}`)}
                    >
                      <Text style={styles.gridName} numberOfLines={1}>
                        {m.profile.name}, {m.profile.age}
                      </Text>
                      <Text style={styles.cityText} numberOfLines={1}>
                        {m.profile.city}
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => router.push(`/chat/${m.matchId}`)}
                      style={styles.gridMsgBtn}
                    >
                      <SymbolView
                        name={{
                          ios: 'bubble.left.fill',
                          android: 'chat_bubble',
                          web: 'chat_bubble',
                        }}
                        size={14}
                        tintColor="#FFFFFF"
                      />
                      <Text style={styles.gridMsgBtnText}>Message</Text>
                    </Pressable>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Mutual Match Popup */}
      <Modal
        visible={Boolean(popup)}
        transparent
        animationType="fade"
        onRequestClose={() => setPopup(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalEyebrow}>IT&apos;S A MATCH!</Text>
            <Text style={styles.modalTitle}>You &amp; {popup?.profile.name}</Text>
            <Text style={styles.modalSub}>
              You both liked each other — say hi now!
            </Text>
            <Pressable
              onPress={() => {
                const mid = popup?.matchId;
                setPopup(null);
                if (mid) router.push(`/chat/${mid}`);
              }}
              style={styles.modalPrimaryBtn}
            >
              <Text style={styles.modalPrimaryText}>Send Message</Text>
            </Pressable>
            <Pressable
              onPress={() => setPopup(null)}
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
  container: { flex: 1, backgroundColor: '#F9FAFB' },
  tabsOuter: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  tabsBar: {
    flexDirection: 'row',
    backgroundColor: '#F3F4F6',
    borderRadius: 999,
    padding: 4,
    gap: 4,
  },
  tabPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 8,
    borderRadius: 999,
  },
  tabPillActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
    elevation: 1,
  },
  tabPillText: { fontSize: 13, fontWeight: '600', color: '#6B7280' },
  tabPillTextActive: { color: PRIMARY_PINK },
  tabBadge: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: PRIMARY_PINK,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabBadgeText: { color: '#FFFFFF', fontSize: 10, fontWeight: '700' },
  content: { padding: 16, paddingBottom: 28, flexGrow: 1 },
  chipsScroll: { marginHorizontal: -16, marginBottom: 14 },
  chipsContent: { paddingHorizontal: 16, gap: 8 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: '#FFFFFF',
  },
  chipActive: { backgroundColor: PRIMARY_PINK, borderColor: PRIMARY_PINK },
  chipText: { fontSize: 12, fontWeight: '600', color: '#4B5563' },
  chipTextActive: { color: '#FFFFFF' },
  deckCard: {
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
  deckPhotoWrap: { width: '100%', height: 340, position: 'relative' },
  deckPhoto: { width: '100%', height: '100%' },
  deckBadge: {
    position: 'absolute',
    top: 14,
    left: 14,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  deckBadgeText: { fontSize: 12, fontWeight: '700' },
  deckCountPill: {
    position: 'absolute',
    top: 14,
    right: 14,
    backgroundColor: 'rgba(0,0,0,0.45)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  deckCountText: { color: '#FFFFFF', fontSize: 12, fontWeight: '600' },
  deckBody: { padding: 16, gap: 8 },
  deckName: { fontSize: 22, fontWeight: '800', color: '#111827' },
  cityRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  cityText: { fontSize: 12, color: '#6B7280' },
  deckBio: { fontSize: 14, color: '#4B5563', lineHeight: 20, marginTop: 2 },
  actionsRow: { flexDirection: 'row', gap: 12, marginTop: 10 },
  skipBtn: {
    flex: 1,
    height: 48,
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  skipBtnText: { fontSize: 15, fontWeight: '700', color: '#6B7280' },
  matchBtn: {
    flex: 1,
    height: 48,
    borderRadius: 24,
    backgroundColor: PRIMARY_PINK,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  matchBtnText: { fontSize: 15, fontWeight: '700', color: '#FFFFFF' },
  listGap: { gap: 12 },
  reqCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#F3F4F6',
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  reqProfileTouch: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  reqAvatar: { width: 60, height: 60, borderRadius: 16 },
  reqInfo: { flex: 1, gap: 3 },
  reqName: { fontSize: 15, fontWeight: '700', color: '#111827' },
  smallBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    borderWidth: 1,
    marginTop: 2,
  },
  smallBadgeText: { fontSize: 10, fontWeight: '700' },
  reqActions: { gap: 6 },
  acceptBtn: {
    backgroundColor: PRIMARY_PINK,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    alignItems: 'center',
  },
  acceptBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  declineBtn: {
    borderWidth: 1,
    borderColor: '#E5E7EB',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    alignItems: 'center',
  },
  declineBtnText: { color: '#6B7280', fontSize: 12, fontWeight: '600' },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 12,
  },
  gridCard: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#F3F4F6',
  },
  gridPhotoWrap: { width: '100%', height: 150, position: 'relative' },
  gridPhoto: { width: '100%', height: '100%' },
  gridBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
  },
  gridBadgeText: { fontSize: 10, fontWeight: '700' },
  gridBody: { padding: 10, gap: 4 },
  gridName: { fontSize: 14, fontWeight: '700', color: '#111827' },
  gridMsgBtn: {
    marginTop: 6,
    height: 34,
    borderRadius: 17,
    backgroundColor: PRIMARY_PINK,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  gridMsgBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 80,
    gap: 8,
  },
  emptyTitle: { fontSize: 17, fontWeight: '700', color: '#111827' },
  emptySub: { fontSize: 13, color: '#6B7280', textAlign: 'center' },
  resetBtn: {
    marginTop: 10,
    backgroundColor: PRIMARY_PINK,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 999,
  },
  resetBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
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
  modalTitle: { fontSize: 22, fontWeight: '800', color: '#111827', textAlign: 'center' },
  modalSub: { fontSize: 14, color: '#6B7280', textAlign: 'center', marginTop: 6, marginBottom: 20 },
  modalPrimaryBtn: {
    width: '100%',
    height: 48,
    borderRadius: 24,
    backgroundColor: PRIMARY_PINK,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  modalPrimaryText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  modalSecondaryBtn: {
    width: '100%',
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSecondaryText: { color: '#4B5563', fontSize: 14, fontWeight: '600' },
});
