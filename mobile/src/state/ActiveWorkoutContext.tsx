import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  repos,
  type Exercise,
  type ExerciseSession,
  type LastPerformance,
  type Program,
  type ProgramDay,
  type SetPatch,
  type Workout,
  type WorkoutSet,
} from '@/data';
import { newId } from '@/data/ids';
import {
  adjustTimer,
  isRunning,
  pauseTimer,
  resetTimer,
  resumeTimer,
  startTimer,
  type RestTimer,
} from '@/domain/restTimer';
import { bestPerType, computeRecords, recordsInWorkout, type RecordEvent } from '@/domain/records';
import { plannedSetValues, prefillSet } from '@/domain/sets';
import i18n from '@/i18n';
import { cancelRestNotification, scheduleRestNotification } from '@/platform/restNotification';
import { useSettings, type SaveStatus } from './SettingsContext';

type LoadState = { status: 'loading' } | { status: 'error' } | { status: 'ready'; workout: Workout | null };

type ActiveWorkoutValue = {
  state: LoadState;
  /** Status of writes; drives the "Saved ✓ / Couldn't save" indicator. */
  saveStatus: SaveStatus;
  /** Last completed performance per library exercise id (for comparison + prefill). */
  lastPerformance: Record<string, LastPerformance>;
  /** Records broken in this workout, by library exercise id (best event per record type). */
  newRecords: Record<string, RecordEvent[]>;
  /** True once record history is loaded for every exercise in the workout. */
  recordsReady: boolean;
  reload: () => void;
  start: (name: string) => Promise<boolean>;
  startFromDay: (program: Program, day: ProgramDay) => Promise<boolean>;
  addExercises: (exercises: Exercise[]) => Promise<boolean>;
  discard: () => Promise<boolean>;
  addSet: (workoutExerciseId: string) => void;
  updateSet: (setId: string, patch: SetPatch) => void;
  /** Returns the removed set so the UI can offer Undo. */
  deleteSet: (setId: string) => WorkoutSet | null;
  restoreSet: (set: WorkoutSet) => void;
  /** Start a rest countdown. Without an exercise it uses the default rest time. */
  startRest: (workoutExerciseId: string | null) => void;
  pauseRest: () => void;
  resumeRest: () => void;
  resetRest: () => void;
  /** ± seconds; also becomes this exercise's rest time for the next sets. */
  adjustRest: (deltaSeconds: number) => void;
  dismissRest: () => void;
  /** Pause / resume the workout clock (paused time is excluded from the duration). */
  pauseWorkout: () => void;
  resumeWorkout: () => void;
  /** Move an exercise one place up (-1) or down (+1). Affects this workout only. */
  moveExercise: (workoutExerciseId: string, dir: -1 | 1) => void;
  removeExercise: (workoutExerciseId: string) => void;
  /** Save the workout to history. Resolves false if it could not be saved. */
  finish: (name: string, notes: string | null) => Promise<boolean>;
  notifyHistoryChanged: () => void;
};

const Ctx = createContext<ActiveWorkoutValue | null>(null);

// ── Pure helpers that apply a change to the in-memory workout ──
const mapSets = (w: Workout, fn: (s: WorkoutSet) => WorkoutSet | null): Workout => ({
  ...w,
  exercises: w.exercises.map((we) => ({
    ...we,
    sets: we.sets.map(fn).filter((s): s is WorkoutSet => s !== null),
  })),
});

const findSet = (w: Workout, id: string): WorkoutSet | null => {
  for (const we of w.exercises) for (const s of we.sets) if (s.id === id) return s;
  return null;
};

/**
 * App-wide view of the active workout.
 * - Structural changes (start, add exercises, discard) write first, then re-read storage.
 * - Set edits are optimistic: the screen updates instantly, writes run strictly in order
 *   through a queue, and on any failure the workout is re-read so the screen shows exactly
 *   what is saved. Nothing lives only in memory for longer than one write.
 */
