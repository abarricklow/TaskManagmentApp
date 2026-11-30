import type { SQLiteDatabase } from 'expo-sqlite';

export type CompletedTask = {
  id: number;
  name: string;
  categoryId: number | null;
  categoryName: string | null;
  priority: number;
};

// Called in the same transaction as the task's growth update.
export async function recordTaskCompletion(db: SQLiteDatabase, taskId: number, completed: boolean) {
  const result = await db.runAsync(
    `UPDATE Tasks
     SET completion_order = CASE
       WHEN ? = 0 THEN NULL
       WHEN completed = 0 THEN (SELECT COALESCE(MAX(completion_order), 0) + 1 FROM Tasks WHERE completed = 1)
       ELSE completion_order
     END,
     completed = ?
     WHERE id = ?`,
    completed ? 1 : 0,
    completed ? 1 : 0,
    taskId
  );
  if (result.changes === 0) throw new Error('Task could not be found.');
}

export function getRecentCompletedTasks(db: SQLiteDatabase) {
  return db.getAllAsync<CompletedTask>(
    `SELECT Tasks.id, Tasks.name, Tasks.category_id AS categoryId, Category.name AS categoryName, Tasks.priority
     FROM Tasks
     LEFT JOIN Category ON Category.id = Tasks.category_id
     WHERE Tasks.completed = 1
     ORDER BY Tasks.completion_order DESC, Tasks.id DESC
     LIMIT 20`
  );
}
