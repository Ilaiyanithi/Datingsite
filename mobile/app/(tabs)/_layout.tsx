import { Link, Tabs } from 'expo-router';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { useAuth } from '@/lib/AuthContext';
import { useLiveBadges } from '@/lib/useLiveBadges';
import { getAvatarColor, getInitials, PRIMARY_PINK } from '@/lib/types';

function HeaderWordmarkLogo() {
  return (
    <Image
      source={require('../../assets/images/logo.png')}
      style={styles.headerLogo}
      resizeMode="contain"
      accessibilityLabel="ilaiyaah logo"
    />
  );
}

function RedBadge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <View style={styles.badge}>
      <Text style={styles.badgeText}>{count > 99 ? '99+' : count}</Text>
    </View>
  );
}

function ProfileTabIcon({ focused }: { focused: boolean }) {
  const { profile, user } = useAuth();
  const displayName = profile?.name || user?.email || '?';
  const avatarUrl = profile?.avatar_url;

  return (
    <View
      style={[
        styles.avatarRing,
        focused && { borderColor: PRIMARY_PINK, borderWidth: 2 },
      ]}
    >
      {avatarUrl ? (
        <Image source={{ uri: avatarUrl }} style={styles.avatarImage} />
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
  );
}

export default function TabLayout() {
  const { user } = useAuth();
  const { inboxUnread, notifUnread } = useLiveBadges(user?.id);

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: PRIMARY_PINK,
        tabBarInactiveTintColor: '#9CA3AF',
        tabBarStyle: styles.tabBar,
        tabBarLabelStyle: styles.tabLabel,
        headerStyle: styles.header,
        headerTitleAlign: 'center',
        headerShadowVisible: true,
        headerTitle: () => <HeaderWordmarkLogo />,
        headerRight: () => (
          <Link href="/notifications" asChild>
            <Pressable
              style={({ pressed }) => [
                styles.bellButton,
                pressed && { opacity: 0.6 },
              ]}
              accessibilityLabel="Notifications"
              hitSlop={8}
            >
              <View style={styles.iconWithBadge}>
                <SymbolView
                  name={{
                    ios: 'bell',
                    android: 'notifications',
                    web: 'notifications',
                  }}
                  size={23}
                  tintColor="#374151"
                />
                <RedBadge count={notifUnread} />
              </View>
            </Pressable>
          </Link>
        ),
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, focused }) => (
            <SymbolView
              name={{
                ios: focused ? 'house.fill' : 'house',
                android: 'home',
                web: 'home',
              }}
              size={23}
              tintColor={color}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="match"
        options={{
          title: 'Match',
          tabBarIcon: ({ color, focused }) => (
            <SymbolView
              name={{
                ios: focused ? 'heart.fill' : 'heart',
                android: 'favorite',
                web: 'favorite',
              }}
              size={23}
              tintColor={color}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="inbox"
        options={{
          title: 'Inbox',
          tabBarIcon: ({ color, focused }) => (
            <View style={styles.iconWithBadge}>
              <SymbolView
                name={{
                  ios: focused ? 'bubble.left.fill' : 'bubble.left',
                  android: 'chat_bubble',
                  web: 'chat_bubble',
                }}
                size={22}
                tintColor={color}
              />
              <RedBadge count={inboxUnread} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="search"
        options={{
          title: 'Search',
          tabBarIcon: ({ color }) => (
            <SymbolView
              name={{
                ios: 'magnifyingglass',
                android: 'search',
                web: 'search',
              }}
              size={23}
              tintColor={color}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ focused }) => <ProfileTabIcon focused={focused} />,
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  header: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  headerLogo: {
    height: 32,
    width: 120,
  },
  bellButton: {
    marginRight: 16,
    padding: 6,
    borderRadius: 999,
  },
  iconWithBadge: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: -5,
    right: -8,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#EF4444',
    paddingHorizontal: 3,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
    lineHeight: 11,
  },
  tabBar: {
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
    height: 62,
    paddingBottom: 8,
    paddingTop: 6,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  avatarRing: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImage: {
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
    fontSize: 10,
    fontWeight: '700',
  },
});
