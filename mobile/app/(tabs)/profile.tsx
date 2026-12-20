import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { SymbolView } from 'expo-symbols';
import { useAuth } from '@/lib/AuthContext';
import { supabase } from '@/lib/supabase';
import {
  getAvatarColor,
  getInitials,
  PRIMARY_PINK,
  RELATIONSHIP_STATUSES,
  type RelationshipStatus,
} from '@/lib/types';

export default function ProfileScreen() {
  const { user, profile, refreshProfile } = useAuth();

  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [city, setCity] = useState('');
  const [bio, setBio] = useState('');
  const [status, setStatus] = useState<RelationshipStatus | ''>('');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

  const [saving, setSaving] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [message, setMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    if (profile) {
      setName(profile.name ?? '');
      setAge(profile.age != null ? String(profile.age) : '');
      setCity(profile.city ?? '');
      setBio(profile.bio ?? '');
      setStatus(profile.relationship_status ?? '');
      setAvatarUrl(profile.avatar_url ?? null);
    } else if (user?.email) {
      setName(user.email.split('@')[0] ?? '');
    }
  }, [profile, user?.email]);

  async function handlePickAvatar() {
    setMessage(null);
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(
        'Permission needed',
        'Allow photo library access to upload a profile picture.'
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.45,
      base64: true,
    });

    if (result.canceled || !result.assets?.[0]) return;
    const asset = result.assets[0];
    if (asset.base64) {
      const mime = asset.mimeType || 'image/jpeg';
      setAvatarUrl(`data:${mime};base64,${asset.base64}`);
    } else if (asset.uri) {
      setAvatarUrl(asset.uri);
    }
  }

  async function handleSave() {
    if (!user?.id) return;
    setMessage(null);

    const ageNum = Number(age);
    if (!name.trim()) {
      setMessage({ type: 'error', text: 'Name is required.' });
      return;
    }
    if (!age || Number.isNaN(ageNum) || ageNum < 18 || ageNum > 99) {
      setMessage({ type: 'error', text: 'Enter a valid age between 18 and 99.' });
      return;
    }
    if (!city.trim()) {
      setMessage({ type: 'error', text: 'City is required.' });
      return;
    }
    if (!status) {
      setMessage({ type: 'error', text: 'Please select a relationship status.' });
      return;
    }

    setSaving(true);
    try {
      const { error } = await supabase.from('profiles').upsert(
        {
          id: user.id,
          name: name.trim(),
          age: ageNum,
          city: city.trim(),
          bio: bio.trim(),
          relationship_status: status,
          avatar_url: avatarUrl ?? null,
        },
        { onConflict: 'id' }
      );

      if (error) {
        setMessage({ type: 'error', text: error.message });
      } else {
        await refreshProfile();
        setMessage({ type: 'success', text: 'Profile saved successfully!' });
      }
    } catch (e) {
      setMessage({
        type: 'error',
        text: (e as Error).message || 'Could not save profile.',
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleLogout() {
    setLoggingOut(true);
    try {
      const { error } = await supabase.auth.signOut();
      if (error) Alert.alert('Logout failed', error.message);
    } catch (e) {
      Alert.alert('Logout failed', (e as Error).message || 'Please try again.');
    } finally {
      setLoggingOut(false);
    }
  }

  const displayName = name || user?.email?.split('@')[0] || '?';

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <Text style={styles.title}>Your Profile</Text>
          <Text style={styles.subtitle}>
            Keep your info fresh — better profile, better matches.
          </Text>
        </View>

        <View style={styles.card}>
          {/* Gradient-style banner + Avatar picker */}
          <View style={styles.banner} />
          <View style={styles.avatarSection}>
            <Pressable
              onPress={() => void handlePickAvatar()}
              style={styles.avatarWrap}
              accessibilityLabel="Upload profile photo"
            >
              {avatarUrl ? (
                <Image
                  source={{ uri: avatarUrl }}
                  style={styles.avatar}
                  resizeMode="cover"
                />
              ) : (
                <View
                  style={[
                    styles.avatar,
                    styles.avatarFallback,
                    { backgroundColor: getAvatarColor(displayName) },
                  ]}
                >
                  <Text style={styles.initials}>{getInitials(displayName)}</Text>
                </View>
              )}
              <View style={styles.cameraBadge}>
                <SymbolView
                  name={{
                    ios: 'camera.fill',
                    android: 'photo_camera',
                    web: 'photo_camera',
                  }}
                  size={15}
                  tintColor="#FFFFFF"
                />
              </View>
            </Pressable>
            <Text style={styles.photoHint}>Tap photo to upload or change</Text>
            {user?.email ? <Text style={styles.email}>{user.email}</Text> : null}
          </View>

          <View style={styles.form}>
            <View style={styles.field}>
              <Text style={styles.label}>Full Name</Text>
              <TextInput
                style={styles.input}
                placeholder="Your full name"
                placeholderTextColor="#9CA3AF"
                value={name}
                onChangeText={setName}
              />
            </View>

            <View style={styles.row}>
              <View style={[styles.field, { flex: 1 }]}>
                <Text style={styles.label}>Age</Text>
                <TextInput
                  style={styles.input}
                  placeholder="25"
                  placeholderTextColor="#9CA3AF"
                  keyboardType="number-pad"
                  maxLength={2}
                  value={age}
                  onChangeText={(t) => setAge(t.replace(/\D/g, ''))}
                />
              </View>
              <View style={[styles.field, { flex: 2 }]}>
                <Text style={styles.label}>City</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Bengaluru, Mumbai..."
                  placeholderTextColor="#9CA3AF"
                  value={city}
                  onChangeText={setCity}
                />
              </View>
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Relationship Status</Text>
              <View style={styles.chipsWrap}>
                {RELATIONSHIP_STATUSES.map((opt) => {
                  const selected = status === opt;
                  return (
                    <Pressable
                      key={opt}
                      onPress={() => setStatus(opt)}
                      style={[styles.chip, selected && styles.chipSelected]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          selected && styles.chipTextSelected,
                        ]}
                      >
                        {opt}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={styles.field}>
              <View style={styles.labelRow}>
                <Text style={styles.label}>Bio</Text>
                <Text style={styles.counter}>{bio.length}/160</Text>
              </View>
              <TextInput
                style={styles.textArea}
                placeholder="Tell people what makes you you..."
                placeholderTextColor="#9CA3AF"
                multiline
                maxLength={160}
                value={bio}
                onChangeText={setBio}
              />
            </View>

            {message ? (
              <View
                style={[
                  styles.msgBox,
                  message.type === 'success' ? styles.msgSuccess : styles.msgError,
                ]}
              >
                <Text
                  style={[
                    styles.msgText,
                    {
                      color:
                        message.type === 'success' ? '#15803D' : '#BE123C',
                    },
                  ]}
                >
                  {message.text}
                </Text>
              </View>
            ) : null}

            <Pressable
              onPress={() => void handleSave()}
              disabled={saving}
              style={({ pressed }) => [
                styles.saveBtn,
                (pressed || saving) && { opacity: 0.85 },
              ]}
            >
              {saving ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.saveBtnText}>Save Changes</Text>
              )}
            </Pressable>

            <Pressable
              onPress={() => void handleLogout()}
              disabled={loggingOut}
              style={({ pressed }) => [
                styles.logoutBtn,
                (pressed || loggingOut) && { opacity: 0.8 },
              ]}
            >
              {loggingOut ? (
                <ActivityIndicator size="small" color={PRIMARY_PINK} />
              ) : (
                <>
                  <SymbolView
                    name={{
                      ios: 'rectangle.portrait.and.arrow.right',
                      android: 'logout',
                      web: 'logout',
                    }}
                    size={18}
                    tintColor={PRIMARY_PINK}
                  />
                  <Text style={styles.logoutText}>Log out</Text>
                </>
              )}
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flex: 1, backgroundColor: '#F9FAFB' },
  content: { padding: 16, paddingBottom: 36 },
  header: { marginBottom: 14 },
  title: { fontSize: 24, fontWeight: '800', color: '#111827' },
  subtitle: { fontSize: 13, color: '#6B7280', marginTop: 2 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#F3F4F6',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 2,
  },
  banner: {
    height: 100,
    backgroundColor: PRIMARY_PINK,
  },
  avatarSection: {
    alignItems: 'center',
    marginTop: -48,
    paddingHorizontal: 16,
  },
  avatarWrap: {
    position: 'relative',
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 4,
    borderColor: '#FFFFFF',
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 3,
  },
  avatar: { width: '100%', height: '100%', borderRadius: 44 },
  avatarFallback: { alignItems: 'center', justifyContent: 'center' },
  initials: { color: '#FFFFFF', fontSize: 30, fontWeight: '800' },
  cameraBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: PRIMARY_PINK,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoHint: { marginTop: 8, fontSize: 12, color: '#6B7280', fontWeight: '500' },
  email: { marginTop: 2, fontSize: 12, color: '#9CA3AF' },
  form: { padding: 20, gap: 14 },
  row: { flexDirection: 'row', gap: 12 },
  field: { gap: 6 },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between' },
  label: { fontSize: 13, fontWeight: '600', color: '#374151' },
  counter: { fontSize: 11, color: '#9CA3AF' },
  input: {
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: '#F9FAFB',
    paddingHorizontal: 14,
    fontSize: 14,
    color: '#111827',
  },
  textArea: {
    minHeight: 88,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: '#F9FAFB',
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    color: '#111827',
    textAlignVertical: 'top',
  },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: '#FFFFFF',
  },
  chipSelected: { backgroundColor: '#FDF2F8', borderColor: PRIMARY_PINK },
  chipText: { fontSize: 12, fontWeight: '600', color: '#4B5563' },
  chipTextSelected: { color: PRIMARY_PINK },
  msgBox: {
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
  },
  msgSuccess: { backgroundColor: '#F0FDF4', borderColor: '#BBF7D0' },
  msgError: { backgroundColor: '#FFF1F2', borderColor: '#FECDD3' },
  msgText: { fontSize: 13, fontWeight: '600' },
  saveBtn: {
    height: 50,
    borderRadius: 25,
    backgroundColor: PRIMARY_PINK,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  saveBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  logoutBtn: {
    height: 46,
    borderRadius: 23,
    borderWidth: 1.5,
    borderColor: '#FBCFE8',
    backgroundColor: '#FDF2F8',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  logoutText: { color: PRIMARY_PINK, fontSize: 14, fontWeight: '700' },
});
