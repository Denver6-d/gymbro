/**
 * Dashboard numbers (SPEC §3), all derived from completed workouts on every load (§14):
 * nothing is stored, so editing or deleting a workout updates everything and nothing is
 * counted twice. Only completed sets count; warm-ups are excluded from volume and muscle sets.
 */
import type { ExerciseSession, Language, Workout } from '@/data/types';
import type { Muscle } from './catalog';
import { bestPerType, computeRecords, type RecordEvent } from './records';
import { calendarDaysBetween } from './todayPlan';
import { summarizeWorkout } from './volume';
import { elapsedMs } from './workoutTime';

const DAY_MS = 86_400_000;

/** Local midnight of the day containing ms. */
export function startOfDay(ms: number): number {
  const d = new Date(ms);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

/** Local midnight `n` calendar days after `dayStart` (DST-safe). */
export function addCalendarDays(dayStart: number, n: number): number {
  const d = new Date(dayStart);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n).getTime();
}

/** Start of the week containing ms. weekStartsOn: 0 = Sunday … 6 = Saturday. */
export function startOfWeek(ms: number, weekStartsOn: number): number {
  const day = startOfDay(ms);
  const back = (new Date(day).getDay() - weekStartsOn + 7) % 7;
  return addCalendarDays(day, -back);
}

const endOf = (w: Workout) => w.endedAt ?? w.startedAt;

export type WeekDay = { dayStart: number; workouts: number; durationMs: number; isToday: boolean; isFuture: boolean };

export type WeekActivity = {
  days: WeekDay[];
  workouts: number;
  durationMs: number;
  /** Distinct library exercises with at least one completed set. */
  exercises: number;
  completedSets: number;
  trainingDays: number;
  /** Days of this week that have passed (today included) without a workout. */
  restDays: number;
};

/** The current calendar week (§3.3). A workout belongs to the day it started. */
export function weekActivity(workouts: Workout[], now: number, weekStartsOn: number): WeekActivity {
  const start = startOfWeek(now, weekStartsOn);
  const today = startOfDay(now);
  const days: WeekDay[] = Array.from({ length: 7 }, (_, i) => {
    const dayStart = addCalendarDays(start, i);
    return { dayStart, workouts: 0, durationMs: 0, isToday: dayStart === today, isFuture: dayStart > today };
  });
  const exerciseIds = new Set<string>();
  let completedSets = 0;
  let count = 0;
  let durationMs = 0;
  for (const w of workouts) {
    const i = calendarDaysBetween(start, w.startedAt);
    if (i < 0 || i > 6) continue;
    const d = elapsedMs(w, endOf(w));
    days[i].workouts += 1;
    days[i].durationMs += d;
    count += 1;
    durationMs += d;
    for (const we of w.exercises) {
      const done = we.sets.filter((s) => s.isCompleted).length;
      if (done > 0) exerciseIds.add(we.exerciseId);
      completedSets += done;
    }
  }
  const trainingDays = days.filter((d) => d.workouts > 0).length;
  const passed = days.filter((d) => !d.isFuture).length;
  return {
    days,
    workouts: count,
    durationMs,
    exercises: exerciseIds.size,
    completedSets,
    trainingDays,
    restDays: passed - days.filter((d) => !d.isFuture && d.workouts > 0).length,
  };
}

/**
 * Consecutive calendar weeks with at least one workout (§3.4 "streak").
 * Weeks, not days: rest days are part of training and must not break a streak.
 * The current week counts once trained; until then it does not break the streak either.
 */
export function weekStreak(workouts: Workout[], now: number, weekStartsOn: number): number {
  const weeks = new Set(workouts.map((w) => startOfWeek(w.startedAt, weekStartsOn)));
  let week = startOfWeek(now, weekStartsOn);
  if (!weeks.has(week)) week = startOfWeek(week - DAY_MS, weekStartsOn);
  let streak = 0;
  while (weeks.has(week)) {
    streak += 1;
    week = startOfWeek(week - DAY_MS, weekStartsOn);
  }
  return streak;
}

/**
 * Sets per muscle (§11): primary muscle × 1, each secondary muscle × 0.5. An estimate —
 * screens must say so. Completed non-warm-up sets only.
 */
export function muscleSets(workouts: Workout[]): Map<Muscle, number> {
  const out = new Map<Muscle, number>();
  const add = (m: Muscle, n: number) => out.set(m, (out.get(m) ?? 0) + n);
  for (const w of workouts) {
    for (const we of w.exercises) {
      const n = we.sets.filter((s) => s.isCompleted && s.setType !== 'warmup').length;
      if (n === 0) continue;
      add(we.primaryMuscle, n);
      for (const m of we.secondaryMuscles) if (m !== we.primaryMuscle) add(m, n * 0.5);
    }
  }
  return out;
}

export function topMuscle(workouts: Workout[]): { muscle: Muscle; sets: number } | null {
  let best: { muscle: Muscle; sets: number } | null = null;
  for (const [muscle, sets] of muscleSets(workouts)) if (!best || sets > best.sets) best = { muscle, sets };
  return best;
}

export type ExerciseSessions = { exerciseId: string; nameEn: string; nameAr: string; sessions: ExerciseSession[] };

/** Completed workouts regrouped per library exercise (same shape the repository's history uses). */
export function sessionsByExercise(workouts: Workout[]): ExerciseSessions[] {
  const byId = new Map<string, ExerciseSessions>();
  // Newest workout first so the newest snapshot name wins.
  for (const w of [...workouts].sort((a, b) => b.startedAt - a.startedAt)) {
    for (const we of w.exercises) {
      const done = we.sets.filter((s) => s.isCompleted);
      if (done.length === 0) continue;
      let entry = byId.get(we.exerciseId);
      if (!entry) {
        entry = { exerciseId: we.exerciseId, nameEn: we.nameEn, nameAr: we.nameAr, sessions: [] };
        byId.set(we.exerciseId, entry);
      }
      const same = entry.sessions.find((s) => s.workoutId === w.id);
      if (same) same.sets.push(...done);
      else entry.sessions.push({ workoutId: w.id, workoutName: w.name, startedAt: w.startedAt, sets: [...done] });
    }
  }
  return [...byId.values()];
}

