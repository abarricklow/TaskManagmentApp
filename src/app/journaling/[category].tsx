
import { useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import GrowthSuccess from '../../components/GrowthSuccess';
import { ACTIVITY_GROWTH_POINTS, applyPlantGrowth, type GrowthResult } from '../../db/plant-growth';
import {
  BorderWidths,
  Colors,
  FontSizes,
  FontWeights,
  GlobalStyles,
  Radius,
  Spacing,
} from '../../styles/theme';

const JOURNAL_PROMPTS: Record<string, { title: string; prompt: string }> = {
  feelings: {
    title: 'Feelings',
    prompt: 'How are you feeling today? What has been on your mind lately?',
  },
  'day-debrief': {
    title: 'Day Debrief',
    prompt: 'What happened today? What went well? What would you like to change?',
  },
  dreams: {
    title: 'Dreams',
    prompt: 'What are you dreaming about?',
  },
  random: {
    title: 'Random',
    prompt: 'Write about anything and everything.',
  },
};

export default function JournalEntryScreen() {
  const db = useSQLiteContext();
  const { category } = useLocalSearchParams<{ category: string }>();
  const [entry, setEntry] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successGrowth, setSuccessGrowth] = useState<GrowthResult | null>(null);
  const savingRef = useRef(false);

  const journal = JOURNAL_PROMPTS[category] ?? JOURNAL_PROMPTS.random;

  async function saveEntry() {
    if (!entry.trim() || savingRef.current) return;

    savingRef.current = true;
    setIsSaving(true);
    setError(null);
    try {
      let growth: GrowthResult | undefined;
      await db.withTransactionAsync(async () => {
        await db.runAsync(
          'INSERT INTO JournalEntries (category, entry_text, created_at) VALUES (?, ?, ?)',
          journal.title,
          entry,
          new Date().toISOString()
        );
        growth = await applyPlantGrowth(db, ACTIVITY_GROWTH_POINTS);
      });
      if (growth === undefined) throw new Error('Plant growth was not saved.');
      setSuccessGrowth(growth);
    } catch (saveError) {
      console.error('Unable to save journal entry:', saveError);
      setError('Your entry could not be saved. Please try again.');
      savingRef.current = false;
      setIsSaving(false);
      return;
    }
  }

  if (successGrowth !== null) {
    return <GrowthSuccess growth={successGrowth} onDone={() => router.replace('/journaling/past-entries')} />;
  }

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Stack.Screen
        options={{
          title: journal.title,
          headerBackTitle: 'Journaling',
        }}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.heading}>{journal.title}</Text>

        <View style={styles.promptCard}>
          <Text style={styles.promptLabel}>A little inspiration</Text>
          <Text style={styles.promptText}>{journal.prompt}</Text>
        </View>

        <Text style={styles.inputLabel}>Your thoughts</Text>

        <TextInput
          accessibilityLabel={`${journal.title} journal entry`}
          multiline
          editable={!isSaving}
          placeholder="Start writing here..."
          placeholderTextColor={Colors.textSecondary}
          value={entry}
          onChangeText={setEntry}
          style={styles.textInput}
          textAlignVertical="top"
        />

        <Text style={styles.characterCount}>
          {entry.length} characters
        </Text>

        {error && <Text accessibilityRole="alert" style={GlobalStyles.error}>{error}</Text>}
        <Pressable
          accessibilityRole="button"
          disabled={!entry.trim() || isSaving}
          onPress={saveEntry}
          style={({ pressed }) => [
            GlobalStyles.submitButton,
            (pressed || !entry.trim() || isSaving) && GlobalStyles.pressed,
          ]}
        >
          <Text style={GlobalStyles.submitLabel}>{isSaving ? 'Saving...' : 'Save entry'}</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    backgroundColor: Colors.background,
    flex: 1,
  },
  content: {
    flexGrow: 1,
    gap: Spacing.md,
    padding: Spacing.md,
  },
  heading: {
    color: Colors.text,
    fontSize: FontSizes.heading,
    fontWeight: FontWeights.bold,
  },
  description: {
    color: Colors.textSecondary,
    fontSize: FontSizes.body,
  },
  promptCard: {
    backgroundColor: Colors.surfaceTint,
    borderRadius: Radius.lg,
    gap: Spacing.sm,
    padding: Spacing.md,
  },
  promptLabel: {
    color: Colors.primary,
    fontSize: FontSizes.small,
    fontWeight: FontWeights.semibold,
  },
  promptText: {
    color: Colors.text,
    fontSize: FontSizes.body,
    lineHeight: 24,
  },
  inputLabel: {
    color: Colors.text,
    fontSize: FontSizes.subtitle,
    fontWeight: FontWeights.semibold,
  },
  textInput: {
    backgroundColor: Colors.surface,
    borderColor: Colors.border,
    borderRadius: Radius.lg,
    borderWidth: BorderWidths.thin,
    color: Colors.text,
    flex: 1,
    fontSize: FontSizes.body,
    lineHeight: 24,
    minHeight: 280,
    padding: Spacing.md,
  },
  characterCount: {
    color: Colors.textSecondary,
    fontSize: FontSizes.small,
    textAlign: 'right',
  },
});
