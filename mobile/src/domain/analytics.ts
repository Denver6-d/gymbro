/**
 * Training volume over time (SPEC §9.3) and period comparison (§9.5).
 * Everything is derived from completed workouts on each load (§14). A workout belongs to the
 * calendar day it started. Periods are inclusive local calendar days ("YYYY-MM-DD").
 */
import type { Workout } from '@/data/types';
import type { Muscle } from './catalog';
import { muscleSets, startOfWeek } from './dashboard';
import { weightKey } from './exerciseProgress';
import { addDays, addMonths, isoToMs, todayIso, toIsoDate } from './program';
import { summarizeWorkout, type VolumeOptions } from './volume';

const endOf = (w: Workout) => w.endedAt ?? w.startedAt;

// ── Volume over time ────────────────────────────────────────────────────────────────

export type BucketSize = 'week' | 'month';

export type VolumeBucket = { from: string; to: string; volumeKg: number; workouts: number; isCurrent: boolean };

/** The last `count` weeks or months up to and including the current one, oldest first. */
export function volumeBuckets(
  workouts: Workout[],
  size: BucketSize,
  count: number,
  now: number,
  weekStartsOn: number,
  opts: VolumeOptions,
): VolumeBucket[] {
  const today = todayIso(now);
  const currentStart =
    size === 'week' ? toIsoDate(new Date(startOfWeek(now, weekStartsOn))) : `${today.slice(0, 8)}01`;
  const buckets: VolumeBucket[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const from = size === 'week' ? addDays(currentStart, -7 * i) : addMonths(currentStart, -i);
    const to = size === 'week' ? addDays(from, 6) : addDays(addMonths(from, 1), -1);
    buckets.push({ from, to, volumeKg: 0, workouts: 0, isCurrent: i === 0 });
  }
  for (const w of workouts) {
    const day = todayIso(w.startedAt);
    const b = buckets.find((x) => day >= x.from && day <= x.to);
    if (!b) continue;
    b.volumeKg += summarizeWorkout(w, endOf(w), opts).volumeKg;
    b.workouts += 1;
  }
  return buckets;
}

// ── Periods ─────────────────────────────────────────────────────────────────────────

export type Period = { from: string; to: string };

export const COMPARE_PRESETS = ['week', 'month', 'days30', 'custom'] as const;
export type ComparePreset = (typeof COMPARE_PRESETS)[number];

export const periodDays = (p: Period) => Math.round((isoToMs(addDays(p.to, 1)) - isoToMs(p.from)) / 86_400_000);

export type PeriodPair = {
  current: Period;
  previous: Period;
  /** The current week/month is unfinished, so the previous one was cut to the same elapsed days. */
  partial: boolean;
  /**
   * Fair to show ▲/▼ and percentages (§14.9). Whole calendar months are always comparable;
   * an UNFINISHED month that cannot be matched day for day (March 29–30 vs a 28-day February)
   * is not, and screens then show the totals only.
   */
  comparable: boolean;
};

/**
 * Current vs previous period for a preset — always like for like (§14.9): an unfinished week
 * or month is compared with the SAME number of days from the start of the previous one
 * (Sat–Mon this week vs Sat–Mon last week), never with a whole period.
 */
export function presetPeriods(preset: Exclude<ComparePreset, 'custom'>, now: number, weekStartsOn: number): PeriodPair {
  const today = todayIso(now);
  if (preset === 'week') {
    const from = toIsoDate(new Date(startOfWeek(now, weekStartsOn)));
    const elapsed = periodDays({ from, to: today });
    const prevFrom = addDays(from, -7);
    return {
      current: { from, to: today },
      previous: { from: prevFrom, to: addDays(prevFrom, elapsed - 1) },
      partial: elapsed < 7,
      comparable: true,
    };
  }
  if (preset === 'month') {
    const from = `${today.slice(0, 8)}01`;
    const monthEnd = addDays(addMonths(from, 1), -1);
    const prevFrom = addMonths(from, -1);
    const prevEnd = addDays(from, -1);
    const partial = today !== monthEnd;
    const current = { from, to: today };
    const sameDays = addDays(prevFrom, periodDays(current) - 1);
    const previous = { from: prevFrom, to: partial && sameDays < prevEnd ? sameDays : prevEnd };
    return { current, previous, partial, comparable: !partial || periodDays(current) === periodDays(previous) };
  }
  const from = addDays(today, -29);
  return {
    current: { from, to: today },
    previous: { from: addDays(from, -30), to: addDays(from, -1) },
    partial: false,
    comparable: true,
  };
}

