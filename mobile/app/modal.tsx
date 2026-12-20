import { StyleSheet, Text, View } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { PRIMARY_PINK } from '@/lib/types';

export default function NotificationsModal() {
  return (
    <View style={styles.container}>
      <View style={styles.iconCircle}>
        <SymbolView
          name={{
            ios: 'bell.fill',
            android: 'notifications',
            web: 'notifications',
          }}
          size={34}
          tintColor={PRIMARY_PINK}
        />
      </View>
      <Text style={styles.title}>Notifications</Text>
      <Text style={styles.subtitle}>
        Match requests, mutual matches, and message alerts will appear here in Phase 2.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 32,
  },
  iconCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: '#FDF2F8',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: '#111827',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 20,
  },
});
