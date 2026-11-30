import { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { Stack, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import {
  BorderWidths,
  Colors,
  FontSizes,
  FontWeights,
  GlobalStyles,
  Radius,
  Spacing,
} from '../../styles/theme';

type JournalEntry = {
  id: number;
  category: string;
  entry_text: string;
  created_at: string;
};

export default function PastEntriesScreen() {
  const db = useSQLiteContext();
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      setLoading(true);
      setError(null);
      async function loadEntries() {
        try {
          const saved = await db.getAllAsync<JournalEntry>(
            'SELECT id, category, entry_text, created_at FROM JournalEntries ORDER BY created_at DESC, id DESC'
          );
          if (active) setEntries(saved);
        } catch (loadError) {
          console.error('Unable to load journal entries:', loadError);
          if (active) setError('Past entries could not be loaded. Please try again.');
        } finally {
          if (active) setLoading(false);
        }
      }
      void loadEntries();
      return () => { active = false; };
      // Changing retry reloads entries after a failed query.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [db, retry])
  );

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: 'Past entries', headerBackTitle: 'Journaling' }} />
      {loading ? (
        <Text style={styles.message}>Loading entries...</Text>
      ) : error ? (
        <View style={styles.content}>
          <Text accessibilityRole="alert" style={GlobalStyles.error}>{error}</Text>
          <Pressable accessibilityRole="button" onPress={() => setRetry((value) => value + 1)}>
            <Text style={styles.retry}>Try again</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          contentContainerStyle={styles.content}
          data={entries}
          keyExtractor={(item) => String(item.id)}
          ListEmptyComponent={<Text style={styles.message}>You have no saved entries yet.</Text>}
          renderItem={({ item }) => (
            <View style={styles.card}>
              <Text style={styles.category}>{item.category}</Text>
              <Text style={styles.date}>{new Date(item.created_at).toLocaleString()}</Text>
              <Text style={styles.entry}>{item.entry_text}</Text>
            </View>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    backgroundColor: Colors.background,
    flex: 1,
  },
  content: {
    gap: Spacing.md,
    padding: Spacing.md,
  },
  card: {
    backgroundColor: Colors.surface,
    borderColor: Colors.border,
    borderRadius: Radius.lg,
    borderWidth: BorderWidths.thin,
    gap: Spacing.sm,
    padding: Spacing.md,
  },
  category: {
    color: Colors.text,
    fontSize: FontSizes.subtitle,
    fontWeight: FontWeights.semibold,
  },
  date: {
    color: Colors.textSecondary,
    fontSize: FontSizes.small,
  },
  entry: {
    color: Colors.text,
    fontSize: FontSizes.body,
    lineHeight: 24,
  },
  message: {
    color: Colors.textSecondary,
    fontSize: FontSizes.body,
    padding: Spacing.md,
  },
  retry: {
    color: Colors.primary,
    fontSize: FontSizes.body,
    fontWeight: FontWeights.semibold,
  },
});
