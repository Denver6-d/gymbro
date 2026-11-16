import type { Difficulty, Equipment, Movement, Muscle } from '@/domain/catalog';
import { EMPTY_PROFILE, type Profile } from '@/domain/profile';

import { DEFAULT_NOTIFICATION_PREFS, type NotificationPrefs } from '@/domain/notifications';

import { DEFAULT_NUTRITION_PREFS, type NutritionPrefs } from '@/domain/nutrition';

import { DEFAULT_ONBOARDING_PREFS, type OnboardingPrefs } from '@/domain/onboarding';

export type { NotificationPrefs, NutritionPrefs, OnboardingPrefs, Profile };
import type { RestTimer } from '@/domain/restTimer';

export type { RestTimer };

export type Language = 'en' | 'ar';

export type Exercise = {
  id: string;
  nameEn: string;
  nameAr: string;
  primaryMuscle: Muscle;
  secondaryMuscles: Muscle[];
  equipment: Equipment;
  movement: Movement;
  difficulty: Difficulty;
  descriptionEn: string | null;
  descriptionAr: string | null;
  notes: string | null;
  isCustom: boolean;
  isFavorite: boolean;
  createdAt: number;
  updatedAt: number;
};
export type WeightUnit = 'kg' | 'lb';

/** Stored as text so new types can be added later without a schema change (SPEC §7.4). */
export type SetType = 'working' | 'warmup' | 'drop' | 'failure';

export type WorkoutSet = {
  id: string;
  workoutExerciseId: string;
  position: number;
  setType: SetType;
  /** Always kilograms. null = not entered yet. */
  weightKg: number | null;
  reps: number | null;
  isCompleted: boolean;
  completedAt: number | null;
  note: string | null;
  createdAt: number;
  updatedAt: number;
};

/** An exercise inside a workout, with a snapshot of the library data at the time it was added. */
export type WorkoutExercise = {
  id: string;
  workoutId: string;
  exerciseId: string;
  position: number;
  nameEn: string;
  nameAr: string;
  primaryMuscle: Muscle;
  secondaryMuscles: Muscle[];
  equipment: Equipment;
  restSeconds: number | null;
  notes: string | null;
  /** Plan targets copied from the program when the workout started (null for free workouts). */
  targetSets: number | null;
  repMin: number | null;
  repMax: number | null;
  targetWeightKg: number | null;
  sets: WorkoutSet[];
  createdAt: number;
  updatedAt: number;
};

/** What the user did for an exercise the last time it appeared in a completed workout. */
export type LastPerformance = {
  workoutId: string;
  startedAt: number;
  /** Completed sets only, in order. */
  sets: { setType: SetType; weightKg: number | null; reps: number | null }[];
};

/** One completed workout's completed sets for a single library exercise. */
export type ExerciseSession = {
  workoutId: string;
  workoutName: string;
  startedAt: number;
  sets: WorkoutSet[];
};

export type SetPatch = Partial<Pick<WorkoutSet, 'setType' | 'weightKg' | 'reps' | 'isCompleted' | 'note'>>;

export type WorkoutStatus = 'active' | 'completed';

export type Workout = {
  id: string;
  name: string;
  status: WorkoutStatus;
  startedAt: number;
  endedAt: number | null;
  pausedAt: number | null;
  pausedTotalMs: number;
  notes: string | null;
  programId: string | null;
  /** Snapshot of the program/day this workout was started from (kept if the program changes). */
  programName: string | null;
  programDayId: string | null;
  programDayName: string | null;
  /** Current rest timer of an active workout, or null. */
  restTimer: RestTimer | null;
  exercises: WorkoutExercise[];
  createdAt: number;
  updatedAt: number;
};

export type ProgramStatus = 'active' | 'archived';

/** One planned exercise inside a program day (a plan, not a record). */
export type ProgramExercise = {
  id: string;
  programDayId: string;
  exerciseId: string;
  position: number;
  /** Snapshot of the library exercise when it was added (kept if it is later deleted). */
  nameEn: string;
  nameAr: string;
  primaryMuscle: Muscle;
  secondaryMuscles: Muscle[];
  equipment: Equipment;
  targetSets: number;
  repMin: number | null;
  repMax: number | null;
  restSeconds: number | null;
  /** Always kilograms. */
  targetWeightKg: number | null;
  notes: string | null;
  createdAt: number;
  updatedAt: number;
};

export type ProgramDay = {
  id: string;
  programId: string;
  position: number;
  name: string;
  isRest: boolean;
  notes: string | null;
  exercises: ProgramExercise[];
  createdAt: number;
  updatedAt: number;
};

export type Program = {
  id: string;
  name: string;
  description: string | null;
  /** One of PROGRAM_COLORS. */
  color: string;
  /** Local calendar dates, YYYY-MM-DD. */
  startDate: string | null;
  endDate: string | null;
  status: ProgramStatus;
  /** The single program the user is following now. */
  isCurrent: boolean;
  days: ProgramDay[];
  createdAt: number;
  updatedAt: number;
};

export type Settings = {
  /** null = follow the device language. */
  language: Language | null;
  weightUnit: WeightUnit;
  defaultRestSeconds: number;
  autoStartRest: boolean;
  /** 'system' follows the phone's light/dark setting. */
  theme: ThemePreference;
  profile: Profile;
  notifications: NotificationPrefs;
  /** Nutrition estimate choices (activity level, goal); body data comes from the profile. */
  nutrition: NutritionPrefs;
  /** First-launch tour and daily welcome screen bookkeeping. */
  onboarding: OnboardingPrefs;
};

export type ThemePreference = 'system' | 'light' | 'dark';

export const DEFAULT_SETTINGS: Settings = {
  language: null,
  weightUnit: 'kg',
  defaultRestSeconds: 90,
  autoStartRest: true,
  theme: 'system',
  profile: EMPTY_PROFILE,
  notifications: DEFAULT_NOTIFICATION_PREFS,
  nutrition: DEFAULT_NUTRITION_PREFS,
  onboarding: DEFAULT_ONBOARDING_PREFS,
};

export const REST_MIN_SECONDS = 15;
export const REST_MAX_SECONDS = 600;

export type DiagnosticsInfo = {
  schemaVersion: number;
  counts: Record<string, number>;
};
