import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { repos, type Exercise } from '@/data';

type State =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; exercises: Exercise[] };

/**
 * Exercise library. Reloads on screen focus (keeps showing current data meanwhile).
 * Favorite toggles are optimistic and rolled back if saving fails.
 */
export function useExercises() {
  const [state, setState] = useState<State>({ status: 'loading' });
  const [favoriteError, setFavoriteError] = useState(false);
  const hasData = useRef(false);

  const load = useCallback(() => {
    let cancelled = false;
    if (!hasData.current) setState({ status: 'loading' });
    repos.exercises
      .list()
      .then((exercises) => {
        if (cancelled) return;
        hasData.current = true;
        setState({ status: 'ready', exercises });
      })
      .catch((err) => {
        console.warn('Failed to load exercises', err);
        if (!cancelled && !hasData.current) setState({ status: 'error' });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useFocusEffect(load);

  const patch = (id: string, isFavorite: boolean) =>
    setState((s) =>
      s.status === 'ready'
        ? { ...s, exercises: s.exercises.map((e) => (e.id === id ? { ...e, isFavorite } : e)) }
        : s,
    );

  const toggleFavorite = useCallback(async (id: string, next: boolean) => {
    setFavoriteError(false);
    patch(id, next);
    try {
      await repos.exercises.setFavorite(id, next);
    } catch (err) {
      console.warn('Failed to save favorite', err);
      patch(id, !next);
      setFavoriteError(true);
    }
  }, []);

  return { state, reload: load, toggleFavorite, favoriteError };
}