/** A record that counts as an achievement: not a baseline, and "reps at a weight" only at 0 kg. */
const isAchievement = (e: RecordEvent) => e.previous !== null && (e.type !== 'repsAtWeight' || e.weightKg === 0);

export type ExerciseRecord = { exerciseId: string; nameEn: string; nameAr: string; event: RecordEvent };

export type RecordsOverview = {
  /** Records ever broken: one per type, exercise and workout (baselines excluded). */
  total: number;
  /** One per exercise and workout, most important type first, newest first, since `since`. */
  recent: ExerciseRecord[];
};

const TYPE_ORDER: RecordEvent['type'][] = ['weight', 'e1rm', 'repsAtWeight', 'setVolume', 'sessionVolume'];

export function recordsOverview(groups: ExerciseSessions[], since: number): RecordsOverview {
  let total = 0;
  const recent: ExerciseRecord[] = [];
  for (const g of groups) {
    const events = computeRecords(g.sessions).history.filter(isAchievement);
    const byWorkout = new Map<string, RecordEvent[]>();
    for (const e of events) byWorkout.set(e.workoutId, [...(byWorkout.get(e.workoutId) ?? []), e]);
    for (const evs of byWorkout.values()) {
      // One per record type per workout — the same unit the finish summary shows.
      const merged = bestPerType(evs);
      total += merged.length;
      if (merged.length === 0 || merged[0].startedAt < since) continue;
      const best = merged.sort((a, b) => TYPE_ORDER.indexOf(a.type) - TYPE_ORDER.indexOf(b.type))[0];
      recent.push({ exerciseId: g.exerciseId, nameEn: g.nameEn, nameAr: g.nameAr, event: best });
    }
  }
  recent.sort((a, b) => b.event.startedAt - a.event.startedAt || TYPE_ORDER.indexOf(a.event.type) - TYPE_ORDER.indexOf(b.event.type));
  return { total, recent };
}

export type QuickStats = {
  workouts: number;
  volumeKg: number;
  durationMs: number;
  records: number;
  streakWeeks: number;
  topMuscle: { muscle: Muscle; sets: number } | null;
};

export type VolumeTrend = { currentKg: number; previousKg: number; percent: number };

/**
 * Working volume of the last 7 days vs the 7 days before (§3.6 "weekly volume rose").
 * Rolling windows, so a half-finished calendar week is never compared to a full one.
 * Only reported when both windows have training and the rise is meaningful: at least 5%, and
 * at most 300% (beyond that the earlier window was too light to be a fair comparison) (§3.6, §14.9).
 */
export function volumeTrend(workouts: Workout[], now: number): VolumeTrend | null {
  const today = startOfDay(now);
  const curStart = addCalendarDays(today, -6);
  const prevStart = addCalendarDays(today, -13);
  let currentKg = 0;
  let previousKg = 0;
  for (const w of workouts) {
    const v = summarizeWorkout(w, endOf(w)).volumeKg;
    if (w.startedAt >= curStart) currentKg += v;
    else if (w.startedAt >= prevStart) previousKg += v;
  }
  if (previousKg <= 0 || currentKg <= previousKg) return null;
  const percent = Math.round(((currentKg - previousKg) / previousKg) * 100);
  // A tiny rise is noise; a huge one means the earlier week was too light to compare with.
  if (percent < TREND_MIN_PERCENT || percent > TREND_MAX_PERCENT) return null;
  return { currentKg, previousKg, percent };
}

export const TREND_MIN_PERCENT = 5;
export const TREND_MAX_PERCENT = 300;

export type Dashboard = {
  stats: QuickStats;
  week: WeekActivity;
  /** Records broken in the last 7 days. */
  recentRecords: ExerciseRecord[];
  volumeTrend: VolumeTrend | null;
  last: Workout | null;
  /** Calendar days since the last workout (0 = today). */
  daysSinceLast: number | null;
};

export const HIGHLIGHT_DAYS = 7;

/** Everything the dashboard shows. `workouts` = completed workouts (any order). */
export function buildDashboard(workouts: Workout[], now: number, weekStartsOn: number): Dashboard {
  let volumeKg = 0;
  let durationMs = 0;
  let last: Workout | null = null;
  for (const w of workouts) {
    const s = summarizeWorkout(w, endOf(w));
    volumeKg += s.volumeKg;
    durationMs += s.durationMs;
    if (!last || w.startedAt > last.startedAt) last = w;
  }
  const records = recordsOverview(sessionsByExercise(workouts), addCalendarDays(startOfDay(now), -(HIGHLIGHT_DAYS - 1)));
  return {
    stats: {
      workouts: workouts.length,
      volumeKg,
      durationMs,
      records: records.total,
      streakWeeks: weekStreak(workouts, now, weekStartsOn),
      topMuscle: topMuscle(workouts),
    },
    week: weekActivity(workouts, now, weekStartsOn),
    recentRecords: records.recent,
    volumeTrend: volumeTrend(workouts, now),
    last,
    daysSinceLast: last ? calendarDaysBetween(last.startedAt, now) : null,
  };
}

/** Saturday-first weeks in Arabic, Monday-first (ISO) in English. */
export const weekStartFor = (language: Language) => (language === 'ar' ? 6 : 1);
