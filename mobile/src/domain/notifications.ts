/**
 * Notifications & reminders (SPEC §13): useful, never annoying, each type switchable on its own.
 * Pure rules only; scheduling lives in src/platform.
 *  - Rest timer done (system notification while the app is in the background).
 *  - New personal record (in-app message during the workout).
 *  - Weekly goal reached (message on the finish screen).
 *  - Training reminder: chosen weekdays at a chosen time.
 *  - Come-back reminder: once, N days after the last workout — never repeated while away.
 * Reminders are off by default; the in-workout messages are on.
 */
export type NotificationPrefs = {
  restTimer: boolean;
  records: boolean;
  goal: boolean;
  /** Weekly workouts goal; null = no goal. */
  weeklyGoal: number | null;
  reminder: { enabled: boolean; /** 0 = Sunday … 6 = Saturday */ days: number[]; hour: number; minute: number };
  comeback: { enabled: boolean; afterDays: number };
};

export const GOAL_RANGE = [1, 14] as const;
export const COMEBACK_RANGE = [2, 30] as const;
export const COMEBACK_HOUR = 18;

export const DEFAULT_NOTIFICATION_PREFS: NotificationPrefs = {
  restTimer: true,
  records: true,
  goal: true,
  weeklyGoal: null,
  reminder: { enabled: false, days: [], hour: 18, minute: 0 },
  comeback: { enabled: false, afterDays: 4 },
};

const isInt = (v: unknown, lo: number, hi: number): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi;
const bool = (v: unknown, d: boolean) => (typeof v === 'boolean' ? v : d);

/** Tolerant reader for stored JSON. */
export function sanitizeNotificationPrefs(raw: unknown): NotificationPrefs {
  const d = DEFAULT_NOTIFICATION_PREFS;
  if (!raw || typeof raw !== 'object') return d;
  const r = raw as Record<string, unknown>;
  const rem = (r.reminder ?? {}) as Record<string, unknown>;
  const cb = (r.comeback ?? {}) as Record<string, unknown>;
  const days = Array.isArray(rem.days) ? [...new Set(rem.days.filter((x): x is number => isInt(x, 0, 6)))].sort() : [];
  return {
    restTimer: bool(r.restTimer, d.restTimer),
    records: bool(r.records, d.records),
    goal: bool(r.goal, d.goal),
    weeklyGoal: isInt(r.weeklyGoal, GOAL_RANGE[0], GOAL_RANGE[1]) ? r.weeklyGoal : null,
    reminder: {
      enabled: bool(rem.enabled, false) && days.length > 0,
      days,
      hour: isInt(rem.hour, 0, 23) ? rem.hour : d.reminder.hour,
      minute: isInt(rem.minute, 0, 59) ? rem.minute : d.reminder.minute,
    },
    comeback: {
      enabled: bool(cb.enabled, false),
      afterDays: isInt(cb.afterDays, COMEBACK_RANGE[0], COMEBACK_RANGE[1]) ? cb.afterDays : d.comeback.afterDays,
    },
  };
}

/** expo-notifications weekly triggers count weekdays 1 = Sunday … 7 = Saturday. */
export const expoWeekday = (day: number) => day + 1;

/**
 * When to send the come-back reminder: `afterDays` calendar days after the day of the last
 * workout, at 18:00 local time. null when there is no workout yet, or that moment has already
 * passed (the user is in the app right now — no catch-up nagging).
 */
export function comebackAt(lastWorkoutStartedAt: number | null, afterDays: number, now: number): number | null {
  if (lastWorkoutStartedAt === null) return null;
  const d = new Date(lastWorkoutStartedAt);
  const at = new Date(d.getFullYear(), d.getMonth(), d.getDate() + afterDays, COMEBACK_HOUR, 0).getTime();
  return at > now ? at : null;
}

/** True only for the workout that brings this week's count exactly to the goal (celebrate once). */
export const goalJustReached = (workoutsThisWeek: number, goal: number | null) => goal !== null && workoutsThisWeek === goal;

/** "18:05" for display. */
export const formatClock = (hour: number, minute: number) => `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
