/**
 * Muscle analytics (SPEC §11.1, §11.3). Working sets = completed, non-warm-up sets.
 * Primary and secondary involvement are kept apart; the combined figure is an ESTIMATE:
 * primary × 1 + secondary × 0.5 (screens must say so). No "balanced / unbalanced" verdicts:
 * that depends on the user's goals (§11.3).
 */
import type { Workout } from '@/data/types';
import { inPeriod, type Period } from './analytics';
import { MUSCLES, type Muscle } from './catalog';
import { startOfWeek } from './dashboard';
import { addDays, todayIso, toIsoDate } from './program';

export const SECONDARY_WEIGHT = 0.5;

export const MUSCLE_RANGES = ['7d', '30d', '12w'] as const;
export type MuscleRange = (typeof MUSCLE_RANGES)[number];
const RANGE_DAYS: Record<MuscleRange, number> = { '7d': 7, '30d': 30, '12w': 84 };

/** Rolling period ending today, and its length in weeks (for per-week averages). */
export function musclePeriod(range: MuscleRange, now: number): { period: Period; weeks: number } {
  const to = todayIso(now);
  const days = RANGE_DAYS[range];
  return { period: { from: addDays(to, -(days - 1)), to }, weeks: days / 7 };
}

const workingSets = (sets: Workout['exercises'][number]['sets']) =>
  sets.filter((s) => s.isCompleted && s.setType !== 'warmup').length;

export type MuscleRow = {
  muscle: Muscle;
  primarySets: number;
  secondarySets: number;
  /** primary + secondary × 0.5 */
  estimated: number;
  /** Workouts in which the muscle got at least one working set (either role). */
  workouts: number;
  /** Share of all estimated sets in the period, 0–100 (null when nothing was trained). */
  share: number | null;
};

/** One row per muscle (all of them, untrained ones included), most estimated sets first. */
export function muscleBreakdown(workouts: Workout[], period: Period): MuscleRow[] {
  const rows = new Map<Muscle, MuscleRow>(
    MUSCLES.map((m) => [m, { muscle: m, primarySets: 0, secondarySets: 0, estimated: 0, workouts: 0, share: null }]),
  );
  for (const w of workouts) {
    if (!inPeriod(w, period)) continue;
    const touched = new Set<Muscle>();
    for (const we of w.exercises) {
      const n = workingSets(we.sets);
      if (n === 0) continue;
      const p = rows.get(we.primaryMuscle);
      if (p) {
        p.primarySets += n;
        touched.add(we.primaryMuscle);
      }
      for (const m of new Set(we.secondaryMuscles)) {
        if (m === we.primaryMuscle) continue;
        const s = rows.get(m);
        if (!s) continue;
        s.secondarySets += n;
        touched.add(m);
      }
    }
    for (const m of touched) rows.get(m)!.workouts += 1;
  }
  const list = [...rows.values()];
  for (const r of list) r.estimated = r.primarySets + r.secondarySets * SECONDARY_WEIGHT;
  const total = list.reduce((s, r) => s + r.estimated, 0);
  for (const r of list) r.share = total > 0 ? Math.round((r.estimated / total) * 100) : null;
  return list.sort((a, b) => b.estimated - a.estimated || MUSCLES.indexOf(a.muscle) - MUSCLES.indexOf(b.muscle));
}

export type MuscleExercise = { exerciseId: string; nameEn: string; nameAr: string; primarySets: number; secondarySets: number };

export type MuscleDetail = {
  row: MuscleRow;
  /** Exercises that worked the muscle in the period, most estimated sets first. */
  exercises: MuscleExercise[];
  /** Estimated sets per calendar week, the last `weeks` weeks, oldest first. */
  weekly: { from: string; estimated: number; isCurrent: boolean }[];
};

export function muscleDetail(
  workouts: Workout[],
  muscle: Muscle,
  period: Period,
  now: number,
  weekStartsOn: number,
  weeks = 12,
): MuscleDetail {
  const row = muscleBreakdown(workouts, period).find((r) => r.muscle === muscle)!;
  const byExercise = new Map<string, MuscleExercise>();
  const currentWeek = toIsoDate(new Date(startOfWeek(now, weekStartsOn)));
  const weekly = Array.from({ length: weeks }, (_, i) => ({
    from: addDays(currentWeek, -7 * (weeks - 1 - i)),
    estimated: 0,
    isCurrent: i === weeks - 1,
  }));
  // newest first so the newest snapshot name wins
  for (const w of [...workouts].sort((a, b) => b.startedAt - a.startedAt)) {
    const day = todayIso(w.startedAt);
    const bucket = weekly.find((b) => day >= b.from && day <= addDays(b.from, 6));
    const counted = inPeriod(w, period);
    for (const we of w.exercises) {
      const n = workingSets(we.sets);
      if (n === 0) continue;
      const primary = we.primaryMuscle === muscle;
      const secondary = !primary && we.secondaryMuscles.includes(muscle);
      if (!primary && !secondary) continue;
      if (bucket) bucket.estimated += primary ? n : n * SECONDARY_WEIGHT;
      if (!counted) continue;
      let e = byExercise.get(we.exerciseId);
      if (!e) {
        e = { exerciseId: we.exerciseId, nameEn: we.nameEn, nameAr: we.nameAr, primarySets: 0, secondarySets: 0 };
        byExercise.set(we.exerciseId, e);
      }
      if (primary) e.primarySets += n;
      else e.secondarySets += n;
    }
  }
  const est = (e: MuscleExercise) => e.primarySets + e.secondarySets * SECONDARY_WEIGHT;
  return { row, exercises: [...byExercise.values()].sort((a, b) => est(b) - est(a)), weekly };
}

export const HEAT_LEVELS = 5;

/**
 * Colour step for the muscle map: 0 = not trained, 1…5 = share of the most-trained muscle
 * (relative to this period, so the map always uses its full range).
 */
export function heatLevel(value: number, max: number): number {
  if (value <= 0 || max <= 0) return 0;
  return Math.min(HEAT_LEVELS, Math.max(1, Math.ceil((value / max) * HEAT_LEVELS)));
}

/** Sets per week, rounded to one decimal (display helper kept pure for tests). */
export const perWeek = (sets: number, weeks: number) => Math.round((sets / weeks) * 10) / 10;
