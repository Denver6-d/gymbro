/**
 * Schema migrations, applied in order. Index + 1 = schema version stored in PRAGMA user_version.
 * Never edit a migration that has shipped — add a new one.
 *
 * Conventions for every table:
 *  - id TEXT PRIMARY KEY (UUID generated on device, stable across future sync)
 *  - created_at / updated_at INTEGER (Unix ms, UTC)
 *  - deleted_at INTEGER NULL (soft delete; history and sync need tombstones)
 */
import type { SQLiteDatabase } from 'expo-sqlite';
import { skipConflicting } from '@/domain/libraryConflicts';
import { sanitizeProfile } from '@/domain/profile';
import { PROFILE_COLUMNS, profileToValues, SQL_UUID } from './profileRow';
import { SEED_EXERCISES, type SeedExercise } from './seed/exercises';
import { LIBRARY_BATCHES } from './seed/library';
import { RETIRED_EXERCISES } from './seed/library/retired';

/** SQL script, or a function for data migrations. Runs inside a transaction. */
export type Migration = string | ((db: SQLiteDatabase) => Promise<void>);

/**
 * Insert default exercises. INSERT OR IGNORE by stable id: re-running never duplicates
 * rows and never overwrites user changes (e.g. favorites).
 */
async function seedExercises(db: SQLiteDatabase): Promise<void> {
  const t = Date.now();
  for (const e of SEED_EXERCISES) {
    await db.runAsync(
      `INSERT OR IGNORE INTO exercises
        (id, name_en, name_ar, primary_muscle, equipment, movement, difficulty,
         description_en, description_ar, is_custom, is_favorite, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?)`,
      e.id, e.en, e.ar, e.primary, e.equipment, e.movement, e.difficulty, e.descEn, e.descAr, t, t,
    );
    for (const m of e.secondary) {
      await db.runAsync(
        `INSERT OR IGNORE INTO exercise_secondary_muscles (id, exercise_id, muscle, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?)`,
        `${e.id}:${m}`, e.id, m, t, t,
      );
    }
  }
}

/**
 * Library expansion (one migration per batch). Insert-only, never UPDATE/DELETE, so workouts,
 * snapshots, programs, favourites and custom exercises are untouched:
 *  - INSERT OR IGNORE by stable id (re-running is harmless);
 *  - an exercise is skipped when a non-deleted CUSTOM exercise already has the same English or
 *    Arabic name after normalisation (see domain/libraryConflicts) — no duplicate names.
 */
export function seedLibraryBatch(batch: SeedExercise[]): Migration {
  return async (db) => {
    const customs = await db.getAllAsync<{ name_en: string; name_ar: string }>(
      'SELECT name_en, name_ar FROM exercises WHERE is_custom = 1 AND deleted_at IS NULL',
    );
    const { keep } = skipConflicting(batch, customs.map((c) => ({ nameEn: c.name_en, nameAr: c.name_ar })));
    await insertSeeds(db, keep);
  };
}

/** Prepared once, executed per row: much faster than re-parsing the SQL for ~1,000 rows on first run. */
async function insertSeeds(db: SQLiteDatabase, seeds: SeedExercise[]): Promise<void> {
  const t = Date.now();
  const insertExercise = await db.prepareAsync(
    `INSERT OR IGNORE INTO exercises
      (id, name_en, name_ar, primary_muscle, equipment, movement, difficulty,
       description_en, description_ar, is_custom, is_favorite, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?)`,
  );
  const insertLink = await db.prepareAsync(
    `INSERT OR IGNORE INTO exercise_secondary_muscles (id, exercise_id, muscle, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?)`,
  );
  try {
    for (const e of seeds) {
      await insertExercise.executeAsync(e.id, e.en, e.ar, e.primary, e.equipment, e.movement, e.difficulty, e.descEn, e.descAr, t, t);
      for (const m of e.secondary) await insertLink.executeAsync(`${e.id}:${m}`, e.id, m, t, t);
    }
  } finally {
    await insertExercise.finalizeAsync();
    await insertLink.finalizeAsync();
  }
}

