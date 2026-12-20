import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Keyboard,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useAuth } from '@/lib/AuthContext';
import { supabase } from '@/lib/supabase';
import {
  getAvatarColor,
  getInitials,
  PRIMARY_PINK,
  type Profile,
} from '@/lib/types';

interface ChatMessage {
  id: string;
  sender_id: string;
  content: string;
  is_read: boolean;
  created_at: string;
}

function fmtTime(iso: string) {
  return new Date(iso).toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export default function ChatScreen() {
  const { matchId } = useLocalSearchParams<{ matchId: string }>();
  const { user, profile: myProfile } = useAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [otherUser, setOtherUser] = useState<Profile | null>(null);
  const [threadIds, setThreadIds] = useState<string[]>([]);
  const [canonicalMatchId, setCanonicalMatchId] = useState<string>('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  const listRef = useRef<FlatList<ChatMessage>>(null);
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);

  useEffect(() => {
    if (!user?.id || !matchId) return;
    const uid = user.id;
    let active = true;

    async function loadThread() {
      setLoading(true);
      try {
        const { data: matchRow, error } = await supabase
          .from('matches')
          .select('id,sender_id,receiver_id')
          .eq('id', matchId)
          .maybeSingle();

        if (error || !matchRow || !active) {
          setLoading(false);
          return;
        }

        const otherId = (
          matchRow.sender_id === uid ? matchRow.receiver_id : matchRow.sender_id
        ) as string;

        const [{ data: pairRows }, { data: prof }] = await Promise.all([
          supabase
            .from('matches')
            .select('id,created_at')
            .eq('status', 'matched')
            .or(
              `and(sender_id.eq.${uid},receiver_id.eq.${otherId}),and(sender_id.eq.${otherId},receiver_id.eq.${uid})`
            )
            .order('created_at', { ascending: true })
            .order('id', { ascending: true }),
          supabase
            .from('profiles')
            .select('id,name,age,city,relationship_status,bio,avatar_url')
            .eq('id', otherId)
            .maybeSingle(),
        ]);

        if (!active) return;

        const allIds =
          pairRows && pairRows.length > 0
            ? pairRows.map((r) => r.id as string)
            : [matchId];
        setThreadIds(allIds);
        setCanonicalMatchId(allIds[0]);
        if (prof) setOtherUser(prof as Profile);

        const { data: msgRows } = await supabase
          .from('messages')
          .select('id,sender_id,content,is_read,created_at')
          .in('match_id', allIds)
          .order('created_at', { ascending: true });

        if (!active) return;
        setMessages((msgRows as ChatMessage[]) ?? []);

        // Mark unread incoming messages as read
        void supabase
          .from('messages')
          .update({ is_read: true })
          .in('match_id', allIds)
          .neq('sender_id', uid)
          .eq('is_read', false);

        // Subscribe to Realtime INSERT on every row id of the pair
        const suffix = `${allIds[0]}-${Math.random().toString(36).slice(2, 7)}`;
        const ch = supabase.channel(`mobile-chat-${suffix}`);
        for (const tid of allIds) {
          ch.on(
            'postgres_changes',
            {
              event: 'INSERT',
              schema: 'public',
              table: 'messages',
              filter: `match_id=eq.${tid}`,
            },
            (payload) => {
              const newMsg = payload.new as ChatMessage;
              setMessages((prev) => {
                if (prev.some((m) => m.id === newMsg.id)) return prev;
                const optIdx = prev.findIndex(
                  (m) =>
                    m.id.startsWith('temp-') &&
                    m.content === newMsg.content &&
                    m.sender_id === newMsg.sender_id
                );
                if (optIdx !== -1) {
                  const next = [...prev];
                  next[optIdx] = newMsg;
                  return next;
                }
                return [...prev, newMsg];
              });

              if (newMsg.sender_id !== uid) {
                void supabase
                  .from('messages')
                  .update({ is_read: true })
                  .eq('id', newMsg.id);
              }
            }
          );
        }
        ch.subscribe();
        channelRef.current = ch;
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadThread();

    return () => {
      active = false;
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
        channelRef.current = null;
      }
    };
  }, [user?.id, matchId]);

  useEffect(() => {
    const showSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      (e) => {
        setKeyboardHeight(e.endCoordinates.height);
        setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 100);
      }
    );
    const hideSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => setKeyboardHeight(0)
    );
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  useEffect(() => {
    if (messages.length > 0) {
      setTimeout(() => {
        listRef.current?.scrollToEnd({ animated: true });
      }, 60);
    }
  }, [messages.length]);

  function handleSend() {
    const text = draft.trim();
    const uid = user?.id;
    if (!text || !uid || !canonicalMatchId) return;

    // Instant optimistic update — zero lag, never disables input
    const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const optimistic: ChatMessage = {
      id: tempId,
      sender_id: uid,
      content: text,
      is_read: false,
      created_at: new Date().toISOString(),
    };

    setDraft('');
    setMessages((prev) => [...prev, optimistic]);

    supabase
      .from('messages')
      .insert({
        match_id: canonicalMatchId,
        sender_id: uid,
        content: text,
        is_read: false,
      })
      .select('id,sender_id,content,is_read,created_at')
      .single()
      .then(({ data: inserted, error }) => {
        if (error) {
          setMessages((prev) => prev.filter((m) => m.id !== tempId));
          Alert.alert('Message failed', error.message);
          return;
        }
        if (inserted) {
          const real = inserted as ChatMessage;
          setMessages((prev) => {
            if (prev.some((m) => m.id === real.id)) {
              return prev.filter((m) => m.id !== tempId);
            }
            return prev.map((m) => (m.id === tempId ? real : m));
          });
        }
      });

    if (otherUser?.id) {
      void supabase.from('notifications').insert({
        user_id: otherUser.id,
        text: `${myProfile?.name || 'Someone'} sent you a message`,
        is_read: false,
      });
    }
  }

  return (
    <View style={styles.container}>
      <Stack.Screen
        options={{
          headerTitle: () =>
            otherUser ? (
              <Pressable
                onPress={() => router.push(`/profile/${otherUser.id}`)}
                style={styles.headerProfile}
              >
                {otherUser.avatar_url ? (
                  <Image
                    source={{ uri: otherUser.avatar_url }}
                    style={styles.headerAvatar}
                  />
                ) : (
                  <View
                    style={[
                      styles.headerAvatar,
                      styles.headerAvatarFallback,
                      { backgroundColor: getAvatarColor(otherUser.name) },
                    ]}
                  >
                    <Text style={styles.headerInitials}>
                      {getInitials(otherUser.name)}
                    </Text>
                  </View>
                )}
                <View>
                  <Text style={styles.headerName} numberOfLines={1}>
                    {otherUser.name}, {otherUser.age}
                  </Text>
                  <Text style={styles.headerSub} numberOfLines={1}>
                    {otherUser.city}
                  </Text>
                </View>
              </Pressable>
            ) : (
              <Text style={styles.headerName}>Chat</Text>
            ),
        }}
      />

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={PRIMARY_PINK} />
        </View>
      ) : threadIds.length === 0 ? (
        <View style={styles.center}>
          <Text style={styles.emptyTitle}>Conversation not found</Text>
        </View>
      ) : (
        <FlatList
          ref={listRef}
          style={styles.messagesFlex}
          data={messages}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.messagesList}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            <View style={styles.center}>
              <Text style={styles.emptyTitle}>No messages yet</Text>
              <Text style={styles.emptySub}>Be the first to say hello!</Text>
            </View>
          }
          renderItem={({ item }) => {
            const isMe = item.sender_id === user?.id;
            return (
              <View
                style={[
                  styles.bubbleWrap,
                  isMe ? styles.bubbleWrapMe : styles.bubbleWrapThem,
                ]}
              >
                <View
                  style={[
                    styles.bubble,
                    isMe ? styles.bubbleMe : styles.bubbleThem,
                  ]}
                >
                  <Text
                    style={[
                      styles.bubbleText,
                      isMe ? styles.bubbleTextMe : styles.bubbleTextThem,
                    ]}
                  >
                    {item.content}
                  </Text>
                </View>
                <Text
                  style={[styles.timeText, isMe ? styles.timeMe : styles.timeThem]}
                >
                  {fmtTime(item.created_at)}
                </Text>
              </View>
            );
          }}
        />
      )}

      {/* Composer */}
      <View
        style={[
          styles.composer,
          { marginBottom: keyboardHeight > 0 ? keyboardHeight : insets.bottom },
        ]}
      >
        <TextInput
          style={styles.input}
          placeholder={
            otherUser
              ? `Message ${otherUser.name.split(' ')[0]}...`
              : 'Type a message...'
          }
          placeholderTextColor="#9CA3AF"
          value={draft}
          onChangeText={setDraft}
          onSubmitEditing={handleSend}
          returnKeyType="send"
        />
        <Pressable
          onPress={handleSend}
          disabled={!draft.trim()}
          style={({ pressed }) => [
            styles.sendBtn,
            !draft.trim() && styles.sendBtnDisabled,
            pressed && draft.trim() && { opacity: 0.85 },
          ]}
          accessibilityLabel="Send message"
        >
          <SymbolView
            name={{ ios: 'paperplane.fill', android: 'send', web: 'send' }}
            size={18}
            tintColor="#FFFFFF"
          />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F9FAFB' },
  messagesFlex: { flex: 1 },
  headerProfile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerAvatar: { width: 34, height: 34, borderRadius: 17 },
  headerAvatarFallback: { alignItems: 'center', justifyContent: 'center' },
  headerInitials: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  headerName: { fontSize: 15, fontWeight: '700', color: '#111827' },
  headerSub: { fontSize: 11, color: '#6B7280' },
  messagesList: { padding: 16, gap: 10, flexGrow: 1 },
  bubbleWrap: { maxWidth: '80%' },
  bubbleWrapMe: { alignSelf: 'flex-end', alignItems: 'flex-end' },
  bubbleWrapThem: { alignSelf: 'flex-start', alignItems: 'flex-start' },
  bubble: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 18,
  },
  bubbleMe: {
    backgroundColor: PRIMARY_PINK,
    borderBottomRightRadius: 4,
  },
  bubbleThem: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderBottomLeftRadius: 4,
  },
  bubbleText: { fontSize: 15, lineHeight: 20 },
  bubbleTextMe: { color: '#FFFFFF' },
  bubbleTextThem: { color: '#111827' },
  timeText: { fontSize: 10, color: '#9CA3AF', marginTop: 3 },
  timeMe: { textAlign: 'right' },
  timeThem: { textAlign: 'left' },
  composer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  input: {
    flex: 1,
    height: 44,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: PRIMARY_PINK,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    fontSize: 15,
    color: '#111827',
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: PRIMARY_PINK,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: { opacity: 0.45 },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    gap: 6,
  },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: '#111827' },
  emptySub: { fontSize: 13, color: '#6B7280' },
});
