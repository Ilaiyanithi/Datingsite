import { StyleSheet, Text, View } from 'react-native';
import { SymbolView } from 'expo-symbols';
import { PRIMARY_PINK } from '@/lib/types';

export default function MatchScreen() {
  return (
    <View style={styles.container}>
      <View style={styles.iconCircle}>
        <SymbolView
          name={{ ios: 'heart.fill', android: 'favorite', web: 'favorite' }}
          size={36}
          tintColor={PRIMARY_PINK}
        />
      </View>
      <Text style={styles.title}>Matches</Text>
      <Text style={styles.subtitle}>
        Discover deck, incoming requests, and your mutual matches are coming in Phase 2.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F9FAFB',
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