/**
 * v16 — library review. Brings phones that already ran v5–v15 to the reviewed library:
 *  1. Built-in rows are updated by id to the current seed content (names, classification,
 *     descriptions, secondary muscles). Built-ins are read-only in the app and workouts keep their
 *     own snapshots, so this changes no history. Rows whose new names would clash with one of the
 *     user's custom exercises are left as they are.
 *  2. Retired exercises are hidden (soft delete) only if never used in a workout or a program.
 */
export function reviseDefaultLibrary(seeds: SeedExercise[], retiredIds: string[]): Migration {
  return async (db) => {
    const t = Date.now();
    const customs = await db.getAllAsync<{ name_en: string; name_ar: string }>(
      'SELECT name_en, name_ar FROM exercises WHERE is_custom = 1 AND deleted_at IS NULL',
    );
    const { keep } = skipConflicting(seeds, customs.map((c) => ({ nameEn: c.name_en, nameAr: c.name_ar })));
    const update = await db.prepareAsync(
      `UPDATE exercises SET name_en = ?, name_ar = ?, primary_muscle = ?, equipment = ?, movement = ?, difficulty = ?,
         description_en = ?, description_ar = ?, updated_at = ?
       WHERE id = ? AND is_custom = 0 AND deleted_at IS NULL`,
    );
    // Plain SQL only (no JSON functions, which not every SQLite build ships).
    const currentLinks = await db.prepareAsync(
      'SELECT id, muscle FROM exercise_secondary_muscles WHERE exercise_id = ? AND deleted_at IS NULL',
    );
    const dropLink = await db.prepareAsync(
      'UPDATE exercise_secondary_muscles SET deleted_at = ?, updated_at = ? WHERE id = ?',
    );
    const addLink = await db.prepareAsync(
      `INSERT INTO exercise_secondary_muscles (id, exercise_id, muscle, created_at, updated_at)
       SELECT ?, ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM exercises WHERE id = ? AND is_custom = 0 AND deleted_at IS NULL)
       ON CONFLICT(id) DO UPDATE SET deleted_at = NULL, updated_at = excluded.updated_at
       WHERE exercise_secondary_muscles.deleted_at IS NOT NULL`,
    );
    try {
      for (const e of keep) {
        await update.executeAsync(e.en, e.ar, e.primary, e.equipment, e.movement, e.difficulty, e.descEn, e.descAr, t, e.id);
        const links = await (await currentLinks.executeAsync<{ id: string; muscle: string }>(e.id)).getAllAsync();
        for (const l of links) if (!(e.secondary as string[]).includes(l.muscle)) await dropLink.executeAsync(t, t, l.id);
        for (const m of e.secondary) await addLink.executeAsync(`${e.id}:${m}`, e.id, m, t, t, e.id);
      }
    } finally {
      await update.finalizeAsync();
      await currentLinks.finalizeAsync();
      await dropLink.finalizeAsync();
      await addLink.finalizeAsync();
    }
    const hide = await db.prepareAsync(
      `UPDATE exercises SET deleted_at = ?, updated_at = ?
       WHERE id = ? AND is_custom = 0 AND deleted_at IS NULL
         AND NOT EXISTS (SELECT 1 FROM workout_exercises WHERE exercise_id = ? AND deleted_at IS NULL)
         AND NOT EXISTS (SELECT 1 FROM program_exercises WHERE exercise_id = ? AND deleted_at IS NULL)`,
    );
    try {
      for (const id of retiredIds) await hide.executeAsync(t, t, id, id, id);
    } finally {
      await hide.finalizeAsync();
    }
  };
}

