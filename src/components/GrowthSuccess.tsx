import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Stack } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { successPlantProgress, POINTS_PER_PLANT, type GrowthResult } from '../db/plant-growth';
import { Colors, FontSizes, FontWeights, GlobalStyles, Spacing } from '../styles/theme';

import plantpot from '../../assets/art/plantpot.png';
import babyplant from '../../assets/art/babyplant.png';
import growingplant from '../../assets/art/growingplant.png';

export default function GrowthSuccess({
  growth,
  onDone,
}: {
  growth: GrowthResult;
  onDone: () => void;
}) {
  const plant = successPlantProgress(growth);
  const image = plant.points < 4 ? plantpot : plant.points < 8 ? babyplant : growingplant;

  return (
    <SafeAreaView style={styles.screen}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={styles.body}>
        <Text accessibilityRole="header" style={styles.title}>Well done!</Text>
        <Image source={image} resizeMode="contain" style={styles.image} accessibilityLabel="Your growing plant" />
        <Text style={styles.text}>Plant {plant.number}</Text>
        <Text style={styles.text}>
          {plant.points === POINTS_PER_PLANT ? POINTS_PER_PLANT : plant.points.toFixed(1)} / {POINTS_PER_PLANT} growth points
        </Text>
        {plant.allCollected && <Text style={styles.text}>All plants collected!</Text>}
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={onDone}
        style={({ pressed }) => [GlobalStyles.submitButton, pressed && GlobalStyles.pressed]}
      >
        <Text style={GlobalStyles.submitLabel}>Done</Text>
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    backgroundColor: Colors.background,
    flex: 1,
    padding: Spacing.md,
  },
  body: {
    alignItems: 'center',
    flex: 1,
    gap: Spacing.md,
    justifyContent: 'center',
  },
  title: {
    color: Colors.primary,
    fontSize: FontSizes.heading,
    fontWeight: FontWeights.bold,
  },
  image: {
    height: 240,
    width: 240,
  },
  text: {
    color: Colors.text,
    fontSize: FontSizes.subtitle,
  },
});
