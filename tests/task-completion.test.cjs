const assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const test = require('node:test');
const { initializeDatabase } = require('../src/db/initialize.tsx');
const { getRecentCompletedTasks, recordTaskCompletion } = require('../src/db/task-completion.ts');

function createDatabase() {
  const sqlite = new DatabaseSync(':memory:');
  return {
    sqlite,
    async execAsync(sql) {
      sqlite.exec(sql);
    },
    async runAsync(sql, ...params) {
      return sqlite.prepare(sql).run(...params);
    },
    async getAllAsync(sql, ...params) {
      return sqlite.prepare(sql).all(...params);
    },
  };
}

test('migrates existing tasks and orders new completions ahead of older unrecorded ones', async () => {
  const db = createDatabase();
  try {
    db.sqlite.exec(`
      CREATE TABLE Tasks (
        id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, category_id INTEGER,
        due_date TEXT, completed INTEGER NOT NULL DEFAULT 0, priority INTEGER NOT NULL DEFAULT 0
      );
      INSERT INTO Tasks (name, completed) VALUES ('Old first', 1), ('Old second', 1), ('Newer task', 0), ('Older task', 0);
    `);
    await initializeDatabase(db);
    assert.ok(db.sqlite.prepare('PRAGMA table_info(Tasks)').all().some((column) => column.name === 'completion_order'));

    await recordTaskCompletion(db, 4, true);
    await recordTaskCompletion(db, 3, true);
    assert.deepEqual((await getRecentCompletedTasks(db)).map((task) => task.name), [
      'Newer task', 'Older task', 'Old second', 'Old first',
    ]);

    await recordTaskCompletion(db, 4, false);
    await recordTaskCompletion(db, 4, true);
    await recordTaskCompletion(db, 3, true);
    assert.deepEqual((await getRecentCompletedTasks(db)).map((task) => task.name), [
      'Older task', 'Newer task', 'Old second', 'Old first',
    ]);
  } finally {
    db.sqlite.close();
  }
});

test('returns only the 20 most recently completed tasks in completion order', async () => {
  const db = createDatabase();
  try {
    await initializeDatabase(db);
    for (let id = 1; id <= 24; id++) {
      db.sqlite.prepare('INSERT INTO Tasks (name) VALUES (?)').run(`Task ${id}`);
    }
    for (let id = 24; id >= 1; id--) {
      await recordTaskCompletion(db, id, true);
    }
    const tasks = await getRecentCompletedTasks(db);
    assert.equal(tasks.length, 20);
    assert.deepEqual(tasks.map((task) => task.name), Array.from({ length: 20 }, (_, i) => `Task ${i + 1}`));
    await recordTaskCompletion(db, 1, false);
    const remaining = await getRecentCompletedTasks(db);
    assert.equal(remaining.length, 20);
    assert.deepEqual(remaining.map((task) => task.name), Array.from({ length: 20 }, (_, i) => `Task ${i + 2}`));
  } finally {
    db.sqlite.close();
  }
});

test('completed tasks retain their category and priority for restoration', async () => {
  const db = createDatabase();
  try {
    await initializeDatabase(db);
    db.sqlite.prepare('INSERT INTO Tasks (name, priority, category_id) VALUES (?, ?, ?)').run('Priority task', 1, 1);
    db.sqlite.prepare('INSERT INTO Tasks (name, priority) VALUES (?, ?)').run('Regular task', 0);
    await recordTaskCompletion(db, 1, true);
    await recordTaskCompletion(db, 2, true);
    const completed = await getRecentCompletedTasks(db);
    assert.deepEqual(completed.map((task) => task.priority), [0, 1]);
    assert.deepEqual(completed.map((task) => task.categoryId), [null, 1]);
  } finally {
    db.sqlite.close();
  }
});
