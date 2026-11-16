/**
 * Personal records (SPEC §10), always recomputed from the stored rows (§14), so editing or
 * deleting an old workout updates records automatically and nothing can be counted twice.
 *
 * Rules:
 *  - Only completed WORKING sets count (warm-ups never set records), weight and reps required.
 *  - A record is broken only by STRICTLY exceeding the previous value (a tie is not a record).
 *  - The first value ever is a baseline: stored with previous = null and never celebrated. The
 *    whole workout where a value first appears is the baseline (improving within it is no record).
 *  - Heaviest weight is not "the best" in every sense (§14.4): each type is tracked separately.
 *  - Estimated 1RM (Epley) is marked as estimated and ignores sets above 12 reps (§9.4).
 */
import type { ExerciseSession, WorkoutSet } from '@/data/types';

export const E1RM_MAX_REPS = 12;

/**
 * A record must beat the old one by more than this (kg). The same plates typed once in lb
 * (100 lb = 45.3592 kg) and once in kg (45.36) differ by < 0.001 kg: that is a tie, not a record.
 */
export const RECORD_EPSILON_KG = 0.01;

export const RECORD_TYPES = ['weight', 'e1rm', 'setVolume', 'sessionVolume'] as const;
export type RecordType = (typeof RECORD_TYPES)[number];

export type RecordEvent = {
  type: RecordType | 'repsAtWeight';
  value: number;
  previous: number | null;
  startedAt: number;
  workoutId: string;
  workoutName: string;
  /** The set that achieved it (absent for session volume). */
  weightKg: number | null;
  reps: number | null;
};

/** Epley: weight × (1 + reps / 30). One rep is the weight itself. null when not meaningful. */
export function estimate1RM(weightKg: number, reps: number): number | null {
  if (weightKg <= 0 || reps < 1 || reps > E1RM_MAX_REPS) return null;
  return reps === 1 ? weightKg : weightKg * (1 + reps / 30);
}

const counts = (s: WorkoutSet) =>
  s.isCompleted && s.setType !== 'warmup' && s.weightKg !== null && s.reps !== null && s.reps >= 1;

/** Weight key for "reps at a given weight" (avoids float noise from unit conversion). */
const weightKey = (kg: number) => Math.round(kg * 100) / 100;

export type RecordsResult = {
  current: Record<RecordType, RecordEvent | null>;
  /**
   * Every time a record was set, oldest first (baselines included, previous = null).
   * Includes "reps at weight" events; screens filter by type as needed.
   */
  history: RecordEvent[];
  /** Best reps at each weight used, heaviest first. */
  repsAtWeight: RecordEvent[];
};

export function computeRecords(sessions: ExerciseSession[]): RecordsResult {
  const chronological = [...sessions].sort((a, b) => a.startedAt - b.startedAt);
  const current: Record<RecordType, RecordEvent | null> = { weight: null, e1rm: null, setVolume: null, sessionVolume: null };
  const history: RecordEvent[] = [];
  const atWeight = new Map<number, RecordEvent>();

  /**
   * Adds a record event — at most ONE per type (and per weight, for reps) in each workout, so
   * every screen shows the same record and the same "previous":
   *  - improving again in the same workout replaces that workout's event and keeps its
   *    original `previous` (80 → 85 → 90 in one workout reads "90, previous 80");
   *  - so the whole workout where a value first appears stays one baseline (previous = null).
   */
  const push = (ev: RecordEvent, prev: RecordEvent | null | undefined) => {
    if (prev && prev.workoutId === ev.workoutId) {
      const replaced: RecordEvent = { ...ev, previous: prev.previous };
      history[history.indexOf(prev)] = replaced;
      return replaced;
    }
    history.push(ev);
    return ev;
  };

  const consider = (type: RecordType, value: number | null, base: Omit<RecordEvent, 'type' | 'value' | 'previous'>) => {
    if (value === null || value <= 0) return;
    const prev = current[type];
    if (prev && value <= prev.value + RECORD_EPSILON_KG) return;
    current[type] = push({ ...base, type, value, previous: prev ? prev.value : null }, prev);
  };

  for (const s of chronological) {
    let sessionVolume = 0;
    for (const set of s.sets) {
      if (!counts(set)) continue;
      const w = set.weightKg as number;
      const r = set.reps as number;
      const base = { startedAt: s.startedAt, workoutId: s.workoutId, workoutName: s.workoutName, weightKg: w, reps: r };
      consider('weight', w, base);
      consider('e1rm', estimate1RM(w, r), base);
      consider('setVolume', w * r, base);
      sessionVolume += w * r;

      const key = weightKey(w);
      const prevAt = atWeight.get(key);
      if (!prevAt || r > (prevAt.reps as number)) {
        const ev: RecordEvent = { ...base, type: 'repsAtWeight', value: r, previous: prevAt ? (prevAt.reps as number) : null };
        atWeight.set(key, push(ev, prevAt));
      }
    }
    consider('sessionVolume', sessionVolume, {
      startedAt: s.startedAt,
      workoutId: s.workoutId,
      workoutName: s.workoutName,
      weightKg: null,
      reps: null,
    });
  }

  return {
    current,
    history,
    repsAtWeight: [...atWeight.values()].sort((a, b) => (b.weightKg as number) - (a.weightKg as number)),
  };
}

/**
 * One event per type, in RECORD_TYPES order: the final (highest) value, compared with the
 * record as it stood BEFORE the first improvement (80 → 82.5 → 85 reads "85, previous 80").
 * "Reps at a weight" is only announced for bodyweight sets (0 kg): for those it is the only
 * record possible; for loaded sets it would add noise next to the other record types.
 */
export function bestPerType(events: RecordEvent[]): RecordEvent[] {
  const merged = new Map<RecordEvent['type'], RecordEvent>();
  for (const e of events) {
    if (e.type === 'repsAtWeight' && e.weightKg !== 0) continue;
    const first = merged.get(e.type);
    merged.set(e.type, first ? { ...e, previous: first.previous } : e);
  }
  return [...RECORD_TYPES, 'repsAtWeight' as const].map((t) => merged.get(t)).filter((e): e is RecordEvent => !!e);
}

/** Records (not baselines) set in one workout: what a "new record" message may claim. */
export const recordsInWorkout = (history: RecordEvent[], workoutId: string) =>
  history.filter((e) => e.workoutId === workoutId && e.previous !== null);
