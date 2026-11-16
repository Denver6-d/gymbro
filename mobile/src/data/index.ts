/**
 * Single access point for persistence. Swap implementations here (e.g. a sync-aware
 * repository) without touching any screen.
 */
import type {
  DiagnosticsRepository,
  ExerciseRepository,
  ProgramRepository,
  SettingsRepository,
  WorkoutRepository,
} from './repositories';
import { sqliteDiagnosticsRepo } from './sqlite/diagnosticsRepo';
import { sqliteExerciseRepo } from './sqlite/exerciseRepo';
import { sqliteProgramRepo } from './sqlite/programRepo';
import { sqliteSettingsRepo } from './sqlite/settingsRepo';
import { sqliteWorkoutRepo } from './sqlite/workoutRepo';

export const repos: {
  settings: SettingsRepository;
  exercises: ExerciseRepository;
  workouts: WorkoutRepository;
  programs: ProgramRepository;
  diagnostics: DiagnosticsRepository;
} = {
  settings: sqliteSettingsRepo,
  exercises: sqliteExerciseRepo,
  workouts: sqliteWorkoutRepo,
  programs: sqliteProgramRepo,
  diagnostics: sqliteDiagnosticsRepo,
};

export * from './types';
export * from './errors';
