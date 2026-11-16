import type { ValidCustomExercise } from '@/domain/customExercise';
import type { ValidProgramDetails } from '@/domain/program';
import type { PlanPatch } from '@/domain/programPlan';
import type {
  DiagnosticsInfo,
  Exercise,
  ExerciseSession,
  LastPerformance,
  Program,
  ProgramDay,
  ProgramExercise,
  RestTimer,
  SetPatch,
  SetType,
  Settings,
  Workout,
} from './types';

/**
 * Storage-agnostic contracts. Screens/hooks depend only on these.
 * Today they are backed by SQLite; later a sync-aware implementation can replace them.
 */
export interface SettingsRepository {
  getAll(): Promise<Settings>;
  set<K extends keyof Settings>(key: K, value: Settings[K]): Promise<void>;
}

export interface ExerciseRepository {
  /** All non-deleted exercises (library is small; filtering happens in src/domain). */
  list(): Promise<Exercise[]>;
  /** A non-deleted exercise, or null. */
  get(id: string): Promise<Exercise | null>;
  setFavorite(id: string, favorite: boolean): Promise<void>;
  /**
   * Create or update a custom exercise with a caller-chosen id. Idempotent: saving the
   * same id twice (double tap, retry) never creates a duplicate.
   */
  saveCustom(id: string, input: ValidCustomExercise): Promise<void>;
  /** Soft-delete a custom exercise. Default exercises cannot be deleted. Past workouts keep their snapshot. */
  deleteCustom(id: string): Promise<void>;
}

export type NewWorkoutExercise = {
  /** Caller-generated id: re-sending the same add never duplicates. */
  id: string;
  exercise: Exercise;
  restSeconds: number;
};

export interface WorkoutRepository {
  /** The single active (unfinished, non-deleted) workout with exercises and sets, or null. */
  getActive(): Promise<Workout | null>;
  /** Completed, non-deleted workouts, newest first, with exercises (snapshots) and sets. */
  listCompleted(): Promise<Workout[]>;
  /** One completed, non-deleted workout, or null. */
  getCompleted(id: string): Promise<Workout | null>;
  /**
   * Start a workout with a caller-chosen id. Idempotent for the same id.
   * Throws ActiveWorkoutExistsError if a different workout is already active.
   */
  start(id: string, name: string, startedAt: number): Promise<void>;
  /**
   * Start a workout from a program day in one transaction: the workout, its exercises
   * (snapshot + targets) and the prefilled planned sets. Same rules as `start`.
   */
  startFromPlan(input: PlannedWorkoutStart): Promise<void>;
  /** The most recent completed workout of a program that was started from one of its days. */
  lastProgramDay(programId: string): Promise<{ dayId: string; startedAt: number } | null>;
  /** Append exercises (snapshotting library data) to the end of the workout. */
  addExercises(workoutId: string, items: NewWorkoutExercise[]): Promise<void>;
  /**
   * Soft-delete a workout and everything in it: discarding an active workout or deleting one
   * from history. Statistics are computed from rows, so they update automatically.
   */
  discard(workoutId: string): Promise<void>;
  /** Rename / change notes of a completed workout. */
  updateDetails(workoutId: string, input: { name: string; notes: string | null }): Promise<void>;
  /** Completed sets of one library exercise across completed workouts, grouped per workout, newest first. */
  exerciseHistory(exerciseId: string): Promise<ExerciseSession[]>;
  /**
   * The newest name snapshot of an exercise in completed workouts, or null if it never
   * appeared. Lets the app show the history of an exercise deleted from the library.
   */
  exerciseSnapshotName(exerciseId: string): Promise<{ nameEn: string; nameAr: string } | null>;
  /** Start time of the most recent completed workout, or null if there is none. */
  lastCompletedStartedAt(): Promise<number | null>;

  /** Insert a set with a caller-chosen id and position. Idempotent for the same id. */
  addSet(set: NewSet): Promise<void>;
  /** Update fields of a set. Completing stamps completed_at; un-completing clears it. */
  updateSet(id: string, patch: SetPatch, at: number): Promise<void>;
  deleteSet(id: string): Promise<void>;
  /** Undo a deleteSet. */
  restoreSet(id: string): Promise<void>;

