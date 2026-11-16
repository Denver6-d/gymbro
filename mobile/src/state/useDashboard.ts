import { useMemo } from 'react';
import { buildDashboard, weekStartFor, type Dashboard } from '@/domain/dashboard';
import { summarizeWorkout } from '@/domain/volume';
import { useAppLocale } from '@/i18n/LocaleContext';
import { useCompletedWorkouts } from './useCompletedWorkouts';
import type { HistoryItem } from './useWorkoutHistory';

export const RECENT_COUNT = 3;

type State =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; dashboard: Dashboard; recent: HistoryItem[]; total: number };

/** Dashboard numbers from completed workouts. */
export function useDashboard() {
  const { language } = useAppLocale();
  const { workouts, error, now, reload } = useCompletedWorkouts();

  const state = useMemo<State>(() => {
    if (workouts) {
      const dashboard = buildDashboard(workouts, now, weekStartFor(language));
      // listCompleted is newest first.
      const recent = workouts
        .slice(0, RECENT_COUNT)
        .map((w) => ({ workout: w, summary: summarizeWorkout(w, w.endedAt ?? w.startedAt) }));
      return { status: 'ready', dashboard, recent, total: workouts.length };
    }
    return error ? { status: 'error' } : { status: 'loading' };
  }, [workouts, error, now, language]);

  return { state, reload };
}