/**
 * v17 — the profile moves from a JSON value in `settings` to its own table, ready to be linked
 * to a cloud account later (account_id / remote_id / synced_at stay NULL while local-only).
 *
 * Safe for existing phones: the stored profile JSON is copied into the new row (invalid
 * fields are dropped exactly as the app already ignored them) and the old settings row is
 * only soft-deleted, never erased. completed_at starts NULL, so existing users see the
 * mandatory profile form once, prefilled with what they had. A fresh install gets one empty
 * row. Nothing else is touched.
 */
export const createProfilesTable: Migration = async (db) => {
  await db.execAsync(`
  CREATE TABLE profiles (
    id              TEXT PRIMARY KEY NOT NULL,
    -- Future cloud link. NULL = local-only profile.
    account_id      TEXT,
    remote_id       TEXT,
    synced_at       INTEGER,
    name            TEXT,
    sex             TEXT CHECK (sex IS NULL OR sex IN ('male', 'female')),
    birth_year      INTEGER,
    height_cm       REAL,
    body_weight_kg  REAL CHECK (body_weight_kg IS NULL OR body_weight_kg > 0),
    training_since  TEXT,            -- local calendar date YYYY-MM-DD
    bio             TEXT,
    photo_file      TEXT,            -- file name inside the app's avatars folder
    completed_at    INTEGER,         -- mandatory onboarding profile saved (Unix ms)
    created_at      INTEGER NOT NULL,
    updated_at      INTEGER NOT NULL,
    deleted_at      INTEGER
  );
  -- One profile per cloud account once accounts exist.
  CREATE UNIQUE INDEX idx_profiles_account ON profiles(account_id)
    WHERE account_id IS NOT NULL AND deleted_at IS NULL;
  `);
  const old = await db.getFirstAsync<{ value: string }>(
    "SELECT value FROM settings WHERE key = 'profile' AND deleted_at IS NULL",
  );
  let raw: unknown = null;
  try {
    raw = old ? JSON.parse(old.value) : null;
  } catch {
    // Corrupt value: the app already treated it as an empty profile.
  }
  const profile = { ...sanitizeProfile(raw), completedAt: null };
  const t = Date.now();
  await db.runAsync(
    `INSERT INTO profiles (id, ${PROFILE_COLUMNS.join(', ')}, created_at, updated_at)
     VALUES (${SQL_UUID}, ${PROFILE_COLUMNS.map(() => '?').join(', ')}, ?, ?)`,
    ...profileToValues(profile),
    t,
    t,
  );
  if (old) await db.runAsync("UPDATE settings SET deleted_at = ?, updated_at = ? WHERE key = 'profile'", t, t);
};

