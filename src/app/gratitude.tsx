import { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, Stack } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSQLiteContext } from 'expo-sqlite';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Colors, FontSizes, GlobalStyles, IconSizes, Spacing } from '../styles/theme';
import GrowthSuccess from '../components/GrowthSuccess';
import { awardActivityGrowth, type GrowthResult } from '../db/plant-growth';

type GratitudeStage = 'welcome' | 'entry';

const ENTRY_COUNT = 3;

export default function GratitudeScreen() {
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const [stage, setStage] = useState<GratitudeStage>('welcome');
  const [entryIndex, setEntryIndex] = useState(0);
  const [entry, setEntry] = useState('');
  const [entries, setEntries] = useState<string[]>([]);
  const [successGrowth, setSuccessGrowth] = useState<GrowthResult | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const savingRef = useRef(false);

  function exitGratitude() {
    if (savingRef.current) return;
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)/wellness');
    }
  }

  async function goToNextEntry() {
    if (!entry.trim() || savingRef.current) return;
    if (entryIndex + 1 !== ENTRY_COUNT) {
      setEntries([...entries, entry.trim()]);
      setEntry('');
      setEntryIndex((current) => current + 1);
      return;
    }

    savingRef.current = true;
    setIsSaving(true);
    setError(null);
    try {
      setSuccessGrowth(await awardActivityGrowth(db));
    } catch (saveError) {
      console.error('Unable to save gratitude growth:', saveError);
      setError('Your plant growth could not be saved. Please try again.');
      savingRef.current = false;
      setIsSaving(false);
    }
  }

  if (successGrowth !== null) {
    return <GrowthSuccess growth={successGrowth} onDone={() => router.replace('/(tabs)')} />;
  }

  return (
    <ScrollView
      contentContainerStyle={[styles.content, { paddingTop: insets.top + Spacing.md }]}
      keyboardShouldPersistTaps="handled"
    >
      <Stack.Screen options={{ headerShown: false }} />
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          accessibilityHint="Leave without completing the exercise"
          disabled={isSaving}
          onPress={exitGratitude}
          style={({ pressed }) => [styles.exitButton, (pressed || isSaving) && styles.pressed]}
        >
          <MaterialCommunityIcons name="arrow-left" size={IconSizes.medium} color={Colors.primary} />
        </Pressable>
        <Text style={styles.title}>Grow Gratitude</Text>
      </View>

      <>
          <PlantPlaceholder />
          {stage === 'welcome' ? (
            <View style={styles.welcomeContent}>
              <View style={styles.welcomePromptContainer}>
                <Text style={styles.welcomePrompt}>
                  Add Three Things You&apos;re Grateful For
                </Text>
              </View>
              <ActionButton label="Start" onPress={() => setStage('entry')} />
            </View>
          ) : (
            <View style={styles.entryContent}>
              <Text style={styles.prompt}>What&apos;s one thing you&apos;re grateful for?</Text>
              <TextInput
                accessibilityLabel={`Gratitude entry ${entryIndex + 1}`}
                editable={!isSaving}
                multiline
                onChangeText={setEntry}
                placeholder="Write your thought here..."
                placeholderTextColor={Colors.textSecondary}
                style={styles.input}
                textAlignVertical="top"
                value={entry}
              />
              <Text style={styles.progress}>
                {entryIndex + 1} out of {ENTRY_COUNT}
              </Text>
              {error && <Text accessibilityRole="alert" style={GlobalStyles.error}>{error}</Text>}
              <ActionButton disabled={!entry.trim() || isSaving} label={isSaving ? 'Saving...' : 'Next'} onPress={() => void goToNextEntry()} />
            </View>
          )}
      </>
    </ScrollView>
  );
}

function PlantPlaceholder() {
  return (
    <View style={styles.plantPlaceholder}>
      <Text accessibilityLabel="Plant image placeholder" style={styles.plantIllustration}>
        🌱
      </Text>
      <Text style={styles.plantCaption}>Your plant grows with gratitude</Text>
    </View>
  );
}

function ActionButton({
  disabled = false,
  label,
  onPress,
}: {
  disabled?: boolean;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.actionButton,
        (pressed || disabled) && styles.pressed,
      ]}
    >
      <Text style={styles.actionLabel}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    backgroundColor: Colors.background,
    gap: Spacing.md,
    padding: Spacing.md,
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.md,
  },
  title: {
    color: Colors.text,
    fontSize: FontSizes.heading,
    fontWeight: 'bold',
    flexShrink: 1,
  },
  exitButton: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    minWidth: 44,
    padding: Spacing.sm,
  },
  plantPlaceholder: {
    alignItems: 'center',
    backgroundColor: '#E8F3E5',
    borderColor: Colors.border,
    borderRadius: 16,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: 210,
    padding: Spacing.md,
  },
  plantIllustration: {
    fontSize: 72,
  },
  plantCaption: {
    color: Colors.textSecondary,
    fontSize: FontSizes.body,
    marginTop: Spacing.xs,
  },
  welcomeContent: {
    flex: 1,
    justifyContent: 'space-between',
    paddingBottom: Spacing.md,
    paddingTop: Spacing.md,
  },
  welcomePromptContainer: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: Spacing.md,
  },
  welcomePrompt: {
    color: Colors.text,
    fontSize: FontSizes.heading,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  entryContent: {
    flex: 1,
    gap: Spacing.md,
    paddingTop: Spacing.md,
  },
  prompt: {
    color: Colors.text,
    fontSize: FontSizes.subtitle,
    fontWeight: '600',
  },
  progress: {
    color: Colors.textSecondary,
    fontSize: FontSizes.body,
    textAlign: 'center',
  },
  input: {
    backgroundColor: Colors.surface,
    borderColor: Colors.border,
    borderRadius: 8,
    borderWidth: 1,
    color: Colors.text,
    flex: 1,
    fontSize: FontSizes.body,
    minHeight: 140,
    padding: Spacing.md,
  },
  actionButton: {
    alignItems: 'center',
    backgroundColor: Colors.primary,
    borderRadius: 8,
    padding: Spacing.md,
  },
  actionLabel: {
    color: '#FFFFFF',
    fontSize: FontSizes.body,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.7,
  },
});
