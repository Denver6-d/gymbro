import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { repos, type Program } from '@/data';
import { suggestToday, type TodaySuggestion } from '@/domain/todayPlan';
import { useOnForeground } from './useOnForeground';
import { programWritesDrained } from './useProgramEditor';

type State =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; program: Program | null; suggestion: TodaySuggestion | null };

/** The current program and today's suggested day. Reloads on focus. */
export function useTodayPlan() {
  const [state, setState] = useState<State>({ status: 'loading' });
  const hasData = useRef(false);

  const load = useCallback(() => {
    let cancelled = false;
    (async () => {
      // Never read the plan while edits made on the program screens are still being saved.
      await programWritesDrained();
      const program = (await repos.programs.list()).find((p) => p.isCurrent && p.status === 'active') ?? null;
      const last = program ? await repos.workouts.lastProgramDay(program.id) : null;
      return { program, suggestion: program ? suggestToday(program.days, last, Date.now()) : null };
    })()
      .then((r) => {
        if (cancelled) return;
        hasData.current = true;
        setState({ status: 'ready', ...r });
      })
      .catch((err) => {
        console.warn('Failed to load today plan', err);
        if (!cancelled && !hasData.current) setState({ status: 'error' });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useFocusEffect(load);
  useOnForeground(load);
  return { state, reload: load };
}
