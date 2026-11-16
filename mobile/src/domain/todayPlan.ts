/**
 * "Today's workout" (SPEC §3.2): where the user is in the program cycle.
 *
 * Rules:
 *  - The cycle continues from the last program day the user actually completed.
 *  - Rest days that follow it are "used up" by calendar days that have passed since then.
 *    Trained yesterday on day 3, day 4 is rest → today is a rest day. Three days later → day 5.
 *  - Nothing completed yet (or that day was since deleted) → the first training day.
 *  The user can always start any other day; this is only a suggestion.
 */
import type { ProgramDay } from '@/data/types';

export type LastProgramWorkout = { dayId: string; startedAt: number };

export type TodaySuggestion =
  | { status: 'noTraining' }
  | { status: 'train'; day: ProgramDay }
  | { status: 'rest'; restDay: ProgramDay; day: ProgramDay }
  | { status: 'doneToday'; lastDay: ProgramDay; day: ProgramDay };

const DAY_MS = 86_400_000;

/** Whole local calendar days from a to b (DST-safe). */
export function calendarDaysBetween(a: number, b: number): number {
  const da = new Date(a);
  const db = new Date(b);
  const ma = new Date(da.getFullYear(), da.getMonth(), da.getDate()).getTime();
  const mb = new Date(db.getFullYear(), db.getMonth(), db.getDate()).getTime();
  return Math.round((mb - ma) / DAY_MS);
}

export function suggestToday(days: ProgramDay[], last: LastProgramWorkout | null, now: number): TodaySuggestion {
  const n = days.length;
  if (!days.some((d) => !d.isRest)) return { status: 'noTraining' };

  const firstTrainingFrom = (start: number) => {
    for (let k = 0; k < n; k++) {
      const idx = (start + k) % n;
      if (!days[idx].isRest) return { idx, restsBefore: k };
    }
    return { idx: 0, restsBefore: 0 }; // unreachable: there is at least one training day
  };

  const i = last ? days.findIndex((d) => d.id === last.dayId) : -1;
  if (!last || i < 0) return { status: 'train', day: days[firstTrainingFrom(0).idx] };

  const { idx: t, restsBefore: k } = firstTrainingFrom((i + 1) % n);
  const since = calendarDaysBetween(last.startedAt, now);
  if (since <= 0) return { status: 'doneToday', lastDay: days[i], day: days[t] };
  if (since <= k) return { status: 'rest', restDay: days[(i + since) % n], day: days[t] };
  return { status: 'train', day: days[t] };
}