export function ActiveWorkoutProvider({ children }: { children: ReactNode }) {
  const { settings } = useSettings();
  const restNotifyOn = settings.notifications.restTimer;
  const [state, setState] = useState<LoadState>({ status: 'loading' });
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [lastPerformance, setLastPerformance] = useState<Record<string, LastPerformance>>({});
  const [historyVersion, setHistoryVersion] = useState(0);
  const [recordHistory, setRecordHistory] = useState<Record<string, ExerciseSession[]> | null>(null);
  const workoutRef = useRef<Workout | null>(null);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const pending = useRef(0);
  const failedSinceRefresh = useRef(false);
  const needsRefresh = useRef(false);

  const setWorkout = useCallback((w: Workout | null) => {
    workoutRef.current = w;
    setState({ status: 'ready', workout: w });
  }, []);

  const refresh = useCallback(async () => {
    setWorkout(await repos.workouts.getActive());
  }, [setWorkout]);

  const reload = useCallback(() => {
    setState((s) => (s.status === 'ready' ? s : { status: 'loading' }));
    refresh().catch((err) => {
      console.warn('Failed to load active workout', err);
      setState({ status: 'error' });
    });
  }, [refresh]);

  useEffect(reload, [reload]);

  /**
   * Queue a write so writes reach storage in the order the user made them.
   * Status and re-reads are decided only when the queue is EMPTY:
   *  - the indicator ends on "error" if any write failed since the last drain (never "saved"
   *    over a change that was rolled back);
   *  - storage is re-read then (after a failure or a structural write), never in the middle,
   *    so a re-read cannot wipe optimistic edits that are still waiting in the queue.
   */
  const enqueue = useCallback(
    (op: () => Promise<void>, refreshAfter = false): Promise<boolean> => {
      pending.current += 1;
      setSaveStatus('saving');
      const result = queue.current.then(async () => {
        let ok = true;
        try {
          await op();
          if (refreshAfter) needsRefresh.current = true;
        } catch (err) {
          console.warn('Workout save failed', err);
          ok = false;
          failedSinceRefresh.current = true;
        }
        pending.current -= 1;
        if (pending.current === 0) {
          const failed = failedSinceRefresh.current;
          if (failed || needsRefresh.current) {
            failedSinceRefresh.current = false;
            needsRefresh.current = false;
            await refresh().catch(() => undefined);
          }
          setSaveStatus(failed ? 'error' : 'saved');
        }
        return ok;
      });
      queue.current = result.then(() => undefined);
      return result;
    },
    [refresh],
  );

  /** Structural write (add/remove/reorder exercises…): re-read from storage once the queue drains. */
  const writeThenRefresh = useCallback((op: () => Promise<void>) => enqueue(op, true), [enqueue]);

  /** Optimistic write: update memory now, persist in queue. */
  const optimistic = useCallback(
    (apply: (w: Workout) => Workout, op: () => Promise<void>) => {
      const w = workoutRef.current;
      if (!w) return;
      setSaveStatus('saving');
      setWorkout(apply(w));
      void enqueue(op);
    },
    [enqueue, setWorkout],
  );

  // ── Last performance: reload when the set of exercises in the workout changes ──
  const workout = state.status === 'ready' ? state.workout : null;
  const exerciseKey = workout ? `${workout.id}|${workout.exercises.map((e) => e.exerciseId).join(',')}` : '';
  useEffect(() => {
    const w = workoutRef.current;
    if (!w) {
      setLastPerformance({});
      return;
    }
    let cancelled = false;
    repos.workouts
      .lastPerformances(w.exercises.map((e) => e.exerciseId), w.id)
      .then((lp) => !cancelled && setLastPerformance(lp))
      .catch((err) => console.warn('Failed to load last performance', err));
    return () => {
      cancelled = true;
    };
  }, [exerciseKey, historyVersion]);

  // ── Record history per exercise (completed workouts only), for live record detection ──
  useEffect(() => {
    const w = workoutRef.current;
    setRecordHistory(null);
    if (!w) return;
    let cancelled = false;
    const ids = [...new Set(w.exercises.map((e) => e.exerciseId))];
    Promise.all(ids.map(async (id) => [id, await repos.workouts.exerciseHistory(id)] as const))
      .then((pairs) => !cancelled && setRecordHistory(Object.fromEntries(pairs)))
      .catch((err) => console.warn('Failed to load record history', err));
    return () => {
      cancelled = true;
    };
  }, [exerciseKey, historyVersion]);

  /**
   * Records broken in this workout, per library exercise (best event per type).
   * Empty until the history is loaded, so a record is never claimed without data (§10.4, §14.9).
   */
  const newRecords = useMemo<Record<string, RecordEvent[]>>(() => {
    if (!workout || !recordHistory) return {};
    const setsByExercise = new Map<string, WorkoutSet[]>();
    for (const we of workout.exercises) {
      setsByExercise.set(we.exerciseId, [...(setsByExercise.get(we.exerciseId) ?? []), ...we.sets]);
    }
    const out: Record<string, RecordEvent[]> = {};
    for (const [exerciseId, sets] of setsByExercise) {
      const past = recordHistory[exerciseId];
      if (!past) continue;
      const current = { workoutId: workout.id, workoutName: workout.name, startedAt: workout.startedAt, sets };
      const events = bestPerType(recordsInWorkout(computeRecords([...past, current]).history, workout.id));
      if (events.length) out[exerciseId] = events;
    }
    return out;
  }, [workout, recordHistory]);

  /** Called after a past workout is edited or deleted, so "last time" never shows stale data. */
  const notifyHistoryChanged = useCallback(() => setHistoryVersion((v) => v + 1), []);

  // ── Actions ──
  const start = useCallback(
    (name: string) => writeThenRefresh(() => repos.workouts.start(newId(), name, Date.now())),
    [writeThenRefresh],
  );

  /**
   * Start a workout from a program day: planned exercises in plan order, each with its
   * planned number of working sets prefilled from last time (or the plan's target).
   * The workout keeps its own copy, so later program edits never change it (SPEC §5.4, §7.6).
   */
  const startFromDay = useCallback(
    (program: Program, day: ProgramDay) =>
      writeThenRefresh(async () => {
        const last = await repos.workouts.lastPerformances(day.exercises.map((e) => e.exerciseId), null);
        await repos.workouts.startFromPlan({
          id: newId(),
          name: day.name,
          startedAt: Date.now(),
          programId: program.id,
          programName: program.name,
          dayId: day.id,
          dayName: day.name,
          exercises: day.exercises.map((plan) => ({
            id: newId(),
            plan,
            sets: plannedSetValues(plan, last[plan.exerciseId]?.sets, plan.equipment === 'bodyweight').map((v) => ({
              id: newId(),
              ...v,
            })),
          })),
        });
      }),
    [writeThenRefresh],
  );

  const addExercises = useCallback(
    (exercises: Exercise[]) => {
      const w = workoutRef.current;
      if (!w) return Promise.resolve(false);
      const items = exercises.map((exercise) => ({ id: newId(), exercise, restSeconds: settings.defaultRestSeconds }));
      return writeThenRefresh(() => repos.workouts.addExercises(w.id, items));
    },
    [settings.defaultRestSeconds, writeThenRefresh],
  );

  const discard = useCallback(() => {
    const w = workoutRef.current;
    if (!w) return Promise.resolve(false);
    void cancelRestNotification();
    return writeThenRefresh(() => repos.workouts.discard(w.id));
  }, [writeThenRefresh]);

  // ── Rest timer ──
  /** Apply a new timer state: memory now, storage in queue, notification kept in sync. */
  const applyTimer = useCallback(
    (next: RestTimer | null) => {
      const w = workoutRef.current;
      if (!w) return;
      if (next && isRunning(next) && next.endsAt !== null && restNotifyOn) {
        void scheduleRestNotification(next.endsAt, i18n.t('workout.rest.notifyTitle'), i18n.t('workout.rest.notifyBody'));
      } else {
        void cancelRestNotification();
      }
      optimistic(
        (cur) => ({ ...cur, restTimer: next }),
        () => repos.workouts.setRestTimer(w.id, next),
      );
    },
    [optimistic, restNotifyOn],
  );

  // The switch acts on an already running timer too: off cancels its pending alert,
  // on schedules it.
  useEffect(() => {
    const timer = workoutRef.current?.restTimer ?? null;
    if (restNotifyOn && timer && isRunning(timer) && timer.endsAt !== null) {
      void scheduleRestNotification(timer.endsAt, i18n.t('workout.rest.notifyTitle'), i18n.t('workout.rest.notifyBody'));
    } else if (!restNotifyOn) {
      void cancelRestNotification();
    }
  }, [restNotifyOn]);

  const currentTimer = () => workoutRef.current?.restTimer ?? null;

  const startRest = useCallback(
    (workoutExerciseId: string | null) => {
      const we = workoutExerciseId ? workoutRef.current?.exercises.find((e) => e.id === workoutExerciseId) : undefined;
      const seconds = we?.restSeconds ?? settings.defaultRestSeconds;
      applyTimer(startTimer(we ? we.id : null, seconds, Date.now()));
    },
    [applyTimer, settings.defaultRestSeconds],
  );

  const pauseRest = useCallback(() => {
    const r = currentTimer();
    if (r) applyTimer(pauseTimer(r, Date.now()));
  }, [applyTimer]);

  const resumeRest = useCallback(() => {
    const r = currentTimer();
    if (r) applyTimer(resumeTimer(r, Date.now()));
  }, [applyTimer]);

  const resetRest = useCallback(() => {
    const r = currentTimer();
    if (r) applyTimer(resetTimer(r, Date.now()));
  }, [applyTimer]);

  const dismissRest = useCallback(() => applyTimer(null), [applyTimer]);

  const adjustRest = useCallback(
    (deltaSeconds: number) => {
      const r = currentTimer();
      if (!r) return;
      const next = adjustTimer(r, deltaSeconds, Date.now());
      applyTimer(next);
      const weId = next.workoutExerciseId;
      if (weId) {
        const seconds = Math.round(next.durationMs / 1000);
        optimistic(
          (cur) => ({
            ...cur,
            exercises: cur.exercises.map((e) => (e.id === weId ? { ...e, restSeconds: seconds } : e)),
          }),
          () => repos.workouts.setExerciseRest(weId, seconds),
        );
      }
    },
    [applyTimer, optimistic],
  );

  // ── Session controls ──
  const pauseWorkout = useCallback(() => {
    const w = workoutRef.current;
    if (!w || w.pausedAt !== null) return;
    const at = Date.now();
    optimistic((cur) => ({ ...cur, pausedAt: at }), () => repos.workouts.pause(w.id, at));
    // Pausing the workout also pauses a running rest countdown.
    if (w.restTimer && isRunning(w.restTimer)) applyTimer(pauseTimer(w.restTimer, at));
  }, [optimistic, applyTimer]);

  const resumeWorkout = useCallback(() => {
    const w = workoutRef.current;
    if (!w || w.pausedAt === null) return;
    const at = Date.now();
    const pausedFor = Math.max(0, at - w.pausedAt);
    optimistic(
      (cur) => ({ ...cur, pausedAt: null, pausedTotalMs: cur.pausedTotalMs + pausedFor }),
      () => repos.workouts.resume(w.id, at),
    );
  }, [optimistic]);

  const moveExercise = useCallback(
    (workoutExerciseId: string, dir: -1 | 1) => {
      const w = workoutRef.current;
      if (!w) return;
      const i = w.exercises.findIndex((e) => e.id === workoutExerciseId);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= w.exercises.length) return;
      const list = [...w.exercises];
      [list[i], list[j]] = [list[j], list[i]];
      const ordered = list.map((e, idx) => ({ ...e, position: idx }));
      optimistic(
        (cur) => ({ ...cur, exercises: ordered }),
        () => repos.workouts.reorderExercises(w.id, ordered.map((e) => e.id)),
      );
    },
    [optimistic],
  );

  const removeExercise = useCallback(
    (workoutExerciseId: string) => {
      const w = workoutRef.current;
      if (!w) return;
      if (w.restTimer?.workoutExerciseId === workoutExerciseId) applyTimer(null);
      optimistic(
        (cur) => ({ ...cur, exercises: cur.exercises.filter((e) => e.id !== workoutExerciseId) }),
        () => repos.workouts.removeExercise(workoutExerciseId),
      );
    },
    [optimistic, applyTimer],
  );

  const finish = useCallback(
    (name: string, notes: string | null) => {
      const w = workoutRef.current;
      if (!w) return Promise.resolve(false);
      void cancelRestNotification();
      return writeThenRefresh(() => repos.workouts.finish(w.id, { name, notes, endedAt: Date.now() }));
    },
    [writeThenRefresh],
  );

  const addSet = useCallback(
    (workoutExerciseId: string) => {
      const w = workoutRef.current;
      const we = w?.exercises.find((e) => e.id === workoutExerciseId);
      if (!w || !we) return;
      const values = prefillSet(
        we.sets.length,
        we.sets,
        lastPerformance[we.exerciseId]?.sets,
        we.equipment === 'bodyweight',
      );
      const now = Date.now();
      const position = we.sets.reduce((max, s) => Math.max(max, s.position), -1) + 1;
      const set: WorkoutSet = {
        id: newId(),
        workoutExerciseId,
        position,
        ...values,
        isCompleted: false,
        completedAt: null,
        note: null,
        createdAt: now,
        updatedAt: now,
      };
      optimistic(
        (cur) => ({
          ...cur,
          exercises: cur.exercises.map((e) => (e.id === workoutExerciseId ? { ...e, sets: [...e.sets, set] } : e)),
        }),
        () => repos.workouts.addSet({ id: set.id, workoutExerciseId, position, ...values }),
      );
    },
    [lastPerformance, optimistic],
  );

  const updateSet = useCallback(
    (setId: string, patch: SetPatch) => {
      const at = Date.now();
      optimistic(
        (cur) =>
          mapSets(cur, (s) =>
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
      // Completing a set starts the rest timer for that exercise (if enabled in settings).
      if (patch.isCompleted === true && settings.autoStartRest) {
        const we = workoutRef.current?.exercises.find((e) => e.sets.some((s) => s.id === setId));
        if (we) startRest(we.id);
      }
    },
    [optimistic, settings.autoStartRest, startRest],
  );

  const deleteSet = useCallback(
    (setId: string) => {
      const w = workoutRef.current;
      const removed = w ? findSet(w, setId) : null;
      if (!removed) return null;
      optimistic(
        (cur) => mapSets(cur, (s) => (s.id === setId ? null : s)),
        () => repos.workouts.deleteSet(setId),
      );
      return removed;
    },
    [optimistic],
  );

  const restoreSet = useCallback(
    (set: WorkoutSet) => {
      optimistic(
        (cur) => ({
          ...cur,
          exercises: cur.exercises.map((e) =>
            e.id === set.workoutExerciseId && !e.sets.some((s) => s.id === set.id)
              ? { ...e, sets: [...e.sets, set].sort((a, b) => a.position - b.position) }
              : e,
          ),
        }),
        () => repos.workouts.restoreSet(set.id),
      );
    },
    [optimistic],
  );

  const value = useMemo<ActiveWorkoutValue>(
    () => ({
      state,
      saveStatus,
      lastPerformance,
      reload,
      start,
      addExercises,
      discard,
      addSet,
      updateSet,
      deleteSet,
      restoreSet,
      startRest,
      pauseRest,
      resumeRest,
      resetRest,
      adjustRest,
      dismissRest,
      pauseWorkout,
      resumeWorkout,
      moveExercise,
      removeExercise,
      finish,
      notifyHistoryChanged,
      startFromDay,
      newRecords,
      recordsReady: recordHistory !== null,
    }),
    [
      newRecords, recordHistory,
      state, saveStatus, lastPerformance, reload, start, startFromDay, addExercises, discard, addSet, updateSet,
      deleteSet, restoreSet, startRest, pauseRest, resumeRest, resetRest, adjustRest, dismissRest,
      pauseWorkout, resumeWorkout, moveExercise, removeExercise, finish, notifyHistoryChanged,
    ],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useActiveWorkout(): ActiveWorkoutValue {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useActiveWorkout must be used inside ActiveWorkoutProvider');
  return ctx;
}
