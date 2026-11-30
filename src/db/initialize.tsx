import { type SQLiteDatabase } from 'expo-sqlite';

export async function initializeDatabase(db: SQLiteDatabase) {
  try {
    // 1. Enable Write-Ahead Logging for better performance
    await db.execAsync('PRAGMA journal_mode = WAL;');

    // 2. Initialize your database tables
    await db.execAsync(`
      PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS Category (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE
    );

    INSERT OR IGNORE INTO Category (name)
    SELECT column1 FROM (VALUES ('Personal'), ('Work'), ('School'), ('Other'))
    WHERE NOT EXISTS (SELECT 1 FROM Category);

    CREATE TABLE IF NOT EXISTS Tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      category_id INTEGER,
      due_date TEXT,
      completed INTEGER NOT NULL DEFAULT 0,
      completion_order INTEGER,
      priority INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (category_id)
        REFERENCES Category(id)
        ON DELETE SET NULL
    );

    -- Smaller steps that belong to a task (deleted along with their task)
    CREATE TABLE IF NOT EXISTS Subtasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      task_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      completed INTEGER NOT NULL DEFAULT 0,
      position INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (task_id)
        REFERENCES Tasks(id)
        ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_subtasks_task_id ON Subtasks (task_id);

    CREATE TABLE IF NOT EXISTS JournalEntries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category TEXT NOT NULL,
      entry_text TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS Plants (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      plant_name TEXT NOT NULL,
      description TEXT,
      percent_grown REAL NOT NULL DEFAULT 0
        CHECK (percent_grown >= 0 AND percent_grown <= 100)
    );

      -- Stores the user's cumulative plant growth
      CREATE TABLE IF NOT EXISTS PlantProgress (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        total_points REAL NOT NULL DEFAULT 0
      );

      INSERT OR IGNORE INTO PlantProgress (id, total_points)
      VALUES (1, 0);

      -- Records how much growth each task currently contributes
      CREATE TABLE IF NOT EXISTS TaskGrowth (
        task_id INTEGER PRIMARY KEY,
        points REAL NOT NULL DEFAULT 0
      );

    `);

    const taskColumns = await db.getAllAsync<{ name: string }>(
        'PRAGMA table_info(Tasks)'
    );
    if (!taskColumns.some((column) => column.name === 'completed')) {
        await db.execAsync(
          'ALTER TABLE Tasks ADD COLUMN completed INTEGER NOT NULL DEFAULT 0'
        );
    }
    if (!taskColumns.some((column) => column.name === 'priority')) {
        await db.execAsync(
          'ALTER TABLE Tasks ADD COLUMN priority INTEGER NOT NULL DEFAULT 0'
        );
    }
    if (!taskColumns.some((column) => column.name === 'completion_order')) {
        await db.execAsync('ALTER TABLE Tasks ADD COLUMN completion_order INTEGER');
    }

    console.log('Database initialized successfully');
  } catch (error) {
    console.error('Error initializing database:', error);
  }
}