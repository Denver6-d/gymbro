/**
 * First-launch flow and the daily welcome screen. Pure functions only (tested in Node).
 *
 * Order on launch:
 *  1. Profile never completed → welcome ("مرحبا") then the mandatory profile form.
 *  2. Profile done, guided tour not finished or skipped yet → the tour.
 *  3. Otherwise, first open of a new local calendar day → the daily welcome screen.
 * The first-launch flow itself counts as today's greeting, so the daily screen never shows
 * on top of it or right after it.
 */
import { isIsoDate } from './program';
import { calendarDaysBetween } from './todayPlan';

export type OnboardingPrefs = {
  /** The guided tour was finished or skipped (replayable from Settings). */
  tourDone: boolean;
  /** Local date (YYYY-MM-DD) the daily welcome screen was last shown. */
  lastGreetingDate: string | null;
};

export const DEFAULT_ONBOARDING_PREFS: OnboardingPrefs = { tourDone: false, lastGreetingDate: null };

/** Tolerant reader for stored JSON. */
export function sanitizeOnboardingPrefs(raw: unknown): OnboardingPrefs {
  if (!raw || typeof raw !== 'object') return DEFAULT_ONBOARDING_PREFS;
  const r = raw as Record<string, unknown>;
  return {
    tourDone: r.tourDone === true,
    lastGreetingDate: typeof r.lastGreetingDate === 'string' && isIsoDate(r.lastGreetingDate) ? r.lastGreetingDate : null,
  };
}

export type LaunchStage = 'welcome' | 'tour' | 'greeting' | 'none';

/** What to show when the app opens (or comes back to the foreground). */
export function launchStage(input: { profileComplete: boolean; prefs: OnboardingPrefs; today: string }): LaunchStage {
  if (!input.profileComplete) return 'welcome';
  if (!input.prefs.tourDone) return 'tour';
  return shouldGreet(input.prefs, input.today) ? 'greeting' : 'none';
}

/** Once per local calendar day. A date in the "future" (clock moved back) also counts as a new day. */
export const shouldGreet = (prefs: OnboardingPrefs, today: string) => prefs.lastGreetingDate !== today;

export type GreetingState = 'planned' | 'comeback' | 'streak' | 'firstDay';

/** Calendar days without a workout after which the greeting becomes a gentle come-back. */
export const COMEBACK_DAYS = 4;

export type GreetingInput = {
  /** Calendar days since the last completed workout (0 = today), null if there is none yet. */
  daysSinceLast: number | null;
  /** The current program suggests a training day today (not done yet). */
  plannedToday: boolean;
  /** Completed workouts in the last STREAK_WINDOW_DAYS calendar days (today included). */
  recentWorkouts: number;
};

/** Praise needs evidence: at least STREAK_MIN_WORKOUTS workouts within this many days. */
export const STREAK_WINDOW_DAYS = 14;
export const STREAK_MIN_WORKOUTS = 2;

/**
 * Greeting input from the start times of completed workouts. Days are LOCAL calendar days,
 * not 24-hour spans: a workout at 23:50 is "yesterday" at 00:10.
 */
export function greetingInputFrom(workoutStarts: number[], plannedToday: boolean, now: number): GreetingInput {
  const days = workoutStarts.map((t) => calendarDaysBetween(t, now));
  return {
    // A start "in the future" (clock moved back) counts as today.
    daysSinceLast: days.length ? Math.max(0, Math.min(...days)) : null,
    plannedToday,
    recentWorkouts: days.filter((d) => d < STREAK_WINDOW_DAYS).length,
  };
}

/**
 * Which kind of message to show. A long break wins over the plan (welcoming someone back
 * matters more than "ready as usual?"); otherwise a planned day; otherwise praise — but only
 * when there really is a run of training. A single recent workout gets the gentle
 * "good to see you" line instead of a claim of consistency.
 */
export function greetingState(i: GreetingInput): GreetingState {
  if (i.daysSinceLast === null) return 'firstDay';
  if (i.daysSinceLast >= COMEBACK_DAYS) return 'comeback';
  if (i.plannedToday) return 'planned';
  return i.recentWorkouts >= STREAK_MIN_WORKOUTS ? 'streak' : 'comeback';
}

/** Number of message variants per state (each language has exactly this many). */
export const GREETING_VARIANTS = 4;

/** Rotates the variant once per calendar day (same message all day, a different one tomorrow). */
export function greetingVariant(today: string, count: number = GREETING_VARIANTS): number {
  const [y, m, d] = today.split('-').map(Number);
  const dayNumber = Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
  return ((dayNumber % count) + count) % count;
}
