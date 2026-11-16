import type { Workout } from '@/data/types';
import type { Muscle } from './catalog';
import { addCalendarDays, startOfDay } from './dashboard';
import { normalize } from './exerciseSearch';
import type { WorkoutSummary } from './volume';

export const DATE_PRESETS = ['7d', '30d', '90d', '365d'] as const;
export type DatePreset = (typeof DATE_PRESETS)[number];

export const DURATION_BUCKETS = ['lt30', '30to60', '60to90', 'gt90'] as const;
export type DurationBucket = (typeof DURATION_BUCKETS)[number];

export type HistoryFilter = {
  date: DatePreset | null;
  /** Free text matched against exercise names (Arabic and English) in the workout. */
  exerciseQuery: string;
  /** Workouts with a performed exercise whose primary muscle is this one. */
  muscle: Muscle | null;
  duration: DurationBucket | null;
  /** A program id, FREE_WORKOUTS for workouts started without a program, or null for all. */
  program: string | null;
};

export const FREE_WORKOUTS = 'free';

export const EMPTY_HISTORY_FILTER: HistoryFilter = { date: null, exerciseQuery: '', muscle: null, duration: null, program: null };

/**
 * Programs that appear in history, newest first, named as they were when last used
 * (from the workout snapshot), so deleted or renamed programs still show up correctly.
 */
export function historyPrograms(items: { workout: Workout }[]): { id: string; name: string }[] {
  const seen = new Map<string, string>();
  for (const { workout: w } of items) {
    if (w.programId && !seen.has(w.programId)) seen.set(w.programId, w.programName ?? '—');
  }
  return [...seen].map(([id, name]) => ({ id, name }));
}

const MIN = 60_000;
const DAYS: Record<DatePreset, number> = { '7d': 7, '30d': 30, '90d': 90, '365d': 365 };

function inBucket(ms: number, b: DurationBucket): boolean {
  switch (b) {
    case 'lt30':
      return ms < 30 * MIN;
    case '30to60':
      return ms >= 30 * MIN && ms < 60 * MIN;
    case '60to90':
      return ms >= 60 * MIN && ms < 90 * MIN;
    case 'gt90':
      return ms >= 90 * MIN;
  }
}

export function historyFilterCount(f: HistoryFilter): number {
  return (f.date ? 1 : 0) + (f.exerciseQuery.trim() ? 1 : 0) + (f.muscle ? 1 : 0) + (f.duration ? 1 : 0) + (f.program ? 1 : 0);
}

export function filterHistory<T extends { workout: Workout; summary: WorkoutSummary }>(
  items: T[],
  f: HistoryFilter,
  now: number,
): T[] {
  const q = normalize(f.exerciseQuery);
  // Calendar days, today included (same rule as the dashboard's "last 7 days"; DST-safe).
  const since = f.date ? addCalendarDays(startOfDay(now), -(DAYS[f.date] - 1)) : null;
  return items.filter(({ workout: w, summary }) => {
    if (since !== null && w.startedAt < since) return false;
    if (f.duration && !inBucket(summary.durationMs, f.duration)) return false;
    if (f.program === FREE_WORKOUTS ? w.programId !== null : f.program !== null && w.programId !== f.program) return false;
    // Only exercises actually performed (≥1 completed set) count for exercise/muscle filters.
    const performed = w.exercises.filter((we) => we.sets.some((s) => s.isCompleted));
    if (f.muscle && !performed.some((we) => we.primaryMuscle === f.muscle)) return false;
    if (q && !performed.some((we) => normalize(we.nameEn).includes(q) || normalize(we.nameAr).includes(q))) return false;
    return true;
  });
}
