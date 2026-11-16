import { getDb, type Db } from '@/db/client';
import { isEquipment, isMuscle } from '@/domain/catalog';
import { parseMuscles } from './rows';
import { ActiveWorkoutExistsError, EmptyWorkoutError } from '../errors';
import { nowMs } from '../ids';
import type { WorkoutRepository } from '../repositories';
import type { ExerciseSession, LastPerformance, RestTimer, SetType, Workout, WorkoutExercise, WorkoutSet } from '../types';

type WorkoutRow = {
  id: string;
  name: string;
  status: 'active' | 'completed';
  started_at: number;
  ended_at: number | null;
  paused_at: number | null;
  paused_total_ms: number;
  notes: string | null;
  program_id: string | null;
  program_name: string | null;
  program_day_id: string | null;
  program_day_name: string | null;
  rest_exercise_id: string | null;
  rest_duration_ms: number | null;
  rest_ends_at: number | null;
  rest_remaining_ms: number | null;
  created_at: number;
  updated_at: number;
};

function toRestTimer(r: WorkoutRow): RestTimer | null {
  if (r.rest_duration_ms === null || (r.rest_ends_at === null && r.rest_remaining_ms === null)) return null;
  return {
    workoutExerciseId: r.rest_exercise_id,
    durationMs: r.rest_duration_ms,
    endsAt: r.rest_ends_at,
    remainingMs: r.rest_ends_at === null ? r.rest_remaining_ms : null,
  };
}

type WorkoutExerciseRow = {
  id: string;
  workout_id: string;
  exercise_id: string;
  position: number;
  exercise_name_en: string;
  exercise_name_ar: string;
  primary_muscle: string;
  secondary_muscles: string;
  equipment: string;
  rest_seconds: number | null;
  notes: string | null;
  target_sets: number | null;
  rep_min: number | null;
  rep_max: number | null;
  target_weight_kg: number | null;
  created_at: number;
  updated_at: number;
};

type SetRow = {
  id: string;
  workout_exercise_id: string;
  position: number;
  set_type: string;
  weight_kg: number | null;
  reps: number | null;
  is_completed: number;
  completed_at: number | null;
  note: string | null;
  created_at: number;
  updated_at: number;
};

const SET_TYPES: SetType[] = ['working', 'warmup', 'drop', 'failure'];

