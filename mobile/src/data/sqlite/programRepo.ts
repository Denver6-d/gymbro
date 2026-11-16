import { getDb, type Db } from '@/db/client';
import { isEquipment, isMuscle } from '@/domain/catalog';
import { newId, nowMs } from '../ids';
import type { ProgramRepository } from '../repositories';
import type { Program, ProgramDay, ProgramExercise } from '../types';
import { parseMuscles } from './rows';

type ProgramRow = {
  id: string;
  name: string;
  description: string | null;
  color: string;
  start_date: string | null;
  end_date: string | null;
  status: 'active' | 'archived';
  is_current: number;
  created_at: number;
  updated_at: number;
};

type DayRow = {
  id: string;
  program_id: string;
  position: number;
  name: string;
  is_rest: number;
  notes: string | null;
  created_at: number;
  updated_at: number;
};

type ExRow = {
  id: string;
  program_day_id: string;
  exercise_id: string;
  position: number;
  exercise_name_en: string;
  exercise_name_ar: string;
  primary_muscle: string;
  secondary_muscles: string;
  equipment: string;
  target_sets: number;
  rep_min: number | null;
  rep_max: number | null;
  rest_seconds: number | null;
  target_weight_kg: number | null;
  notes: string | null;
  created_at: number;
  updated_at: number;
};

