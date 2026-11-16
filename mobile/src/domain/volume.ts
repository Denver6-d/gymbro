/**
 * Training-volume rules (SPEC §9.3, §14):
 *  - set volume = weight × reps (kg)
 *  - only COMPLETED sets count; incomplete sets never enter final statistics
 *  - warm-up sets are excluded from working volume by default
 *  - weight and volume are different things and are reported separately
 */
import type { Workout, WorkoutSet } from '@/data/types';
import { elapsedMs } from './workoutTime';

export type VolumeOptions = { includeWarmups: boolean };
export const DEFAULT_VOLUME_OPTIONS: VolumeOptions = { includeWarmups: false };

export function countsForVolume(s: WorkoutSet, opts: VolumeOptions = DEFAULT_VOLUME_OPTIONS): boolean {
  if (!s.isCompleted) return false;
  if (s.setType === 'warmup' && !opts.includeWarmups) return false;
  return s.weightKg !== null && s.reps !== null;
}

export function setVolumeKg(s: WorkoutSet, opts: VolumeOptions = DEFAULT_VOLUME_OPTIONS): number {
  return countsForVolume(s, opts) ? (s.weightKg as number) * (s.reps as number) : 0;
}

export function setsVolumeKg(sets: WorkoutSet[], opts: VolumeOptions = DEFAULT_VOLUME_OPTIONS): number {
  return sets.reduce((sum, s) => sum + setVolumeKg(s, opts), 0);
}

export type WorkoutSummary = {
  durationMs: number;
  /** Exercises with at least one completed set. */
  exercisesDone: number;
  /** All completed sets, warm-ups included (they were performed). */
  completedSets: number;
  completedWarmupSets: number;
  /** Working volume in kg (completed, non-warm-up sets). */
  volumeKg: number;
};

/**
 * Progress through the workout's sets, for the progress ring: completed sets (same count as
 * WorkoutSummary.completedSets, warm-ups included) out of all sets added so far.
 */
export function setsProgress(w: Workout): { done: number; total: number; fraction: number } {
  let done = 0;
  let total = 0;
  for (const we of w.exercises) {
    total += we.sets.length;
    done += we.sets.filter((s) => s.isCompleted).length;
  }
  return { done, total, fraction: total > 0 ? done / total : 0 };
}

export function summarizeWorkout(w: Workout, now: number, opts: VolumeOptions = DEFAULT_VOLUME_OPTIONS): WorkoutSummary {
  let exercisesDone = 0;
  let completedSets = 0;
  let completedWarmupSets = 0;
  let volumeKg = 0;
  for (const we of w.exercises) {
    const done = we.sets.filter((s) => s.isCompleted);
    if (done.length > 0) exercisesDone += 1;
    completedSets += done.length;
    completedWarmupSets += done.filter((s) => s.setType === 'warmup').length;
    volumeKg += setsVolumeKg(we.sets, opts);
  }
  return { durationMs: elapsedMs(w, now), exercisesDone, completedSets, completedWarmupSets, volumeKg };
}