/**
 * Whether two custom periods can be compared with percentages and ▲/▼: same length, and the
 * first one is not still running into the future. Otherwise screens show the raw numbers only.
 */
export function customComparable(a: Period, b: Period, today: string): { sameLength: boolean; endsInFuture: boolean } {
  return { sameLength: periodDays(a) === periodDays(b), endsInFuture: a.to > today || b.to > today };
}

export const inPeriod = (w: Workout, p: Period) => {
  const day = todayIso(w.startedAt);
  return day >= p.from && day <= p.to;
};

export type PeriodStats = {
  workouts: number;
  /** Completed sets, warm-ups included (they were performed), as in workout summaries. */
  sets: number;
  volumeKg: number;
  durationMs: number;
  muscles: Map<Muscle, number>;
  /** Heaviest completed working set per exercise. */
  topWeights: Map<string, { nameEn: string; nameAr: string; kg: number }>;
};

export function periodStats(workouts: Workout[], p: Period, opts: VolumeOptions): PeriodStats {
  const ws = workouts.filter((w) => inPeriod(w, p));
  const topWeights: PeriodStats['topWeights'] = new Map();
  let sets = 0;
  let volumeKg = 0;
  let durationMs = 0;
  for (const w of ws) {
    const s = summarizeWorkout(w, endOf(w), opts);
    sets += s.completedSets;
    volumeKg += s.volumeKg;
    durationMs += s.durationMs;
    for (const we of w.exercises) {
      for (const x of we.sets) {
        if (!x.isCompleted || x.setType === 'warmup' || x.weightKg === null || x.reps === null || x.weightKg <= 0) continue;
        const cur = topWeights.get(we.exerciseId);
        if (!cur || x.weightKg > cur.kg) topWeights.set(we.exerciseId, { nameEn: we.nameEn, nameAr: we.nameAr, kg: x.weightKg });
      }
    }
  }
  return { workouts: ws.length, sets, volumeKg, durationMs, muscles: muscleSets(ws), topWeights };
}

export type Delta = { current: number; previous: number; diff: number; percent: number | null };

/** percent is null when the previous value is 0: "+∞%" is not a meaningful claim (§14.9). */
export function delta(current: number, previous: number): Delta {
  const diff = current - previous;
  return { current, previous, diff, percent: previous > 0 ? Math.round((diff / previous) * 100) : null };
}

export type WeightChange = { exerciseId: string; nameEn: string; nameAr: string; current: number; previous: number; diff: number };

export type Comparison = {
  workouts: Delta;
  sets: Delta;
  volumeKg: Delta;
  durationMs: Delta;
  /** Exercises trained in BOTH periods, biggest change first (only comparable ones). */
  weights: WeightChange[];
  /** Muscles trained in either period, by current sets, then previous. */
  muscles: { muscle: Muscle; current: number; previous: number }[];
};

export function comparePeriods(workouts: Workout[], current: Period, previous: Period, opts: VolumeOptions): Comparison {
  const a = periodStats(workouts, current, opts);
  const b = periodStats(workouts, previous, opts);
  const weights: WeightChange[] = [];
  for (const [id, cur] of a.topWeights) {
    const prev = b.topWeights.get(id);
    if (!prev) continue;
    // weightKey: the same plate weight typed in kg once and lb once must not show a fake change.
    const diff = weightKey(cur.kg) - weightKey(prev.kg);
    weights.push({ exerciseId: id, nameEn: cur.nameEn, nameAr: cur.nameAr, current: cur.kg, previous: prev.kg, diff: Math.abs(diff) < 0.01 ? 0 : diff });
  }
  weights.sort((x, y) => Math.abs(y.diff) - Math.abs(x.diff) || y.current - x.current);
  const names = new Set<Muscle>([...a.muscles.keys(), ...b.muscles.keys()]);
  const muscles = [...names]
    .map((m) => ({ muscle: m, current: a.muscles.get(m) ?? 0, previous: b.muscles.get(m) ?? 0 }))
    .sort((x, y) => y.current - x.current || y.previous - x.previous);
  return {
    workouts: delta(a.workouts, b.workouts),
    sets: delta(a.sets, b.sets),
    volumeKg: delta(a.volumeKg, b.volumeKg),
    durationMs: delta(a.durationMs, b.durationMs),
    weights,
    muscles,
  };
}

/** A custom period must be a real range: from ≤ to. */
export const validPeriod = (p: Period) => p.from <= p.to;
