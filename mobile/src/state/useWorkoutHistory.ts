import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { repos, type ExerciseSession, type SetPatch, type Workout, type WorkoutSet } from '@/data';
import { nowMs } from '@/data/ids';
import { exerciseStats, type ExerciseStats } from '@/domain/exerciseStats';
import { computeRecords, type RecordsResult } from '@/domain/records';
import { summarizeWorkout, type WorkoutSummary } from '@/domain/volume';
import { useActiveWorkout } from './ActiveWorkoutContext';
import type { SaveStatus } from './SettingsContext';

export type HistoryItem = { workout: Workout; summary: WorkoutSummary };

type ListState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; items: HistoryItem[] };

const toItem = (workout: Workout): HistoryItem => ({
  workout,
  // Completed workouts always have endedAt; the fallback only guards bad data.
  summary: summarizeWorkout(workout, workout.endedAt ?? workout.startedAt),
});

/**
 * Completed workouts, newest first. Reloads whenever the screen gains focus (e.g. after
 * finishing or editing a workout); keeps showing the previous list while reloading.
 */
export function useWorkoutHistory() {
  const [state, setState] = useState<ListState>({ status: 'loading' });
  const hasData = useRef(false);

  const load = useCallback(() => {
    let cancelled = false;
    if (!hasData.current) setState({ status: 'loading' });
    repos.workouts
      .listCompleted()
      .then((ws) => {
        if (cancelled) return;
        hasData.current = true;
        setState({ status: 'ready', items: ws.map(toItem) });
      })
      .catch((err) => {
        console.warn('Failed to load history', err);
        if (!cancelled && !hasData.current) setState({ status: 'error' });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useFocusEffect(load);
  return { state, reload: load };
}

type DetailState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'notFound' }
  | { status: 'ready'; item: HistoryItem };

const mapSets = (w: Workout, fn: (s: WorkoutSet) => WorkoutSet | null): Workout => ({
  ...w,
  exercises: w.exercises.map((we) => ({
    ...we,
    sets: we.sets.map(fn).filter((s): s is WorkoutSet => s !== null),
  })),
});

const completedCount = (w: Workout) =>
  w.exercises.reduce((n, we) => n + we.sets.filter((s) => s.isCompleted).length, 0);

/**
 * One completed workout by id, with editing. Edits are optimistic and written strictly in
 * order; after any failed write the workout is re-read so the screen shows what is saved.
 */
export function useWorkoutDetail(id: string | undefined) {
  const [state, setState] = useState<DetailState>({ status: 'loading' });
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const workoutRef = useRef<Workout | null>(null);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const pending = useRef(0);
  const failed = useRef(false);
  const { notifyHistoryChanged } = useActiveWorkout();

  const show = useCallback((w: Workout | null) => {
    workoutRef.current = w;
    setState(w ? { status: 'ready', item: toItem(w) } : { status: 'notFound' });
  }, []);

  const fetch = useCallback(async () => {
    show(id ? await repos.workouts.getCompleted(id) : null);
  }, [id, show]);

  const load = useCallback(() => {
    let cancelled = false;
    // Wait for queued writes so a reload never shows data older than the user's edits.
    queue.current
      .then(() => (cancelled ? undefined : fetch()))
      .catch((err) => {
        console.warn('Failed to load workout', err);
        if (!cancelled && !workoutRef.current) setState({ status: 'error' });
      });
    return () => {
      cancelled = true;
    };
  }, [fetch]);

  useFocusEffect(load);

  const enqueue = useCallback(
    (op: () => Promise<void>): Promise<boolean> => {
      pending.current += 1;
      setSaveStatus('saving');
      const result = queue.current.then(async () => {
        let ok = true;
        try {
          await op();
        } catch (err) {
          console.warn('History edit failed', err);
          ok = false;
          failed.current = true;
        }
        pending.current -= 1;
        if (ok) notifyHistoryChanged();
        if (pending.current === 0) {
          if (failed.current) {
            failed.current = false;
            setSaveStatus('error');
            await fetch().catch(() => undefined);
          } else {
            setSaveStatus('saved');
          }
        }
        return ok;
      });
      queue.current = result.then(() => undefined);
      return result;
    },
    [fetch, notifyHistoryChanged],
  );

  const optimistic = useCallback(
    (apply: (w: Workout) => Workout, op: () => Promise<void>) => {
      const w = workoutRef.current;
      if (!w) return;
      show(apply(w));
      void enqueue(op);
    },
    [enqueue, show],
  );

  /** True if this set is the workout's only completed set (a saved workout must keep one). */
  const isLastCompleted = useCallback((setId: string) => {
    const w = workoutRef.current;
    if (!w || completedCount(w) !== 1) return false;
    return w.exercises.some((we) => we.sets.some((s) => s.id === setId && s.isCompleted));
  }, []);

  const updateSet = useCallback(
    (setId: string, patch: SetPatch) => {
      const at = nowMs();
      optimistic(
        (w) =>
          mapSets(w, (s) =>
            s.id !== setId
              ? s
              : {
                  ...s,
                  ...patch,
                  completedAt: patch.isCompleted === undefined ? s.completedAt : patch.isCompleted ? at : null,
                  updatedAt: at,
                },
          ),
        () => repos.workouts.updateSet(setId, patch, at),
      );
    },
    [optimistic],
  );

  const deleteSet = useCallback(
    (setId: string) => {
      optimistic(
        (w) => mapSets(w, (s) => (s.id === setId ? null : s)),
        () => repos.workouts.deleteSet(setId),
      );
    },
    [optimistic],
  );

  const updateDetails = useCallback(
    (name: string, notes: string | null) => {
      optimistic(
        (w) => ({ ...w, name, notes }),
        () => repos.workouts.updateDetails(workoutRef.current?.id ?? '', { name, notes }),
      );
    },
    [optimistic],
  );

  /** Soft-delete the whole workout. Resolves false if it could not be deleted. */
  const deleteWorkout = useCallback(async () => {
    const w = workoutRef.current;
    if (!w) return false;
    return enqueue(() => repos.workouts.discard(w.id));
  }, [enqueue]);

  return { state, reload: load, saveStatus, isLastCompleted, updateSet, deleteSet, updateDetails, deleteWorkout };
}

type StatsState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; stats: ExerciseStats; sessions: ExerciseSession[]; records: RecordsResult };

/** History + stats of one library exercise; reloads on focus (e.g. after editing a workout). */
export function useExerciseStats(exerciseId: string | undefined) {
  const [state, setState] = useState<StatsState>({ status: 'loading' });

  const load = useCallback(() => {
    let cancelled = false;
    if (!exerciseId) {
      // No exercise → no history: show the empty state instead of loading forever.
      setState({ status: 'ready', stats: exerciseStats([]), sessions: [], records: computeRecords([]) });
      return;
    }
    repos.workouts
      .exerciseHistory(exerciseId)
      .then((sessions) => {
        if (!cancelled) {
          setState({ status: 'ready', stats: exerciseStats(sessions), sessions, records: computeRecords(sessions) });
        }
      })
      .catch((err) => {
        console.warn('Failed to load exercise stats', err);
        if (!cancelled) setState({ status: 'error' });
      });
    return () => {
      cancelled = true;
    };
  }, [exerciseId]);

  useFocusEffect(load);
  return { state, reload: load };
}
