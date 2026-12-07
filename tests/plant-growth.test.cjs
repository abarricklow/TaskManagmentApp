const assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const test = require('node:test');
const {
  applyPlantGrowth,
  awardActivityGrowth,
  currentPlantProgress,
  successPlantProgress,
} = require('../src/db/plant-growth.ts');

function createDatabase(points = 0) {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(`
    CREATE TABLE PlantProgress (id INTEGER PRIMARY KEY, total_points REAL NOT NULL);
    CREATE TABLE Plants (id INTEGER PRIMARY KEY, plant_name TEXT NOT NULL, description TEXT, percent_grown REAL NOT NULL);
  `);
  sqlite.prepare('INSERT INTO PlantProgress VALUES (1, ?)').run(points);
  return {
    sqlite,
    async runAsync(sql, ...params) {
      return sqlite.prepare(sql).run(...params);
    },
    async getFirstAsync(sql, ...params) {
      return sqlite.prepare(sql).get(...params) ?? null;
    },
    async getAllAsync(sql, ...params) {
      return sqlite.prepare(sql).all(...params);
    },
    async withTransactionAsync(callback) {
      sqlite.exec('BEGIN');
      try {
        await callback();
        sqlite.exec('COMMIT');
      } catch (error) {
        sqlite.exec('ROLLBACK');
        throw error;
      }
    },
  };
}

test('activity growth collects a plant at the milestone and carries points forward', async () => {
  const db = createDatabase(11);
  try {
    const result = await awardActivityGrowth(db);
    assert.deepEqual(result, { totalPoints: 13, completedPlantNumber: 1 });
    assert.deepEqual(db.sqlite.prepare('SELECT plant_name FROM Plants').all().map((row) => row.plant_name), ['plant1']);
    assert.deepEqual(successPlantProgress(result), { number: 1, points: 12, allCollected: false });
    assert.deepEqual(currentPlantProgress(13), { number: 2, points: 1, allCollected: false });
  } finally {
    db.sqlite.close();
  }
});

test('reversing task growth keeps collected plants and activity growth caps at the last plant', async () => {
  const db = createDatabase(14);
  try {
    db.sqlite.exec("INSERT INTO Plants (plant_name, description, percent_grown) VALUES ('plant1', 'Collected plant', 100)");
    await db.withTransactionAsync(() => applyPlantGrowth(db, -4));
    assert.equal(db.sqlite.prepare('SELECT total_points FROM PlantProgress').get().total_points, 12);
    db.sqlite.prepare('UPDATE PlantProgress SET total_points = ?').run(203);
    for (let i = 2; i < 17; i++) {
      db.sqlite.prepare('INSERT INTO Plants (plant_name, percent_grown) VALUES (?, 100)').run(`plant${i}`);
    }
    assert.deepEqual(await awardActivityGrowth(db), { totalPoints: 204, completedPlantNumber: 17 });
    assert.deepEqual(currentPlantProgress(204), { number: 17, points: 12, allCollected: true });
    assert.equal(db.sqlite.prepare('SELECT COUNT(*) AS count FROM Plants').get().count, 17);
  } finally {
    db.sqlite.close();
  }
});

test('success displays a completed plant at an exact milestone and otherwise shows current progress', async () => {
  const db = createDatabase(8);
  try {
    const ordinary = await awardActivityGrowth(db);
    assert.deepEqual(successPlantProgress(ordinary), { number: 1, points: 10, allCollected: false });
    const milestone = await awardActivityGrowth(db);
    assert.deepEqual(successPlantProgress(milestone), { number: 1, points: 12, allCollected: false });
    assert.deepEqual(currentPlantProgress(milestone.totalPoints), { number: 2, points: 0, allCollected: false });
    const next = await awardActivityGrowth(db);
    assert.deepEqual(successPlantProgress(next), { number: 2, points: 2, allCollected: false });
  } finally {
    db.sqlite.close();
  }
});

test('a failed plant collection rolls back the activity points', async () => {
  const db = createDatabase(11);
  try {
    db.sqlite.exec("CREATE TRIGGER reject_plant BEFORE INSERT ON Plants BEGIN SELECT RAISE(ABORT, 'collection failed'); END");
    await assert.rejects(awardActivityGrowth(db), /collection failed/);
    assert.equal(db.sqlite.prepare('SELECT total_points FROM PlantProgress').get().total_points, 11);
  } finally {
    db.sqlite.close();
  }
});