function toSet(r: SetRow): WorkoutSet {
  return {
    id: r.id,
    workoutExerciseId: r.workout_exercise_id,
    position: r.position,
    // Unknown future types fall back to 'working' for display rather than crashing.
    setType: SET_TYPES.includes(r.set_type as SetType) ? (r.set_type as SetType) : 'working',
    weightKg: r.weight_kg,
    reps: r.reps,
    isCompleted: r.is_completed === 1,
    completedAt: r.completed_at,
    note: r.note,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

/** Load a full workout (exercises ordered by position, sets ordered by position). */
async function loadWorkout(db: Db, row: WorkoutRow): Promise<Workout> {
  const exRows = await db.getAllAsync<WorkoutExerciseRow>(
    'SELECT * FROM workout_exercises WHERE workout_id = ? AND deleted_at IS NULL ORDER BY position',
    row.id,
  );
  const setRows = await db.getAllAsync<SetRow>(
    `SELECT s.* FROM workout_sets s
     JOIN workout_exercises we ON we.id = s.workout_exercise_id
     WHERE we.workout_id = ? AND s.deleted_at IS NULL
     ORDER BY s.position`,
    row.id,
  );
  return assemble([row], exRows, setRows)[0];
}

/** Build Workout objects from already-fetched rows (rows must be ordered by position). */
function assemble(rows: WorkoutRow[], exRows: WorkoutExerciseRow[], setRows: SetRow[]): Workout[] {
  const setsByEx = new Map<string, WorkoutSet[]>();
  for (const s of setRows) {
    const arr = setsByEx.get(s.workout_exercise_id) ?? [];
    arr.push(toSet(s));
    setsByEx.set(s.workout_exercise_id, arr);
  }
  const exByWorkout = new Map<string, WorkoutExerciseRow[]>();
  for (const r of exRows) {
    const arr = exByWorkout.get(r.workout_id) ?? [];
    arr.push(r);
    exByWorkout.set(r.workout_id, arr);
  }
  return rows.map((row) => toWorkout(row, exByWorkout.get(row.id) ?? [], setsByEx));
}

function toWorkout(row: WorkoutRow, exRows: WorkoutExerciseRow[], setsByEx: Map<string, WorkoutSet[]>): Workout {
  const exercises: WorkoutExercise[] = exRows.map((r) => ({
    id: r.id,
    workoutId: r.workout_id,
    exerciseId: r.exercise_id,
    position: r.position,
    nameEn: r.exercise_name_en,
    nameAr: r.exercise_name_ar,
    primaryMuscle: isMuscle(r.primary_muscle) ? r.primary_muscle : 'chest',
    secondaryMuscles: parseMuscles(r.secondary_muscles),
    equipment: isEquipment(r.equipment) ? r.equipment : 'other',
    restSeconds: r.rest_seconds,
    notes: r.notes,
    targetSets: r.target_sets,
    repMin: r.rep_min,
    repMax: r.rep_max,
    targetWeightKg: r.target_weight_kg,
    sets: setsByEx.get(r.id) ?? [],
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));
  return {
    id: row.id,
    name: row.name,
    status: row.status,
    startedAt: row.started_at,
    endedAt: row.ended_at,
    pausedAt: row.paused_at,
    pausedTotalMs: row.paused_total_ms,
    notes: row.notes,
    programId: row.program_id,
    programName: row.program_name,
    programDayId: row.program_day_id,
    programDayName: row.program_day_name,
    restTimer: toRestTimer(row),
    exercises,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function touchWorkout(db: Db, workoutId: string, t: number) {
  await db.runAsync('UPDATE workouts SET updated_at = ? WHERE id = ?', t, workoutId);
}

/** Bump updated_at on the workout that owns a set (keeps "last modified" accurate for sync). */
async function touchWorkoutOfSet(db: Db, setId: string, t: number) {
  await db.runAsync(
    `UPDATE workouts SET updated_at = ? WHERE id =
       (SELECT we.workout_id FROM workout_sets s JOIN workout_exercises we ON we.id = s.workout_exercise_id WHERE s.id = ?)`,
    t, setId,
  );
}

type SqlValue = string | number | null;

export const sqliteWorkoutRepo: WorkoutRepository = {
  async getActive() {
    const db = await getDb();
    const row = await db.getFirstAsync<WorkoutRow>(
      "SELECT * FROM workouts WHERE status = 'active' AND deleted_at IS NULL LIMIT 1",
    );
    return row ? loadWorkout(db, row) : null;
  },

  async listCompleted() {
    const db = await getDb();
    // Three queries in total (not one per workout); stats are computed from these rows in src/domain.
    const rows = await db.getAllAsync<WorkoutRow>(
      `SELECT * FROM workouts WHERE status = 'completed' AND deleted_at IS NULL
       ORDER BY started_at DESC, created_at DESC`,
    );
    if (rows.length === 0) return [];
    const exRows = await db.getAllAsync<WorkoutExerciseRow>(
      `SELECT we.* FROM workout_exercises we
       JOIN workouts w ON w.id = we.workout_id
       WHERE w.status = 'completed' AND w.deleted_at IS NULL AND we.deleted_at IS NULL
       ORDER BY we.position`,
    );
    const setRows = await db.getAllAsync<SetRow>(
      `SELECT s.* FROM workout_sets s
       JOIN workout_exercises we ON we.id = s.workout_exercise_id
       JOIN workouts w ON w.id = we.workout_id
       WHERE w.status = 'completed' AND w.deleted_at IS NULL
         AND we.deleted_at IS NULL AND s.deleted_at IS NULL
       ORDER BY s.position`,
    );
    return assemble(rows, exRows, setRows);
  },

  async getCompleted(id) {
    const db = await getDb();
    const row = await db.getFirstAsync<WorkoutRow>(
      "SELECT * FROM workouts WHERE id = ? AND status = 'completed' AND deleted_at IS NULL",
      id,
    );
    return row ? loadWorkout(db, row) : null;
  },

  async start(id, name, startedAt) {
    const db = await getDb();
    const active = await db.getFirstAsync<{ id: string }>(
      "SELECT id FROM workouts WHERE status = 'active' AND deleted_at IS NULL LIMIT 1",
    );
    if (active) {
      if (active.id === id) return; // same start re-sent: nothing to do
      throw new ActiveWorkoutExistsError();
    }
    const t = nowMs();
    await db.runAsync(
      `INSERT INTO workouts (id, name, status, started_at, paused_total_ms, created_at, updated_at)
       VALUES (?, ?, 'active', ?, 0, ?, ?)
       ON CONFLICT(id) DO NOTHING`,
      id, name, startedAt, t, t,
    );
  },

  async startFromPlan(input) {
    const db = await getDb();
    const active = await db.getFirstAsync<{ id: string }>(
      "SELECT id FROM workouts WHERE status = 'active' AND deleted_at IS NULL LIMIT 1",
    );
    if (active) {
      if (active.id === input.id) return; // same start re-sent
      throw new ActiveWorkoutExistsError();
    }
    const t = nowMs();
    await db.withTransactionAsync(async () => {
      await db.runAsync(
        `INSERT INTO workouts (id, name, status, started_at, paused_total_ms, program_id, program_name,
           program_day_id, program_day_name, created_at, updated_at)
         VALUES (?, ?, 'active', ?, 0, ?, ?, ?, ?, ?, ?)`,
        input.id, input.name, input.startedAt, input.programId, input.programName, input.dayId, input.dayName, t, t,
      );
      for (let i = 0; i < input.exercises.length; i++) {
        const { id, plan: p, sets } = input.exercises[i];
        await db.runAsync(
          `INSERT INTO workout_exercises
            (id, workout_id, exercise_id, position, exercise_name_en, exercise_name_ar, primary_muscle,
             secondary_muscles, equipment, rest_seconds, notes, target_sets, rep_min, rep_max, target_weight_kg,
             created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          id, input.id, p.exerciseId, i, p.nameEn, p.nameAr, p.primaryMuscle, JSON.stringify(p.secondaryMuscles),
          p.equipment, p.restSeconds, p.notes, p.targetSets, p.repMin, p.repMax, p.targetWeightKg, t, t,
        );
        for (let j = 0; j < sets.length; j++) {
          await db.runAsync(
            `INSERT INTO workout_sets (id, workout_exercise_id, position, set_type, weight_kg, reps, is_completed, created_at, updated_at)
             VALUES (?, ?, ?, 'working', ?, ?, 0, ?, ?)`,
            sets[j].id, id, j, sets[j].weightKg, sets[j].reps, t, t,
          );
        }
      }
    });
  },

  async lastProgramDay(programId) {
    const db = await getDb();
    const row = await db.getFirstAsync<{ program_day_id: string; started_at: number }>(
      `SELECT program_day_id, started_at FROM workouts
       WHERE program_id = ? AND program_day_id IS NOT NULL AND status = 'completed' AND deleted_at IS NULL
       ORDER BY started_at DESC LIMIT 1`,
      programId,
    );
    return row ? { dayId: row.program_day_id, startedAt: row.started_at } : null;
  },

  async addExercises(workoutId, items) {
    if (items.length === 0) return;
    const db = await getDb();
    const t = nowMs();
    await db.withTransactionAsync(async () => {
      const max = await db.getFirstAsync<{ p: number | null }>(
        'SELECT MAX(position) AS p FROM workout_exercises WHERE workout_id = ? AND deleted_at IS NULL',
        workoutId,
      );
      let position = (max?.p ?? -1) + 1;
      for (const { id, exercise: e, restSeconds } of items) {
        const res = await db.runAsync(
          `INSERT INTO workout_exercises
            (id, workout_id, exercise_id, position, exercise_name_en, exercise_name_ar,
             primary_muscle, secondary_muscles, equipment, rest_seconds, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO NOTHING`,
          id, workoutId, e.id, position, e.nameEn, e.nameAr,
          e.primaryMuscle, JSON.stringify(e.secondaryMuscles), e.equipment, restSeconds, t, t,
        );
        if (res.changes > 0) position++;
      }
      await touchWorkout(db, workoutId, t);
    });
  },

  async discard(workoutId) {
    const db = await getDb();
    const t = nowMs();
    await db.withTransactionAsync(async () => {
      await db.runAsync(
        `UPDATE workout_sets SET deleted_at = ?, updated_at = ?
         WHERE deleted_at IS NULL AND workout_exercise_id IN
           (SELECT id FROM workout_exercises WHERE workout_id = ?)`,
        t, t, workoutId,
      );
      await db.runAsync(
        'UPDATE workout_exercises SET deleted_at = ?, updated_at = ? WHERE workout_id = ? AND deleted_at IS NULL',
        t, t, workoutId,
      );
      await db.runAsync(
        'UPDATE workouts SET deleted_at = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL',
        t, t, workoutId,
      );
    });
  },

  async updateDetails(workoutId, { name, notes }) {
    const db = await getDb();
    await db.runAsync(
      "UPDATE workouts SET name = ?, notes = ?, updated_at = ? WHERE id = ? AND status = 'completed' AND deleted_at IS NULL",
      name, notes, nowMs(), workoutId,
    );
  },

  async exerciseHistory(exerciseId) {
    const db = await getDb();
    const rows = await db.getAllAsync<SetRow & { workout_id: string; workout_name: string; started_at: number }>(
      `SELECT s.*, w.id AS workout_id, w.name AS workout_name, w.started_at AS started_at
       FROM workout_sets s
       JOIN workout_exercises we ON we.id = s.workout_exercise_id
       JOIN workouts w ON w.id = we.workout_id
       WHERE we.exercise_id = ? AND w.status = 'completed' AND w.deleted_at IS NULL
         AND we.deleted_at IS NULL AND s.deleted_at IS NULL AND s.is_completed = 1
       ORDER BY w.started_at DESC, w.created_at DESC, we.position, s.position`,
      exerciseId,
    );
    const out: ExerciseSession[] = [];
    for (const r of rows) {
      let last = out[out.length - 1];
      if (!last || last.workoutId !== r.workout_id) {
        last = { workoutId: r.workout_id, workoutName: r.workout_name, startedAt: r.started_at, sets: [] };
        out.push(last);
      }
      last.sets.push(toSet(r));
    }
    return out;
  },

  async exerciseSnapshotName(exerciseId) {
    const db = await getDb();
    const row = await db.getFirstAsync<{ name_en: string; name_ar: string }>(
      `SELECT we.exercise_name_en AS name_en, we.exercise_name_ar AS name_ar
       FROM workout_exercises we
       JOIN workouts w ON w.id = we.workout_id
       WHERE we.exercise_id = ? AND w.status = 'completed' AND w.deleted_at IS NULL AND we.deleted_at IS NULL
       ORDER BY w.started_at DESC
       LIMIT 1`,
      exerciseId,
    );
    return row ? { nameEn: row.name_en, nameAr: row.name_ar } : null;
  },

  async lastCompletedStartedAt() {
    const db = await getDb();
    const row = await db.getFirstAsync<{ t: number | null }>(
      `SELECT MAX(started_at) AS t FROM workouts WHERE status = 'completed' AND deleted_at IS NULL`,
    );
    return row?.t ?? null;
  },

  async addSet(s) {
    const db = await getDb();
    const t = nowMs();
    await db.withTransactionAsync(async () => {
      await db.runAsync(
        `INSERT INTO workout_sets
          (id, workout_exercise_id, position, set_type, weight_kg, reps, is_completed, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)
         ON CONFLICT(id) DO NOTHING`,
        s.id, s.workoutExerciseId, s.position, s.setType, s.weightKg, s.reps, t, t,
      );
      await touchWorkoutOfSet(db, s.id, t);
    });
  },

  async updateSet(id, patch, at) {
    const db = await getDb();
    // Whitelisted columns only; values are always bound parameters.
    const cols: string[] = [];
    const vals: SqlValue[] = [];
    if (patch.setType !== undefined) { cols.push('set_type = ?'); vals.push(patch.setType); }
    if (patch.weightKg !== undefined) { cols.push('weight_kg = ?'); vals.push(patch.weightKg); }
    if (patch.reps !== undefined) { cols.push('reps = ?'); vals.push(patch.reps); }
    if (patch.note !== undefined) { cols.push('note = ?'); vals.push(patch.note); }
    if (patch.isCompleted !== undefined) {
      cols.push('is_completed = ?', 'completed_at = ?');
      vals.push(patch.isCompleted ? 1 : 0, patch.isCompleted ? at : null);
    }
    if (cols.length === 0) return;
    const t = nowMs();
    await db.withTransactionAsync(async () => {
      await db.runAsync(
        `UPDATE workout_sets SET ${cols.join(', ')}, updated_at = ? WHERE id = ? AND deleted_at IS NULL`,
        ...vals, t, id,
      );
      await touchWorkoutOfSet(db, id, t);
    });
  },

  async deleteSet(id) {
    const db = await getDb();
    const t = nowMs();
    await db.withTransactionAsync(async () => {
      await db.runAsync('UPDATE workout_sets SET deleted_at = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL', t, t, id);
      await touchWorkoutOfSet(db, id, t);
    });
  },

  async restoreSet(id) {
    const db = await getDb();
    const t = nowMs();
    await db.withTransactionAsync(async () => {
      await db.runAsync('UPDATE workout_sets SET deleted_at = NULL, updated_at = ? WHERE id = ?', t, id);
      await touchWorkoutOfSet(db, id, t);
    });
  },

  async pause(workoutId, at) {
    const db = await getDb();
    await db.runAsync(
      "UPDATE workouts SET paused_at = ?, updated_at = ? WHERE id = ? AND paused_at IS NULL AND status = 'active'",
      at, nowMs(), workoutId,
    );
  },

  async resume(workoutId, at) {
    const db = await getDb();
    await db.runAsync(
      `UPDATE workouts SET paused_total_ms = paused_total_ms + MAX(0, ? - paused_at), paused_at = NULL, updated_at = ?
       WHERE id = ? AND paused_at IS NOT NULL AND status = 'active'`,
      at, nowMs(), workoutId,
    );
  },

  async reorderExercises(workoutId, orderedIds) {
    const db = await getDb();
    const t = nowMs();
    await db.withTransactionAsync(async () => {
      for (let i = 0; i < orderedIds.length; i++) {
        await db.runAsync(
          'UPDATE workout_exercises SET position = ?, updated_at = ? WHERE id = ? AND workout_id = ? AND position != ?',
          i, t, orderedIds[i], workoutId, i,
        );
      }
      await touchWorkout(db, workoutId, t);
    });
  },

  async removeExercise(workoutExerciseId) {
    const db = await getDb();
    const t = nowMs();
    await db.withTransactionAsync(async () => {
      await db.runAsync(
        'UPDATE workout_sets SET deleted_at = ?, updated_at = ? WHERE workout_exercise_id = ? AND deleted_at IS NULL',
        t, t, workoutExerciseId,
      );
      await db.runAsync(
        'UPDATE workout_exercises SET deleted_at = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL',
        t, t, workoutExerciseId,
      );
      await db.runAsync(
        'UPDATE workouts SET updated_at = ? WHERE id = (SELECT workout_id FROM workout_exercises WHERE id = ?)',
        t, workoutExerciseId,
      );
    });
  },

  async finish(workoutId, { name, notes, endedAt }) {
    const db = await getDb();
    const status = await db.getFirstAsync<{ status: string }>(
      'SELECT status FROM workouts WHERE id = ? AND deleted_at IS NULL',
      workoutId,
    );
    if (!status || status.status !== 'active') return; // already finished (re-sent save) or gone
    const done = await db.getFirstAsync<{ n: number }>(
      `SELECT COUNT(*) AS n FROM workout_sets s
       JOIN workout_exercises we ON we.id = s.workout_exercise_id
       WHERE we.workout_id = ? AND we.deleted_at IS NULL AND s.deleted_at IS NULL AND s.is_completed = 1`,
      workoutId,
    );
    if (!done || done.n === 0) throw new EmptyWorkoutError();
    // A pause still open at the end is folded into paused_total_ms so duration excludes it.
    await db.runAsync(
      `UPDATE workouts SET
         status = 'completed',
         name = ?,
         notes = ?,
         ended_at = ?,
         paused_total_ms = paused_total_ms + CASE WHEN paused_at IS NULL THEN 0 ELSE MAX(0, ? - paused_at) END,
         paused_at = NULL,
         rest_exercise_id = NULL, rest_duration_ms = NULL, rest_ends_at = NULL, rest_remaining_ms = NULL,
         updated_at = ?
       WHERE id = ? AND status = 'active' AND deleted_at IS NULL`,
      name, notes, endedAt, endedAt, nowMs(), workoutId,
    );
  },

  async setRestTimer(workoutId, timer) {
    const db = await getDb();
    await db.runAsync(
      `UPDATE workouts SET rest_exercise_id = ?, rest_duration_ms = ?, rest_ends_at = ?, rest_remaining_ms = ?,
         updated_at = ? WHERE id = ?`,
      timer?.workoutExerciseId ?? null,
      timer?.durationMs ?? null,
      timer?.endsAt ?? null,
      timer?.remainingMs ?? null,
      nowMs(),
      workoutId,
    );
  },

  async setExerciseRest(workoutExerciseId, seconds) {
    const db = await getDb();
    const t = nowMs();
    await db.runAsync(
      'UPDATE workout_exercises SET rest_seconds = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL',
      seconds, t, workoutExerciseId,
    );
  },

  async lastPerformances(exerciseIds, excludeWorkoutId) {
    const db = await getDb();
    const out: Record<string, LastPerformance> = {};
    for (const exerciseId of new Set(exerciseIds)) {
      // Latest completed workout in which this exercise has at least one completed set.
      const we = await db.getFirstAsync<{ id: string; workout_id: string; started_at: number }>(
        `SELECT we.id, w.id AS workout_id, w.started_at
         FROM workout_exercises we
         JOIN workouts w ON w.id = we.workout_id
         WHERE we.exercise_id = ? AND we.deleted_at IS NULL
           AND w.deleted_at IS NULL AND w.status = 'completed' AND w.id IS NOT ?
           AND EXISTS (SELECT 1 FROM workout_sets s
                       WHERE s.workout_exercise_id = we.id AND s.is_completed = 1 AND s.deleted_at IS NULL)
         ORDER BY w.started_at DESC, we.position ASC
         LIMIT 1`,
        exerciseId, excludeWorkoutId,
      );
      if (!we) continue;
      const sets = await db.getAllAsync<SetRow>(
        `SELECT * FROM workout_sets
         WHERE workout_exercise_id = ? AND is_completed = 1 AND deleted_at IS NULL
         ORDER BY position`,
        we.id,
      );
      out[exerciseId] = {
        workoutId: we.workout_id,
        startedAt: we.started_at,
        sets: sets.map(toSet).map(({ setType, weightKg, reps }) => ({ setType, weightKg, reps })),
      };
    }
    return out;
  },
};
