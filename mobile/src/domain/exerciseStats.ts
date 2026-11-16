/**
 * Per-exercise statistics, always computed from the stored rows (SPEC §14):
 * only completed sets of completed, non-deleted workouts are passed in, and warm-up sets
 * never count as a "best". Editing or deleting an old workout therefore updates these
 * numbers automatically.
 */
import type { ExerciseSession, WorkoutSet } from '@/data/types';

export type BestSet = { weightKg: number; reps: number; startedAt: number; workoutId: string };

export type ExerciseStats = {
  sessions: number;
  lastPerformedAt: number | null;
  /** Heaviest working set (ties → more reps). null when every set was at 0 kg (bodyweight). */
  bestWeight: BestSet | null;
  /** Most reps in one working set (ties → heavier). */
  bestReps: BestSet | null;
};

const counts = (s: WorkoutSet) =>
  s.isCompleted && s.setType !== 'warmup' && s.weightKg !== null && s.reps !== null;

export function exerciseStats(sessions: ExerciseSession[]): ExerciseStats {
  let bestWeight: BestSet | null = null;
  let bestReps: BestSet | null = null;
  let lastPerformedAt: number | null = null;
  for (const session of sessions) {
    if (lastPerformedAt === null || session.startedAt > lastPerformedAt) lastPerformedAt = session.startedAt;
    for (const s of session.sets) {
      if (!counts(s)) continue;
      const cand: BestSet = {
        weightKg: s.weightKg as number,
        reps: s.reps as number,
        startedAt: session.startedAt,
        workoutId: session.workoutId,
      };
      if (
        cand.weightKg > 0 &&
        (!bestWeight || cand.weightKg > bestWeight.weightKg || (cand.weightKg === bestWeight.weightKg && cand.reps > bestWeight.reps))
      ) {
        bestWeight = cand;
      }
      if (!bestReps || cand.reps > bestReps.reps || (cand.reps === bestReps.reps && cand.weightKg > bestReps.weightKg)) {
        bestReps = cand;
      }
    }
  }
  return { sessions: sessions.length, lastPerformedAt, bestWeight, bestReps };
}
