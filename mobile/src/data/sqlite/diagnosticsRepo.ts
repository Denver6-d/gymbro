import { getDb } from '@/db/client';
import type { DiagnosticsRepository } from '../repositories';

const TABLES = [
  'settings',
  'profiles',
  'exercises',
  'exercise_secondary_muscles',
  'workouts',
  'workout_exercises',
  'workout_sets',
  'programs',
  'program_days',
  'program_exercises',
] as const;

export const sqliteDiagnosticsRepo: DiagnosticsRepository = {
  async info() {
    const db = await getDb();
    const v = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
    const counts: Record<string, number> = {};
    for (const table of TABLES) {
      // Table names come from the constant list above, never from user input.
      const row = await db.getFirstAsync<{ n: number }>(
        `SELECT COUNT(*) AS n FROM ${table} WHERE deleted_at IS NULL`,
      );
      counts[table] = row?.n ?? 0;
    }
    return { schemaVersion: v?.user_version ?? 0, counts };
  },

  async deleteAllData() {
    const db = await getDb();
    await db.withTransactionAsync(async () => {
      // Children before parents, so foreign keys never block a step.
      await db.execAsync(`
        DELETE FROM workout_sets;
        DELETE FROM workout_exercises;
        DELETE FROM workouts;
        DELETE FROM program_exercises;
        DELETE FROM program_days;
        DELETE FROM programs;
        DELETE FROM exercise_secondary_muscles WHERE exercise_id IN (SELECT id FROM exercises WHERE is_custom = 1);
        DELETE FROM exercises WHERE is_custom = 1;
        UPDATE exercises SET is_favorite = 0 WHERE is_favorite = 1;
        DELETE FROM settings;
        DELETE FROM profiles;
      `);
    });
  },
};