const toExercise = (r: ExRow): ProgramExercise => ({
  id: r.id,
  programDayId: r.program_day_id,
  exerciseId: r.exercise_id,
  position: r.position,
  nameEn: r.exercise_name_en,
  nameAr: r.exercise_name_ar,
  primaryMuscle: isMuscle(r.primary_muscle) ? r.primary_muscle : 'chest',
  secondaryMuscles: parseMuscles(r.secondary_muscles),
  equipment: isEquipment(r.equipment) ? r.equipment : 'other',
  targetSets: r.target_sets,
  repMin: r.rep_min,
  repMax: r.rep_max,
  restSeconds: r.rest_seconds,
  targetWeightKg: r.target_weight_kg,
  notes: r.notes,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

/** Build programs from rows already ordered by position. */
function assemble(rows: ProgramRow[], dayRows: DayRow[], exRows: ExRow[]): Program[] {
  const exByDay = new Map<string, ProgramExercise[]>();
  for (const r of exRows) {
    const arr = exByDay.get(r.program_day_id) ?? [];
    arr.push(toExercise(r));
    exByDay.set(r.program_day_id, arr);
  }
  const daysByProgram = new Map<string, ProgramDay[]>();
  for (const d of dayRows) {
    const arr = daysByProgram.get(d.program_id) ?? [];
    arr.push({
      id: d.id,
      programId: d.program_id,
      position: d.position,
      name: d.name,
      isRest: d.is_rest === 1,
      notes: d.notes,
      exercises: exByDay.get(d.id) ?? [],
      createdAt: d.created_at,
      updatedAt: d.updated_at,
    });
    daysByProgram.set(d.program_id, arr);
  }
  return rows.map((p) => ({
    id: p.id,
    name: p.name,
    description: p.description,
    color: p.color,
    startDate: p.start_date,
    endDate: p.end_date,
    status: p.status,
    isCurrent: p.is_current === 1,
    days: daysByProgram.get(p.id) ?? [],
    createdAt: p.created_at,
    updatedAt: p.updated_at,
  }));
}

/** Load programs matching a WHERE clause on `programs p` (three queries in total). */
async function load(db: Db, where: string, ...params: (string | number)[]): Promise<Program[]> {
  const rows = await db.getAllAsync<ProgramRow>(`SELECT p.* FROM programs p WHERE p.deleted_at IS NULL AND ${where}`, ...params);
  if (rows.length === 0) return [];
  const dayRows = await db.getAllAsync<DayRow>(
    `SELECT d.* FROM program_days d JOIN programs p ON p.id = d.program_id
     WHERE d.deleted_at IS NULL AND p.deleted_at IS NULL AND ${where}
     ORDER BY d.position`,
    ...params,
  );
  // A plan follows the library: if the exercise still exists, use its current name, muscles
  // and equipment (e.g. an edited custom exercise). If it was deleted, the snapshot is used.
  // (Workout history, by contrast, always keeps its own snapshot of what was done.)
  const exRows = await db.getAllAsync<ExRow & { library_id: string | null }>(
    `SELECT e.id, e.program_day_id, e.exercise_id, e.position, x.id AS library_id,
            COALESCE(x.name_en, e.exercise_name_en) AS exercise_name_en,
            COALESCE(x.name_ar, e.exercise_name_ar) AS exercise_name_ar,
            COALESCE(x.primary_muscle, e.primary_muscle) AS primary_muscle,
            e.secondary_muscles,
            COALESCE(x.equipment, e.equipment) AS equipment,
            e.target_sets, e.rep_min, e.rep_max, e.rest_seconds, e.target_weight_kg, e.notes,
            e.created_at, e.updated_at
     FROM program_exercises e
     JOIN program_days d ON d.id = e.program_day_id
     JOIN programs p ON p.id = d.program_id
     LEFT JOIN exercises x ON x.id = e.exercise_id AND x.deleted_at IS NULL
     WHERE e.deleted_at IS NULL AND d.deleted_at IS NULL AND p.deleted_at IS NULL AND ${where}
     ORDER BY e.position`,
    ...params,
  );
  // Current secondary muscles of exercises still in the library (they live in a link table).
  const libraryIds = [...new Set(exRows.map((r) => r.library_id).filter((x): x is string => !!x))];
  if (libraryIds.length > 0) {
    const links = await db.getAllAsync<{ exercise_id: string; muscle: string }>(
      `SELECT exercise_id, muscle FROM exercise_secondary_muscles
       WHERE deleted_at IS NULL AND exercise_id IN (${libraryIds.map(() => '?').join(',')})`,
      ...libraryIds,
    );
    const byExercise = new Map<string, string[]>();
    for (const l of links) byExercise.set(l.exercise_id, [...(byExercise.get(l.exercise_id) ?? []), l.muscle]);
    for (const r of exRows) {
      if (r.library_id) r.secondary_muscles = JSON.stringify(byExercise.get(r.library_id) ?? []);
    }
  }
  return assemble(rows, dayRows, exRows);
}

export const sqliteProgramRepo: ProgramRepository = {
  async list() {
    const db = await getDb();
    return load(db, '1 = 1');
  },

  async get(id) {
    const db = await getDb();
    return (await load(db, 'p.id = ?', id))[0] ?? null;
  },

  async saveDetails(id, v) {
    const db = await getDb();
    const t = nowMs();
    await db.runAsync(
      `INSERT INTO programs (id, name, description, color, start_date, end_date, status, is_current, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 'active',
         (SELECT CASE WHEN EXISTS (SELECT 1 FROM programs WHERE is_current = 1 AND deleted_at IS NULL) THEN 0 ELSE 1 END),
         ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         name = excluded.name, description = excluded.description, color = excluded.color,
         start_date = excluded.start_date, end_date = excluded.end_date, updated_at = excluded.updated_at
       WHERE programs.deleted_at IS NULL`,
      id, v.name, v.description, v.color, v.startDate, v.endDate, t, t,
    );
  },

  async setCurrent(id) {
    const db = await getDb();
    const t = nowMs();
    await db.withTransactionAsync(async () => {
      await db.runAsync('UPDATE programs SET is_current = 0, updated_at = ? WHERE is_current = 1', t);
      if (id) {
        await db.runAsync(
          "UPDATE programs SET is_current = 1, updated_at = ? WHERE id = ? AND status = 'active' AND deleted_at IS NULL",
          t, id,
        );
      }
    });
  },

  async setArchived(id, archived) {
    const db = await getDb();
    await db.runAsync(
      `UPDATE programs SET status = ?, is_current = CASE WHEN ? = 1 THEN 0 ELSE is_current END, updated_at = ?
       WHERE id = ? AND deleted_at IS NULL`,
      archived ? 'archived' : 'active', archived ? 1 : 0, nowMs(), id,
    );
  },

  async duplicate(sourceId, copyId, name) {
    const db = await getDb();
    const exists = await db.getFirstAsync<{ id: string }>('SELECT id FROM programs WHERE id = ?', copyId);
    if (exists) return; // same copy re-sent
    const src = (await load(db, 'p.id = ?', sourceId))[0];
    if (!src) return;
    const t = nowMs();
    await db.withTransactionAsync(async () => {
      await db.runAsync(
        `INSERT INTO programs (id, name, description, color, start_date, end_date, status, is_current, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, 'active', 0, ?, ?)`,
        copyId, name, src.description, src.color, src.startDate, src.endDate, t, t,
      );
      for (const d of src.days) {
        const dayId = newId();
        await db.runAsync(
          `INSERT INTO program_days (id, program_id, position, name, is_rest, notes, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          dayId, copyId, d.position, d.name, d.isRest ? 1 : 0, d.notes, t, t,
        );
        for (const e of d.exercises) {
          await db.runAsync(
            `INSERT INTO program_exercises
              (id, program_day_id, exercise_id, position, exercise_name_en, exercise_name_ar, primary_muscle,
               secondary_muscles, equipment, target_sets, rep_min, rep_max, rest_seconds, target_weight_kg, notes,
               created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            newId(), dayId, e.exerciseId, e.position, e.nameEn, e.nameAr, e.primaryMuscle,
            JSON.stringify(e.secondaryMuscles), e.equipment, e.targetSets, e.repMin, e.repMax, e.restSeconds,
            e.targetWeightKg, e.notes, t, t,
          );
        }
      }
    });
  },

  async remove(id) {
    const db = await getDb();
    const t = nowMs();
    await db.withTransactionAsync(async () => {
      await db.runAsync(
        `UPDATE program_exercises SET deleted_at = ?, updated_at = ?
         WHERE deleted_at IS NULL AND program_day_id IN (SELECT id FROM program_days WHERE program_id = ?)`,
        t, t, id,
      );
      await db.runAsync('UPDATE program_days SET deleted_at = ?, updated_at = ? WHERE program_id = ? AND deleted_at IS NULL', t, t, id);
      await db.runAsync(
        'UPDATE programs SET deleted_at = ?, is_current = 0, updated_at = ? WHERE id = ? AND deleted_at IS NULL',
        t, t, id,
      );
    });
  },

  async addDay(programId, dayId, name, isRest) {
    const db = await getDb();
    const t = nowMs();
    await db.withTransactionAsync(async () => {
      await db.runAsync(
        `INSERT INTO program_days (id, program_id, position, name, is_rest, created_at, updated_at)
         VALUES (?, ?, (SELECT COALESCE(MAX(position), -1) + 1 FROM program_days WHERE program_id = ? AND deleted_at IS NULL),
                 ?, ?, ?, ?)
         ON CONFLICT(id) DO NOTHING`,
        dayId, programId, programId, name, isRest ? 1 : 0, t, t,
      );
      await touchProgram(db, programId, t);
    });
  },

  async updateDay(dayId, patch) {
    const db = await getDb();
    const cols: string[] = [];
    const vals: SqlValue[] = [];
    if (patch.name !== undefined) { cols.push('name = ?'); vals.push(patch.name); }
    if (patch.isRest !== undefined) { cols.push('is_rest = ?'); vals.push(patch.isRest ? 1 : 0); }
    if (patch.notes !== undefined) { cols.push('notes = ?'); vals.push(patch.notes); }
    if (cols.length === 0) return;
    const t = nowMs();
    await db.withTransactionAsync(async () => {
      await db.runAsync(`UPDATE program_days SET ${cols.join(', ')}, updated_at = ? WHERE id = ? AND deleted_at IS NULL`, ...vals, t, dayId);
      await touchProgramOfDay(db, dayId, t);
    });
  },

  async reorderDays(programId, orderedIds) {
    const db = await getDb();
    const t = nowMs();
    await db.withTransactionAsync(async () => {
      for (let i = 0; i < orderedIds.length; i++) {
        await db.runAsync(
          'UPDATE program_days SET position = ?, updated_at = ? WHERE id = ? AND program_id = ? AND position != ?',
          i, t, orderedIds[i], programId, i,
        );
      }
      await touchProgram(db, programId, t);
    });
  },

  async removeDay(dayId) {
    const db = await getDb();
    const t = nowMs();
    await db.withTransactionAsync(async () => {
      await db.runAsync('UPDATE program_exercises SET deleted_at = ?, updated_at = ? WHERE program_day_id = ? AND deleted_at IS NULL', t, t, dayId);
      await db.runAsync('UPDATE program_days SET deleted_at = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL', t, t, dayId);
      await touchProgramOfDay(db, dayId, t);
    });
  },

  async addDayExercises(dayId, items) {
    if (items.length === 0) return;
    const db = await getDb();
    const t = nowMs();
    await db.withTransactionAsync(async () => {
      const max = await db.getFirstAsync<{ p: number | null }>(
        'SELECT MAX(position) AS p FROM program_exercises WHERE program_day_id = ? AND deleted_at IS NULL',
        dayId,
      );
      let position = (max?.p ?? -1) + 1;
      for (const { id, exercise: e, targetSets, repMin, repMax, restSeconds } of items) {
        const res = await db.runAsync(
          `INSERT INTO program_exercises
            (id, program_day_id, exercise_id, position, exercise_name_en, exercise_name_ar, primary_muscle,
             secondary_muscles, equipment, target_sets, rep_min, rep_max, rest_seconds, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO NOTHING`,
          id, dayId, e.id, position, e.nameEn, e.nameAr, e.primaryMuscle, JSON.stringify(e.secondaryMuscles),
          e.equipment, targetSets, repMin, repMax, restSeconds, t, t,
        );
        if (res.changes > 0) position++;
      }
      await touchProgramOfDay(db, dayId, t);
    });
  },

  async updateDayExercise(id, patch) {
    const db = await getDb();
    const cols: string[] = [];
    const vals: SqlValue[] = [];
    if (patch.targetSets !== undefined) { cols.push('target_sets = ?'); vals.push(patch.targetSets); }
    if (patch.repMin !== undefined) { cols.push('rep_min = ?'); vals.push(patch.repMin); }
    if (patch.repMax !== undefined) { cols.push('rep_max = ?'); vals.push(patch.repMax); }
    if (patch.restSeconds !== undefined) { cols.push('rest_seconds = ?'); vals.push(patch.restSeconds); }
    if (patch.targetWeightKg !== undefined) { cols.push('target_weight_kg = ?'); vals.push(patch.targetWeightKg); }
    if (patch.notes !== undefined) { cols.push('notes = ?'); vals.push(patch.notes); }
    if (cols.length === 0) return;
    const t = nowMs();
    await db.withTransactionAsync(async () => {
      await db.runAsync(`UPDATE program_exercises SET ${cols.join(', ')}, updated_at = ? WHERE id = ? AND deleted_at IS NULL`, ...vals, t, id);
      await db.runAsync(
        `UPDATE programs SET updated_at = ? WHERE id =
           (SELECT d.program_id FROM program_exercises e JOIN program_days d ON d.id = e.program_day_id WHERE e.id = ?)`,
        t, id,
      );
    });
  },

  async reorderDayExercises(dayId, orderedIds) {
    const db = await getDb();
    const t = nowMs();
    await db.withTransactionAsync(async () => {
      for (let i = 0; i < orderedIds.length; i++) {
        await db.runAsync(
          'UPDATE program_exercises SET position = ?, updated_at = ? WHERE id = ? AND program_day_id = ? AND position != ?',
          i, t, orderedIds[i], dayId, i,
        );
      }
      await touchProgramOfDay(db, dayId, t);
    });
  },

  async removeDayExercise(id) {
    const db = await getDb();
    const t = nowMs();
    await db.runAsync('UPDATE program_exercises SET deleted_at = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL', t, t, id);
  },
};

type SqlValue = string | number | null;

async function touchProgram(db: Db, programId: string, t: number) {
  await db.runAsync('UPDATE programs SET updated_at = ? WHERE id = ?', t, programId);
}

async function touchProgramOfDay(db: Db, dayId: string, t: number) {
  await db.runAsync('UPDATE programs SET updated_at = ? WHERE id = (SELECT program_id FROM program_days WHERE id = ?)', t, dayId);
}
