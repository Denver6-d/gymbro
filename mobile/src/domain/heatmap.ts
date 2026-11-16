/**
 * Monthly training heatmap. Pure, tested in Node.
 *
 * One cell per local calendar day of the month, laid out in weeks (rows of 7, starting on
 * `weekStartsOn`, blank cells before the 1st and after the last day). Each training day gets an
 * intensity level 1–4 from its working volume relative to the month's busiest day; a day with
 * workouts but no volume (bodyweight sets without weight) is level 1. No workout = level 0.
 */
import { addCalendarDays, startOfDay, startOfWeek } from './dashboard';

export type HeatCell =
  | { blank: true }
  | {
      blank: false;
      /** Local midnight. */
      dayStart: number;
      dayOfMonth: number;
      workouts: number;
      volumeKg: number;
      level: 0 | 1 | 2 | 3 | 4;
      isToday: boolean;
      isFuture: boolean;
    };

export type MonthHeatmap = {
  /** Local midnight of the 1st. */
  monthStart: number;
  weeks: HeatCell[][];
  trainingDays: number;
  maxVolumeKg: number;
};

export const HEAT_LEVELS = 4;

/** Level 0–4 for a day: workouts with no volume still show as level 1. */
export function intensityLevel(workouts: number, volumeKg: number, maxVolumeKg: number): 0 | 1 | 2 | 3 | 4 {
  if (workouts <= 0) return 0;
  if (!(volumeKg > 0) || !(maxVolumeKg > 0)) return 1;
  const l = Math.ceil((volumeKg / maxVolumeKg) * HEAT_LEVELS);
  return Math.min(HEAT_LEVELS, Math.max(1, l)) as 1 | 2 | 3 | 4;
}

/** Local midnight of the 1st of the month containing `ms`, shifted by `offset` months. */
export function monthStartOf(ms: number, offset = 0): number {
  const d = new Date(ms);
  return new Date(d.getFullYear(), d.getMonth() + offset, 1).getTime();
}

export function monthHeatmap(
  workouts: readonly { startedAt: number; volumeKg: number }[],
  anyDayInMonth: number,
  weekStartsOn: number,
  now: number,
): MonthHeatmap {
  const monthStart = monthStartOf(anyDayInMonth);
  const nextMonth = monthStartOf(anyDayInMonth, 1);
  const today = startOfDay(now);

  // Totals per day of this month.
  const perDay = new Map<number, { workouts: number; volumeKg: number }>();
  for (const w of workouts) {
    if (w.startedAt < monthStart || w.startedAt >= nextMonth) continue;
    const key = startOfDay(w.startedAt);
    const cur = perDay.get(key) ?? { workouts: 0, volumeKg: 0 };
    cur.workouts += 1;
    cur.volumeKg += Math.max(0, w.volumeKg || 0);
    perDay.set(key, cur);
  }
  let maxVolumeKg = 0;
  for (const v of perDay.values()) maxVolumeKg = Math.max(maxVolumeKg, v.volumeKg);

  const cells: HeatCell[] = [];
  // Blanks before the 1st, up to the week start.
  const gridStart = startOfWeek(monthStart, weekStartsOn);
  for (let d = gridStart; d < monthStart; d = addCalendarDays(d, 1)) cells.push({ blank: true });
  for (let d = monthStart, n = 1; d < nextMonth; d = addCalendarDays(d, 1), n++) {
    const v = perDay.get(d) ?? { workouts: 0, volumeKg: 0 };
    cells.push({
      blank: false,
      dayStart: d,
      dayOfMonth: n,
      workouts: v.workouts,
      volumeKg: v.volumeKg,
      level: intensityLevel(v.workouts, v.volumeKg, maxVolumeKg),
      isToday: d === today,
      isFuture: d > today,
    });
  }
  while (cells.length % 7 !== 0) cells.push({ blank: true });

  const weeks: HeatCell[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return { monthStart, weeks, trainingDays: perDay.size, maxVolumeKg };
}

/** Total length of a polyline (for drawing a chart line in). */
export function polylineLength(points: readonly { x: number; y: number }[]): number {
  let len = 0;
  for (let i = 1; i < points.length; i++) len += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  return len;
}
