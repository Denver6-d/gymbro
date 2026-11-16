import { getDb } from '@/db/client';
import { isDifficulty, isEquipment, isMovement, isMuscle, MUSCLES, type Muscle } from '@/domain/catalog';
import { nowMs } from '../ids';
import type { ExerciseRepository } from '../repositories';
import type { Exercise } from '../types';

type ExerciseRow = {
  id: string;
  name_en: string;
  name_ar: string;
  primary_muscle: string;
  equipment: string;
  movement: string;
  difficulty: string;
  description_en: string | null;
  description_ar: string | null;
  notes: string | null;
  is_custom: number;
  is_favorite: number;
  created_at: number;
  updated_at: number;
};

type LinkRow = { exercise_id: string; muscle: string };

function toExercise(r: ExerciseRow, secondary: Muscle[]): Exercise | null {
  // Skip rows with unknown taxonomy codes rather than crash the whole list.
  if (!isMuscle(r.primary_muscle) || !isEquipment(r.equipment) || !isMovement(r.movement) || !isDifficulty(r.difficulty)) {
    console.warn('Skipping exercise with invalid taxonomy', r.id);
    return null;
  }
  return {
    id: r.id,
    nameEn: r.name_en,
    nameAr: r.name_ar,
    primaryMuscle: r.primary_muscle,
    secondaryMuscles: secondary,
    equipment: r.equipment,
    movement: r.movement,
    difficulty: r.difficulty,
    descriptionEn: r.description_en,
    descriptionAr: r.description_ar,
    notes: r.notes,
    isCustom: r.is_custom === 1,
    isFavorite: r.is_favorite === 1,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function groupLinks(links: LinkRow[]): Map<string, Muscle[]> {
  const byId = new Map<string, Muscle[]>();
  for (const l of links) {
    if (!isMuscle(l.muscle)) continue;
    const arr = byId.get(l.exercise_id) ?? [];
    arr.push(l.muscle);
    byId.set(l.exercise_id, arr);
  }
  return byId;
}

/** Deterministic link id: one row per (exercise, muscle), reused when re-added. */
const linkId = (exerciseId: string, muscle: Muscle) => `${exerciseId}:${muscle}`;

export class ExerciseNotEditableError extends Error {
  constructor() {
    super('Default exercises cannot be edited or deleted');
  }
}

export const sqliteExerciseRepo: ExerciseRepository = {
  async list() {
    const db = await getDb();
    const rows = await db.getAllAsync<ExerciseRow>('SELECT * FROM exercises WHERE deleted_at IS NULL');
    const links = await db.getAllAsync<LinkRow>(
      'SELECT exercise_id, muscle FROM exercise_secondary_muscles WHERE deleted_at IS NULL',
    );
    const byId = groupLinks(links);
    const out: Exercise[] = [];
    for (const r of rows) {
      const e = toExercise(r, byId.get(r.id) ?? []);
      if (e) out.push(e);
    }
    return out;
  },

  async get(id) {
    const db = await getDb();
    const row = await db.getFirstAsync<ExerciseRow>('SELECT * FROM exercises WHERE id = ? AND deleted_at IS NULL', id);
    if (!row) return null;
    const links = await db.getAllAsync<LinkRow>(
      'SELECT exercise_id, muscle FROM exercise_secondary_muscles WHERE exercise_id = ? AND deleted_at IS NULL',
      id,
    );
    return toExercise(row, groupLinks(links).get(id) ?? []);
  },

  async setFavorite(id, favorite) {
    const db = await getDb();
    await db.runAsync(
      'UPDATE exercises SET is_favorite = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL',
      favorite ? 1 : 0,
      nowMs(),
      id,
    );
  },

  async saveCustom(id, input) {
    const db = await getDb();
    const existing = await db.getFirstAsync<{ is_custom: number; deleted_at: number | null }>(
      'SELECT is_custom, deleted_at FROM exercises WHERE id = ?',
      id,
    );
    if (existing && (existing.is_custom !== 1 || existing.deleted_at !== null)) throw new ExerciseNotEditableError();

    const t = nowMs();
    const description = input.description || null;
    const notes = input.notes || null;
    await db.withTransactionAsync(async () => {
      // Custom exercises have a single user-entered name/description, stored in both language columns.
      await db.runAsync(
        `INSERT INTO exercises
          (id, name_en, name_ar, primary_muscle, equipment, movement, difficulty,
           description_en, description_ar, notes, is_custom, is_favorite, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           name_en = excluded.name_en, name_ar = excluded.name_ar,
           primary_muscle = excluded.primary_muscle, equipment = excluded.equipment,
           movement = excluded.movement, difficulty = excluded.difficulty,
           description_en = excluded.description_en, description_ar = excluded.description_ar,
           notes = excluded.notes, updated_at = excluded.updated_at
         WHERE exercises.is_custom = 1`,
        id, input.name, input.name, input.primaryMuscle, input.equipment, input.movement, input.difficulty,
        description, description, notes, t, t,
      );
      const wanted = new Set(input.secondaryMuscles);
      for (const m of MUSCLES) {
        if (wanted.has(m)) {
          await db.runAsync(
            `INSERT INTO exercise_secondary_muscles (id, exercise_id, muscle, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?)
             ON CONFLICT(id) DO UPDATE SET deleted_at = NULL, updated_at = excluded.updated_at
             WHERE exercise_secondary_muscles.deleted_at IS NOT NULL`,
            linkId(id, m), id, m, t, t,
          );
        } else {
          await db.runAsync(
            `UPDATE exercise_secondary_muscles SET deleted_at = ?, updated_at = ?
             WHERE id = ? AND deleted_at IS NULL`,
            t, t, linkId(id, m),
          );
        }
      }
    });
  },

  async deleteCustom(id) {
    const db = await getDb();
    const t = nowMs();
    const row = await db.getFirstAsync<{ is_custom: number }>('SELECT is_custom FROM exercises WHERE id = ?', id);
    if (!row) return; // already gone: deleting is idempotent
    if (row.is_custom !== 1) throw new ExerciseNotEditableError();
    await db.withTransactionAsync(async () => {
      await db.runAsync(
        'UPDATE exercises SET deleted_at = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL',
        t, t, id,
      );
      await db.runAsync(
        'UPDATE exercise_secondary_muscles SET deleted_at = ?, updated_at = ? WHERE exercise_id = ? AND deleted_at IS NULL',
        t, t, id,
      );
    });
  },
};
