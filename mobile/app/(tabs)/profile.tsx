import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SymbolView } from 'expo-symbols';
import { useAuth } from '@/lib/AuthContext';
import { supabase } from '@/lib/supabase';
import {
  getAvatarColor,
  getInitials,
  PRIMARY_PINK,
  STATUS_BADGE_COLORS,
} from '@/lib/types';

export default function ProfileScreen() {
  const { user, profile } = useAuth();
  const [loggingOut, setLoggingOut] = useState(false);

  const displayName = profile?.name || user?.email?.split('@')[0] || 'User';
  const badge = profile?.relationship_status
    ? STATUS_BADGE_COLORS[profile.relationship_status]
    : null;

  async function handleLogout() {
    setLoggingOut(true);
    try {
      const { error } = await supabase.auth.signOut();
      if (error) {
        Alert.alert('Logout failed', error.message);
      }
      // AuthProvider + root _layout.tsx automatically redirect to /(auth)/login
    } catch (e) {
      Alert.alert('Logout failed', (e as Error).message || 'Please try again.');
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <View style={styles.avatarWrap}>
          {profile?.avatar_url ? (
            <Image
              source={{ uri: profile.avatar_url }}
              style={styles.avatar}
              resizeMode="cover"
            />
          ) : (
            <View
              style={[
                styles.avatarFallback,
                { backgroundColor: getAvatarColor(displayName) },
              ]}
            >
              <Text style={styles.avatarInitials}>{getInitials(displayName)}</Text>
            </View>
          )}
        </View>

        <Text style={styles.name}>
          {profile?.name ? `${profile.name}, ${profile.age}` : displayName}
        </Text>

        {profile?.city ? (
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
            <Text style={styles.cityText}>{profile.city}</Text>
          </View>
        ) : null}

        {badge && profile?.relationship_status ? (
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
        ) : null}

        {profile?.bio ? <Text style={styles.bio}>{profile.bio}</Text> : null}

        {user?.email ? <Text style={styles.email}>{user.email}</Text> : null}

        <Pressable
          onPress={handleLogout}
          disabled={loggingOut}
          style={({ pressed }) => [
            styles.logoutButton,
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

      <Text style={styles.hint}>Profile editing is coming in Phase 2.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
    padding: 20,
    justifyContent: 'center',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#F3F4F6',
    padding: 24,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 2,
  },
  avatarWrap: {
    width: 96,
    height: 96,
    borderRadius: 48,
    overflow: 'hidden',
    borderWidth: 3,
    borderColor: '#FCE7F3',
    marginBottom: 14,
  },
  avatar: {
    width: '100%',
    height: '100%',
  },
  avatarFallback: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    color: '#FFFFFF',
    fontSize: 32,
    fontWeight: '800',
  },
  name: {
    fontSize: 22,
    fontWeight: '800',
    color: '#111827',
  },
  cityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  cityText: {
    fontSize: 14,
    color: '#6B7280',
  },
  badge: {
    marginTop: 10,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  bio: {
    marginTop: 14,
    fontSize: 14,
    color: '#4B5563',
    textAlign: 'center',
    lineHeight: 20,
  },
  email: {
    marginTop: 10,
    fontSize: 12,
    color: '#9CA3AF',
  },
  logoutButton: {
    marginTop: 22,
    width: '100%',
    height: 48,
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: '#FBCFE8',
    backgroundColor: '#FDF2F8',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  logoutText: {
    color: PRIMARY_PINK,
    fontSize: 15,
    fontWeight: '700',
  },
  hint: {
    marginTop: 16,
    textAlign: 'center',
    fontSize: 12,
    color: '#9CA3AF',
  },
});
