import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { repos, type Workout } from '@/data';
import { useOnForeground } from './useOnForeground';

/**
 * All completed workouts (newest first) plus the moment they were loaded. Reloads on screen
 * focus and when the app returns to the foreground; keeps the old data while reloading.
 */
export function useCompletedWorkouts() {
  const [workouts, setWorkouts] = useState<Workout[] | null>(null);
  const [error, setError] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const hasData = useRef(false);

  const load = useCallback(() => {
    let cancelled = false;
    repos.workouts
      .listCompleted()
      .then((ws) => {
        if (cancelled) return;
        hasData.current = true;
        setNow(Date.now());
        setWorkouts(ws);
        setError(false);
      })
      .catch((err) => {
        console.warn('Failed to load workouts', err);
        if (!cancelled && !hasData.current) setError(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useFocusEffect(load);
  useOnForeground(load);
  return { workouts, error, now, reload: load };
}
