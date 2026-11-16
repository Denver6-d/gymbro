/**
 * Per-exercise progress over time (SPEC §9.1, §9.2, §9.4): one point per completed workout.
 * Completed WORKING sets only (warm-ups and unfinished sets never count, §14).
 *  - weight: heaviest set that session (what was lifted — not necessarily the best performance)
 *  - e1rm:   best Epley estimate that session (estimated; sets above 12 reps ignored)
 *  - reps:   most reps that session AT ONE CHOSEN WEIGHT (reps are only comparable at equal weight)
 *  - volume: that exercise's working volume in the session (Σ weight × reps)
 */
import type { ExerciseSession, WorkoutSet } from '@/data/types';
import { addMonths, isoToMs, todayIso } from './program';
import { estimate1RM } from './records';

export const PROGRESS_METRICS = ['weight', 'e1rm', 'reps', 'volume'] as const;
export type ProgressMetric = (typeof PROGRESS_METRICS)[number];

export const PROGRESS_RANGES = ['3m', '6m', '1y', 'all'] as const;
export type ProgressRange = (typeof PROGRESS_RANGES)[number];

export type ProgressPoint = {
  workoutId: string;
  startedAt: number;
  value: number;
  /** The set behind the value (null for volume). */
  weightKg: number | null;
  reps: number | null;
};

const working = (s: WorkoutSet) =>
  s.isCompleted && s.setType !== 'warmup' && s.weightKg !== null && s.reps !== null && s.reps >= 1;

/** Weight key: avoids float noise from unit conversion (same rule as records). */
export const weightKey = (kg: number) => Math.round(kg * 100) / 100;

/** Weights used in working sets, most sessions first (ties: heavier first). */
export function weightsUsed(sessions: ExerciseSession[]): number[] {
  const count = new Map<number, number>();
  for (const s of sessions) {
    const inSession = new Set(s.sets.filter(working).map((x) => weightKey(x.weightKg as number)));
    for (const w of inSession) count.set(w, (count.get(w) ?? 0) + 1);
  }
  return [...count.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0]).map(([w]) => w);
}

/** Points oldest → newest. `repsWeightKg` is required for the reps metric. */
export function progressPoints(
  sessions: ExerciseSession[],
  metric: ProgressMetric,
  repsWeightKg: number | null = null,
): ProgressPoint[] {
  const out: ProgressPoint[] = [];
  for (const s of [...sessions].sort((a, b) => a.startedAt - b.startedAt)) {
    const sets = s.sets.filter(working);
    const top: { p: ProgressPoint | null } = { p: null };
    const offer = (value: number | null, set: WorkoutSet | null) => {
      if (value === null || value <= 0) return;
      if (!top.p || value > top.p.value) {
        top.p = { workoutId: s.workoutId, startedAt: s.startedAt, value, weightKg: set?.weightKg ?? null, reps: set?.reps ?? null };
      }
    };
    if (metric === 'volume') {
      offer(sets.reduce((sum, x) => sum + (x.weightKg as number) * (x.reps as number), 0), null);
    } else {
      for (const x of sets) {
        const w = x.weightKg as number;
        const r = x.reps as number;
        if (metric === 'weight') offer(w, x);
        else if (metric === 'e1rm') offer(estimate1RM(w, r), x);
        else if (repsWeightKg !== null && weightKey(w) === weightKey(repsWeightKg)) offer(r, x);
      }
    }
    if (top.p) out.push(top.p);
  }
  return out;
}

const MONTHS: Record<Exclude<ProgressRange, 'all'>, number> = { '3m': 3, '6m': 6, '1y': 12 };

/**
 * Points inside the range ending now: calendar months back from today, the day clamped to the
 * month's end (May 31 − 3 months = Feb 28, not "Feb 31" = Mar 3).
 */
export function inRange(points: ProgressPoint[], range: ProgressRange, now: number): ProgressPoint[] {
  if (range === 'all') return points;
  const from = isoToMs(addMonths(todayIso(now), -MONTHS[range]));
  return points.filter((p) => p.startedAt >= from);
}

export type ProgressChange = { first: ProgressPoint; last: ProgressPoint; best: ProgressPoint; diff: number; percent: number | null };

/**
 * First vs last point of the shown range, plus the best. null with fewer than 2 sessions:
 * a single point proves no trend (§14.9).
 */
export function progressChange(points: ProgressPoint[]): ProgressChange | null {
  if (points.length < 2) return null;
  const first = points[0];
  const last = points[points.length - 1];
  const best = points.reduce((b, p) => (p.value > b.value ? p : b), first);
  const raw = last.value - first.value;
  // Below 0.01 is unit-conversion noise (100 lb vs 45.36 kg), not a change.
  const diff = Math.abs(raw) < 0.01 ? 0 : raw;
  return { first, last, best, diff, percent: first.value > 0 ? Math.round((diff / first.value) * 100) : null };
}

/** Rounded axis bounds with a little headroom; a flat series gets a visible band. */
export function axisBounds(values: number[]): { min: number; max: number } {
  if (values.length === 0) return { min: 0, max: 1 };
  let min = Math.min(...values);
  let max = Math.max(...values);
  if (max - min < 1e-9) {
    const pad = Math.max(Math.abs(max) * 0.1, 1);
    min -= pad;
    max += pad;
  } else {
    const pad = (max - min) * 0.1;
    min -= pad;
    max += pad;
  }
  return { min: Math.max(0, min), max };
}

/** Index of the point whose time is closest to `t` (tap → nearest point). */
export function nearestIndex(points: { startedAt: number }[], t: number): number {
  let best = -1;
  let dist = Infinity;
  points.forEach((p, i) => {
    const d = Math.abs(p.startedAt - t);
    if (d < dist) {
      dist = d;
      best = i;
    }
  });
  return best;
}
