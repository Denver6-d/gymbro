import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { repos, type Exercise } from '@/data';

type State =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'notFound' }
  /** Removed from the library but still in the workout history (shown read-only). */
  | { status: 'deleted'; nameEn: string; nameAr: string }
  | { status: 'ready'; exercise: Exercise };

/** One exercise by id; reloads on focus (e.g. after returning from the edit form). */
export function useExercise(id: string | undefined) {
  const [state, setState] = useState<State>({ status: 'loading' });
  const [favoriteError, setFavoriteError] = useState(false);

  const load = useCallback(() => {
    let cancelled = false;
    if (!id) {
      setState({ status: 'notFound' });
      return;
    }
    (async (): Promise<State> => {
      const exercise = await repos.exercises.get(id);
      if (exercise) return { status: 'ready', exercise };
      const snap = await repos.workouts.exerciseSnapshotName(id);
      return snap ? { status: 'deleted', ...snap } : { status: 'notFound' };
    })()
      .then((s) => {
        if (!cancelled) setState(s);
      })
      .catch((err) => {
        console.warn('Failed to load exercise', err);
        if (!cancelled) setState({ status: 'error' });
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  useFocusEffect(load);

  const setFav = (isFavorite: boolean) =>
    setState((s) => (s.status === 'ready' ? { ...s, exercise: { ...s.exercise, isFavorite } } : s));

  const toggleFavorite = useCallback(async () => {
    if (state.status !== 'ready') return;
    const next = !state.exercise.isFavorite;
    setFavoriteError(false);
    setFav(next);
    try {
      await repos.exercises.setFavorite(state.exercise.id, next);
    } catch (err) {
      console.warn('Failed to save favorite', err);
      setFav(!next);
      setFavoriteError(true);
    }
  }, [state]);

  return { state, reload: load, toggleFavorite, favoriteError };
}
