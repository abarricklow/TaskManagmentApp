const assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const test = require('node:test');
const { initializeDatabase } = require('../src/db/initialize.tsx');

test('renamed default categories and their tasks remain intact after initialization', async () => {
  const sqlite = new DatabaseSync(':memory:');
  const db = {
    async execAsync(sql) { sqlite.exec(sql); },
    async getAllAsync(sql, ...params) { return sqlite.prepare(sql).all(...params); },
  };
  try {
    await initializeDatabase(db);
    assert.deepEqual(
      sqlite.prepare('SELECT name FROM Category ORDER BY id').all().map((row) => row.name),
      ['Personal', 'Work', 'School', 'Other']
    );
    const categoryId = sqlite.prepare("SELECT id FROM Category WHERE name = 'Personal'").get().id;
    sqlite.prepare('INSERT INTO Tasks (name, category_id) VALUES (?, ?)').run('My task', categoryId);
    sqlite.prepare('UPDATE Category SET name = ? WHERE id = ?').run('Home', categoryId);
    await initializeDatabase(db);
    assert.deepEqual(
      sqlite.prepare('SELECT name FROM Category ORDER BY id').all().map((row) => row.name),
      ['Home', 'Work', 'School', 'Other']
    );
    assert.equal(sqlite.prepare('SELECT category_id FROM Tasks WHERE name = ?').get('My task').category_id, categoryId);
  } finally {
    sqlite.close();
  }
});
