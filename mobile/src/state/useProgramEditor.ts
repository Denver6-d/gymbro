import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { repos, type Program, type ProgramDay, type ProgramExercise } from '@/data';
import { newId } from '@/data/ids';
import { applyPlanPatch, moveId, type PlanPatch } from '@/domain/programPlan';
import { useWriteQueue } from './useWriteQueue';

/** One ordered queue for every program write, shared by the program and day screens. */
const programWrites = { current: Promise.resolve() as Promise<void> };

/**
 * Runs a program write after every queued edit has been saved (e.g. adding exercises from the
 * picker right after reordering), so it never reads or overwrites older data. Rejects if `op` fails.
 */
export function queueProgramWrite<T>(op: () => Promise<T>): Promise<T> {
  const result = programWrites.current.then(op);
  programWrites.current = result.then(
    () => undefined,
    () => undefined,
  );
  return result;
}

/** Resolves once every program write queued so far has finished (successfully or not). */
export const programWritesDrained = (): Promise<void> => programWrites.current;

type State ={ status: 'loading' } | { status: 'error' } | { status: 'notFound' } | { status: 'ready'; program: Program };

const mapDay = (p: Program, dayId: string, fn: (d: ProgramDay) => ProgramDay | null): Program => ({
  ...p,
  days: p.days.map((d) => (d.id === dayId ? fn(d) : d)).filter((d): d is ProgramDay => d !== null),
});

const mapExercise = (p: Program, id: string, fn: (e: ProgramExercise) => ProgramExercise | null): Program => ({
  ...p,
  days: p.days.map((d) => ({
    ...d,
    exercises: d.exercises.map((e) => (e.id === id ? fn(e) : e)).filter((e): e is ProgramExercise => e !== null),
  })),
});

/**
 * Program + editing actions for the builder. Small edits (steppers, renames, reorder) are
 * optimistic and queued in order; adding things writes first and then re-reads.
 */
export function useProgramEditor(id: string | undefined) {
  const [state, setState] = useState<State>({ status: 'loading' });
  const ref = useRef<Program | null>(null);

  const show = useCallback((p: Program | null) => {
    ref.current = p;
    setState(p ? { status: 'ready', program: p } : { status: 'notFound' });
  }, []);

  const fetch = useCallback(async () => {
    show(id ? await repos.programs.get(id) : null);
  }, [id, show]);

  const { enqueue, saveStatus, drained } = useWriteQueue(fetch, programWrites);

  const load = useCallback(() => {
    let cancelled = false;
    drained()
      .then(() => (cancelled ? undefined : fetch()))
      .catch((err) => {
        console.warn('Failed to load program', err);
        if (!cancelled && !ref.current) setState({ status: 'error' });
      });
    return () => {
      cancelled = true;
    };
  }, [drained, fetch]);

  useFocusEffect(load);

  const optimistic = useCallback(
    (apply: (p: Program) => Program, op: () => Promise<void>) => {
      if (!ref.current) return;
      show(apply(ref.current));
      void enqueue(op);
    },
    [enqueue, show],
  );

  /** Structural write, then re-read. Resolves false on failure. */
  const run = useCallback((op: () => Promise<void>) => enqueue(async () => {
    await op();
    await fetch();
  }), [enqueue, fetch]);

  // ── Days ──
  const addDay = useCallback(
    (name: string, isRest: boolean) => {
      const p = ref.current;
      if (!p) return Promise.resolve(false);
      return run(() => repos.programs.addDay(p.id, newId(), name, isRest));
    },
    [run],
  );

  const updateDay = useCallback(
    (dayId: string, patch: Partial<Pick<ProgramDay, 'name' | 'isRest' | 'notes'>>) =>
      optimistic((p) => mapDay(p, dayId, (d) => ({ ...d, ...patch })), () => repos.programs.updateDay(dayId, patch)),
    [optimistic],
  );

  const moveDay = useCallback(
    (dayId: string, dir: -1 | 1) => {
      const p = ref.current;
      if (!p) return;
      const order = moveId(p.days.map((d) => d.id), dayId, dir);
      optimistic(
        (cur) => ({ ...cur, days: order.map((did, i) => ({ ...cur.days.find((d) => d.id === did)!, position: i })) }),
        () => repos.programs.reorderDays(p.id, order),
      );
    },
    [optimistic],
  );

  /** Save a whole new day order (drag and drop). Ids not in the program are ignored. */
  const reorderDays = useCallback(
    (order: string[]) => {
      const p = ref.current;
      if (!p) return;
      const known = order.filter((did) => p.days.some((d) => d.id === did));
      // Days missing from `order` keep their relative order at the end (never lost).
      const full = [...known, ...p.days.map((d) => d.id).filter((did) => !known.includes(did))];
      optimistic(
        (cur) => ({ ...cur, days: full.map((did, i) => ({ ...cur.days.find((d) => d.id === did)!, position: i })) }),
        () => repos.programs.reorderDays(p.id, full),
      );
    },
    [optimistic],
  );

  /**
   * Delete a day optimistically: it leaves the in-memory program at once (so any edit made right
   * after — move, reorder, add — works on the real list), and the database write is queued.
   * Used when a swiped delete is finally applied.
   */
  const removeDayNow = useCallback(
    (dayId: string) => optimistic((p) => mapDay(p, dayId, () => null), () => repos.programs.removeDay(dayId)),
    [optimistic],
  );

  /** Queued (not optimistic) so the caller can await it before leaving the day screen. */
  const removeDay = useCallback(
    (dayId: string) => enqueue(() => repos.programs.removeDay(dayId)),
    [enqueue],
  );

  // ── Planned exercises ──
  const updateExercise = useCallback(
    (exId: string, patch: PlanPatch) => {
      const p = ref.current;
      const cur = p?.days.flatMap((d) => d.exercises).find((e) => e.id === exId);
      if (!cur) return;
      const next = applyPlanPatch(cur, patch);
      // Persist every field the rules may have adjusted (e.g. min dragged along with max).
      const write: PlanPatch = {
        targetSets: next.targetSets,
        repMin: next.repMin,
        repMax: next.repMax,
        restSeconds: next.restSeconds,
        targetWeightKg: next.targetWeightKg,
        notes: next.notes,
      };
      optimistic((pp) => mapExercise(pp, exId, (e) => ({ ...e, ...write })), () => repos.programs.updateDayExercise(exId, write));
    },
    [optimistic],
  );

  const moveExercise = useCallback(
    (dayId: string, exId: string, dir: -1 | 1) => {
      const day = ref.current?.days.find((d) => d.id === dayId);
      if (!day) return;
      const order = moveId(day.exercises.map((e) => e.id), exId, dir);
      optimistic(
        (p) => mapDay(p, dayId, (d) => ({ ...d, exercises: order.map((eid, i) => ({ ...d.exercises.find((e) => e.id === eid)!, position: i })) })),
        () => repos.programs.reorderDayExercises(dayId, order),
      );
    },
    [optimistic],
  );

  const removeExercise = useCallback(
    (exId: string) => optimistic((p) => mapExercise(p, exId, () => null), () => repos.programs.removeDayExercise(exId)),
    [optimistic],
  );

  return {
    state,
    reload: load,
    saveStatus,
    run,
    /** Ordered write without a re-read (for actions that leave the screen: duplicate, delete). */
    enqueue,
    addDay,
    updateDay,
    moveDay,
    reorderDays,
    removeDay,
    removeDayNow,
    updateExercise,
    moveExercise,
    removeExercise,
  };
}