  /** Pause the workout clock at `at`. No-op if already paused. */
  pause(workoutId: string, at: number): Promise<void>;
  /** Resume: adds the paused span to paused_total_ms. No-op if not paused. */
  resume(workoutId: string, at: number): Promise<void>;
  /** Persist a new exercise order (ids in display order). */
  reorderExercises(workoutId: string, orderedIds: string[]): Promise<void>;
  /** Soft-delete one exercise (and its sets) from a workout. */
  removeExercise(workoutExerciseId: string): Promise<void>;
  /**
   * Complete an active workout: status → completed, ended_at set, pause folded into the
   * total, rest timer cleared. Idempotent: finishing an already completed workout does nothing.
   */
  finish(workoutId: string, input: { name: string; notes: string | null; endedAt: number }): Promise<void>;

  /** Persist (or clear with null) the rest timer of a workout. */
  setRestTimer(workoutId: string, timer: RestTimer | null): Promise<void>;
  /** Change the planned rest time of one exercise in a workout. */
  setExerciseRest(workoutExerciseId: string, seconds: number): Promise<void>;

  /** Most recent completed, non-deleted performance per exercise, excluding one workout. */
  lastPerformances(exerciseIds: string[], excludeWorkoutId: string | null): Promise<Record<string, LastPerformance>>;
}

export type PlannedWorkoutStart = {
  id: string;
  name: string;
  startedAt: number;
  programId: string;
  programName: string;
  dayId: string;
  dayName: string;
  exercises: {
    id: string;
    plan: ProgramExercise;
    /** Prefilled (not completed) working sets, in order. */
    sets: { id: string; weightKg: number | null; reps: number | null }[];
  }[];
};

export type NewSet = {
  id: string;
  workoutExerciseId: string;
  position: number;
  setType: SetType;
  weightKg: number | null;
  reps: number | null;
};

export interface ProgramRepository {
  /** All non-deleted programs (active and archived) with their days and planned exercises. */
  list(): Promise<Program[]>;
  get(id: string): Promise<Program | null>;
  /**
   * Create or update a program's details with a caller-chosen id (idempotent).
   * A new program becomes the current one when there is no current program yet.
   */
  saveDetails(id: string, input: ValidProgramDetails): Promise<void>;
  /** Make this the single current program (null = no current program). Archived programs can't be current. */
  setCurrent(id: string | null): Promise<void>;
  /** Archive (also stops being current) or restore. */
  setArchived(id: string, archived: boolean): Promise<void>;
  /** Deep copy (details, days, planned exercises) under a caller-chosen id. Idempotent for the same newId. */
  duplicate(sourceId: string, newId: string, name: string): Promise<void>;
  /** Soft-delete the program, its days and planned exercises. Past workouts are untouched. */
  remove(id: string): Promise<void>;

  /** Append a day with a caller-chosen id (idempotent). */
  addDay(programId: string, dayId: string, name: string, isRest: boolean): Promise<void>;
  updateDay(dayId: string, patch: Partial<Pick<ProgramDay, 'name' | 'isRest' | 'notes'>>): Promise<void>;
  reorderDays(programId: string, orderedIds: string[]): Promise<void>;
  /** Soft-delete a day and its planned exercises. */
  removeDay(dayId: string): Promise<void>;

  /** Append exercises to a day (snapshotting library data). Idempotent per item id. */
  addDayExercises(dayId: string, items: NewProgramExercise[]): Promise<void>;
  updateDayExercise(id: string, patch: PlanPatch): Promise<void>;
  reorderDayExercises(dayId: string, orderedIds: string[]): Promise<void>;
  removeDayExercise(id: string): Promise<void>;
}

export type NewProgramExercise = {
  id: string;
  exercise: Exercise;
  targetSets: number;
  repMin: number | null;
  repMax: number | null;
  restSeconds: number | null;
};

export interface DiagnosticsRepository {
  info(): Promise<DiagnosticsInfo>;
  /**
   * Permanently erase everything the user created (SPEC §12.4): workouts, programs, custom
   * exercises, favourites and settings/profile — a real delete, not a soft one, in one
   * transaction (all or nothing). The built-in exercise library stays.
   */
  deleteAllData(): Promise<void>;
}
