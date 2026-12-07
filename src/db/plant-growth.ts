import type { SQLiteDatabase } from 'expo-sqlite';

export const ACTIVITY_GROWTH_POINTS = 2;
export const POINTS_PER_PLANT = 12;
export const PLANT_COUNT = 17;

export type GrowthResult = {
  totalPoints: number;
  completedPlantNumber: number | null;
};

// Call inside the same transaction as the completed activity.
export async function applyPlantGrowth(db: SQLiteDatabase, difference: number) {
  const collectedPlants = await db.getAllAsync<{ plant_name: string }>(
    "SELECT plant_name FROM Plants WHERE plant_name GLOB 'plant[0-9]*'"
  );
  const collectedNumbers = new Set(
    collectedPlants
      .map((plant) => {
        const match = plant.plant_name.match(/^plant(\d+)$/);
        return match ? Number(match[1]) : null;
      })
      .filter((number): number is number =>
        number !== null && number >= 1 && number <= PLANT_COUNT
      )
  );

  let completedCount = 0;
  while (collectedNumbers.has(completedCount + 1)) completedCount++;
  const previousCompletedCount = completedCount;

  await db.runAsync(
    `UPDATE PlantProgress
     SET total_points = MIN(?, MAX(?, total_points + ?))
     WHERE id = 1`,
    PLANT_COUNT * POINTS_PER_PLANT,
    completedCount * POINTS_PER_PLANT,
    difference
  );

  const progress = await db.getFirstAsync<{ total_points: number }>(
    'SELECT total_points FROM PlantProgress WHERE id = 1'
  );
  if (!progress) throw new Error('Plant progress is missing.');

  while (
    completedCount < PLANT_COUNT &&
    progress.total_points >= (completedCount + 1) * POINTS_PER_PLANT
  ) {
    completedCount++;
    await db.runAsync(
      'INSERT INTO Plants (plant_name, description, percent_grown) VALUES (?, ?, 100)',
      `plant${completedCount}`,
      'Collected plant'
    );
  }
  return {
    totalPoints: progress.total_points,
    completedPlantNumber: completedCount > previousCompletedCount ? completedCount : null,
  };
}

export async function awardActivityGrowth(db: SQLiteDatabase) {
  let result: GrowthResult | undefined;
  await db.withTransactionAsync(async () => {
    result = await applyPlantGrowth(db, ACTIVITY_GROWTH_POINTS);
  });
  if (result === undefined) throw new Error('Plant growth was not saved.');
  return result;
}

export function successPlantProgress(result: GrowthResult) {
  const plant = currentPlantProgress(result.totalPoints);
  return result.completedPlantNumber === null
    ? plant
    : { ...plant, number: result.completedPlantNumber, points: POINTS_PER_PLANT };
}

export function currentPlantProgress(totalPoints: number) {
  const allCollected = totalPoints >= PLANT_COUNT * POINTS_PER_PLANT;
  return {
    number: Math.min(Math.floor(totalPoints / POINTS_PER_PLANT) + 1, PLANT_COUNT),
    points: allCollected ? POINTS_PER_PLANT : totalPoints % POINTS_PER_PLANT,
    allCollected,
  };
}