export const MIGRATIONS: Migration[] = [
  // v1 — phase 1 schema
  `
  CREATE TABLE settings (
    id          TEXT PRIMARY KEY NOT NULL,
    key         TEXT NOT NULL UNIQUE,
    value       TEXT NOT NULL,
    created_at  INTEGER NOT NULL,
    updated_at  INTEGER NOT NULL,
    deleted_at  INTEGER
  );

  CREATE TABLE exercises (
    id              TEXT PRIMARY KEY NOT NULL,
    name_en         TEXT NOT NULL,
    name_ar         TEXT NOT NULL,
    primary_muscle  TEXT NOT NULL,
    equipment       TEXT NOT NULL,
    movement        TEXT NOT NULL,
    difficulty      TEXT NOT NULL,
    description_en  TEXT,
    description_ar  TEXT,
    notes           TEXT,
    is_custom       INTEGER NOT NULL DEFAULT 0,
    is_favorite     INTEGER NOT NULL DEFAULT 0,
    created_at      INTEGER NOT NULL,
    updated_at      INTEGER NOT NULL,
    deleted_at      INTEGER
  );
  CREATE INDEX idx_exercises_primary ON exercises(primary_muscle);

  CREATE TABLE exercise_secondary_muscles (
    id           TEXT PRIMARY KEY NOT NULL,
    exercise_id  TEXT NOT NULL REFERENCES exercises(id),
    muscle       TEXT NOT NULL,
    created_at   INTEGER NOT NULL,
    updated_at   INTEGER NOT NULL,
    deleted_at   INTEGER
  );
  CREATE INDEX idx_secondary_exercise ON exercise_secondary_muscles(exercise_id);

  CREATE TABLE workouts (
    id               TEXT PRIMARY KEY NOT NULL,
    name             TEXT NOT NULL,
    status           TEXT NOT NULL CHECK (status IN ('active', 'completed')),
    started_at       INTEGER NOT NULL,
    ended_at         INTEGER,
    paused_at        INTEGER,
    paused_total_ms  INTEGER NOT NULL DEFAULT 0,
    notes            TEXT,
    program_id       TEXT,
    created_at       INTEGER NOT NULL,
    updated_at       INTEGER NOT NULL,
    deleted_at       INTEGER
  );
  -- At most one active (non-deleted) workout at a time.
  CREATE UNIQUE INDEX idx_one_active_workout ON workouts(status)
    WHERE status = 'active' AND deleted_at IS NULL;
  CREATE INDEX idx_workouts_started ON workouts(started_at);

  CREATE TABLE workout_exercises (
    id                 TEXT PRIMARY KEY NOT NULL,
    workout_id         TEXT NOT NULL REFERENCES workouts(id),
    exercise_id        TEXT NOT NULL,
    position           INTEGER NOT NULL,
    -- Snapshot: history must survive later edits/deletion of the library exercise.
    exercise_name_en   TEXT NOT NULL,
    exercise_name_ar   TEXT NOT NULL,
    primary_muscle     TEXT NOT NULL,
    secondary_muscles  TEXT NOT NULL DEFAULT '[]',
    equipment          TEXT NOT NULL,
    rest_seconds       INTEGER,
    notes              TEXT,
    created_at         INTEGER NOT NULL,
    updated_at         INTEGER NOT NULL,
    deleted_at         INTEGER
  );
  CREATE INDEX idx_wex_workout ON workout_exercises(workout_id);
  CREATE INDEX idx_wex_exercise ON workout_exercises(exercise_id);

  CREATE TABLE workout_sets (
    id                   TEXT PRIMARY KEY NOT NULL,
    workout_exercise_id  TEXT NOT NULL REFERENCES workout_exercises(id),
    position             INTEGER NOT NULL,
    set_type             TEXT NOT NULL DEFAULT 'working',
    weight_kg            REAL CHECK (weight_kg IS NULL OR weight_kg >= 0),
    reps                 INTEGER CHECK (reps IS NULL OR reps >= 0),
    is_completed         INTEGER NOT NULL DEFAULT 0,
    completed_at         INTEGER,
    note                 TEXT,
    created_at           INTEGER NOT NULL,
    updated_at           INTEGER NOT NULL,
    deleted_at           INTEGER
  );
  CREATE INDEX idx_sets_wex ON workout_sets(workout_exercise_id);
  `,

  // v2 — default exercise library
  seedExercises,

  // v3 — rest timer persisted with the active workout (stored as end time, not a countdown,
  // so it stays correct across backgrounding and app restarts).
  `
  ALTER TABLE workouts ADD COLUMN rest_exercise_id TEXT;
  ALTER TABLE workouts ADD COLUMN rest_duration_ms INTEGER;
  ALTER TABLE workouts ADD COLUMN rest_ends_at INTEGER;
  ALTER TABLE workouts ADD COLUMN rest_remaining_ms INTEGER;
  `,

  // v4 — phase 2: training programs. A program is a plan; workouts keep their own
  // snapshot (program/day names, targets) so editing or deleting a program never changes history.
  `
  CREATE TABLE programs (
    id           TEXT PRIMARY KEY NOT NULL,
    name         TEXT NOT NULL,
    description  TEXT,
    color        TEXT NOT NULL,
    start_date   TEXT,            -- local calendar date YYYY-MM-DD
    end_date     TEXT,            -- optional, YYYY-MM-DD
    status       TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
    is_current   INTEGER NOT NULL DEFAULT 0,
    created_at   INTEGER NOT NULL,
    updated_at   INTEGER NOT NULL,
    deleted_at   INTEGER
  );
  -- At most one current program.
  CREATE UNIQUE INDEX idx_one_current_program ON programs(is_current)
    WHERE is_current = 1 AND deleted_at IS NULL;

  CREATE TABLE program_days (
    id          TEXT PRIMARY KEY NOT NULL,
    program_id  TEXT NOT NULL REFERENCES programs(id),
    position    INTEGER NOT NULL,
    name        TEXT NOT NULL,
    is_rest     INTEGER NOT NULL DEFAULT 0,
    notes       TEXT,
    created_at  INTEGER NOT NULL,
    updated_at  INTEGER NOT NULL,
    deleted_at  INTEGER
  );
  CREATE INDEX idx_pday_program ON program_days(program_id);

  CREATE TABLE program_exercises (
    id                 TEXT PRIMARY KEY NOT NULL,
    program_day_id     TEXT NOT NULL REFERENCES program_days(id),
    exercise_id        TEXT NOT NULL,
    position           INTEGER NOT NULL,
    -- Snapshot so a plan still reads correctly if the library exercise is deleted.
    exercise_name_en   TEXT NOT NULL,
    exercise_name_ar   TEXT NOT NULL,
    primary_muscle     TEXT NOT NULL,
    secondary_muscles  TEXT NOT NULL DEFAULT '[]',
    equipment          TEXT NOT NULL,
    target_sets        INTEGER NOT NULL DEFAULT 3 CHECK (target_sets BETWEEN 1 AND 20),
    rep_min            INTEGER CHECK (rep_min IS NULL OR rep_min >= 1),
    rep_max            INTEGER CHECK (rep_max IS NULL OR rep_max >= 1),
    rest_seconds       INTEGER,
    target_weight_kg   REAL CHECK (target_weight_kg IS NULL OR target_weight_kg >= 0),
    notes              TEXT,
    created_at         INTEGER NOT NULL,
    updated_at         INTEGER NOT NULL,
    deleted_at         INTEGER
  );
  CREATE INDEX idx_pex_day ON program_exercises(program_day_id);

  -- Workout-side snapshot of the plan it was started from.
  ALTER TABLE workouts ADD COLUMN program_name TEXT;
  ALTER TABLE workouts ADD COLUMN program_day_id TEXT;
  ALTER TABLE workouts ADD COLUMN program_day_name TEXT;
  ALTER TABLE workout_exercises ADD COLUMN target_sets INTEGER;
  ALTER TABLE workout_exercises ADD COLUMN rep_min INTEGER;
  ALTER TABLE workout_exercises ADD COLUMN rep_max INTEGER;
  ALTER TABLE workout_exercises ADD COLUMN target_weight_kg REAL;
  `,

  // v5 … v15 — library expansion, one migration per batch, in LIBRARY_BATCHES order
  // (chest, back, shoulders, biceps, triceps, forearms, abs, quads, hamstrings, glutes, calves).
  // Built from the list so a batch can never be forgotten, repeated or reordered; the order is
  // locked by tests/library.test.mjs.
  ...LIBRARY_BATCHES.map((b) => seedLibraryBatch(b.exercises)),

  // v16 — library review: corrected names/classification for existing phones; retired
  // exercises hidden when never used (see seed/library/retired.ts)
  reviseDefaultLibrary(
    LIBRARY_BATCHES.flatMap((b) => b.exercises),
    RETIRED_EXERCISES.map((r) => r.id),
  ),

  // v17 — profile table (cloud-ready); existing profile JSON copied over
  createProfilesTable,
];

export const SCHEMA_VERSION = MIGRATIONS.length;
