import type { SetType, WeightUnit, WorkoutSet } from '@/data/types';
import { kgToUnit, unitToKg } from './units';

export const SET_TYPE_CYCLE: SetType[] = ['working', 'warmup', 'drop', 'failure'];
export const nextSetType = (t: SetType): SetType =>
  SET_TYPE_CYCLE[(SET_TYPE_CYCLE.indexOf(t) + 1) % SET_TYPE_CYCLE.length];

export const MAX_WEIGHT_KG = 1000;
export const MAX_REPS = 100;
/** Reps above this are accepted only after an inline confirmation (SPEC §17: unrealistic reps). */
export const UNUSUAL_REPS = 50;

/** Stepper increments in the display unit. */
export const weightStep = (unit: WeightUnit) => (unit === 'kg' ? 2.5 : 5);

/**
 * Parse a number typed with Latin or Arabic-Indic digits, and '.', ',' or '٫' as the
 * decimal separator. Returns null for empty input, NaN for garbage.
 */
export function parseNumber(text: string): number | null {
  const t = text
    .trim()
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٫,]/g, '.');
  if (t === '') return null;
  if (!/^\d*\.?\d*$/.test(t) || t === '.') return NaN;
  return Number(t);
}

/** Display value in the given unit: at most 2 decimals, trailing zeros removed. */
export function formatWeightValue(kg: number, unit: WeightUnit): string {
  const v = Math.round(kgToUnit(kg, unit) * 100) / 100;
  return String(v);
}

const roundKg = (kg: number) => Math.round(kg * 10000) / 10000;

/**
 * Convert what the user typed (display unit) to kg for storage.
 * If the typed number equals what we displayed for the saved value, the saved kg is kept
 * exactly, so viewing/confirming a set in lb never drifts the stored kg (SPEC §17: unit
 * change after many sets). Returns null for empty, NaN for garbage.
 */
export function typedWeightToKg(text: string, savedKg: number | null, unit: WeightUnit): number | null {
  const v = parseNumber(text);
  if (v === null || Number.isNaN(v)) return v;
  if (savedKg !== null && v === Number(formatWeightValue(savedKg, unit))) return savedKg;
  return roundKg(unitToKg(v, unit));
}

export type WeightError = 'invalid' | 'negative' | 'tooHeavy';
export type RepsError = 'invalid' | 'notInteger' | 'tooFew' | 'tooMany';

export function validateWeightKg(kg: number): WeightError | null {
  if (Number.isNaN(kg)) return 'invalid';
  if (kg < 0) return 'negative';
  if (kg > MAX_WEIGHT_KG) return 'tooHeavy';
  return null; // 0 is valid: bodyweight / unloaded movements
}

export function validateReps(reps: number): RepsError | null {
  if (Number.isNaN(reps)) return 'invalid';
  if (!Number.isInteger(reps)) return 'notInteger';
  if (reps < 1) return 'tooFew';
  if (reps > MAX_REPS) return 'tooMany';
  return null;
}

export type CompleteError = 'weightMissing' | 'repsMissing' | WeightError | RepsError;

/** A set can be marked complete only when it holds a valid weight and rep count. */
export function completionError(s: Pick<WorkoutSet, 'weightKg' | 'reps'>): CompleteError | null {
  if (s.weightKg === null) return 'weightMissing';
  if (s.reps === null) return 'repsMissing';
  return validateWeightKg(s.weightKg) ?? validateReps(s.reps);
}

export type SetValues = { setType: SetType; weightKg: number | null; reps: number | null };

/**
 * Values for a new set at `index`:
 *  1. the set at the same position last session (keeps progression context), else
 *  2. a copy of the previous set in this workout, else
 *  3. empty — with weight 0 for bodyweight exercises.
 */
export function prefillSet(
  index: number,
  current: Pick<WorkoutSet, 'setType' | 'weightKg' | 'reps'>[],
  lastSession: SetValues[] | undefined,
  isBodyweight: boolean,
): SetValues {
  const fromLast = lastSession?.[index];
  if (fromLast) return { ...fromLast };
  const prev = current[current.length - 1];
  if (prev) return { setType: prev.setType === 'warmup' ? 'working' : prev.setType, weightKg: prev.weightKg, reps: prev.reps };
  return { setType: 'working', weightKg: isBodyweight ? 0 : null, reps: null };
}

/**
 * Prefill for the planned working sets of a program exercise, set i:
 *  weight: last session's i-th working set (else its last one) → plan target weight → 0 for bodyweight
 *  reps:   last session's i-th working set (else its last one) → bottom of the planned rep range
 * Real recent performance wins over the plan, because it reflects what the user can do now;
 * the plan's target is still shown next to the exercise.
 */
export function plannedSetValues(
  plan: { targetSets: number; repMin: number | null; repMax: number | null; targetWeightKg: number | null },
  lastSession: SetValues[] | undefined,
  isBodyweight: boolean,
): { weightKg: number | null; reps: number | null }[] {
  const working = (lastSession ?? []).filter((s) => s.setType !== 'warmup');
  return Array.from({ length: plan.targetSets }, (_, i) => {
    const prev = working[i] ?? working[working.length - 1];
    return {
      weightKg: prev?.weightKg ?? plan.targetWeightKg ?? (isBodyweight ? 0 : null),
      reps: prev?.reps ?? plan.repMin ?? plan.repMax ?? null,
    };
  });
}

/** Label for a set badge: warm-ups show "W"; other sets are numbered skipping warm-ups. */
export function setLabels(sets: Pick<WorkoutSet, 'setType'>[]): string[] {
  let n = 0;
  return sets.map((s) => {
    if (s.setType === 'warmup') return 'W';
    n += 1;
    if (s.setType === 'drop') return `${n}D`;
    if (s.setType === 'failure') return `${n}F`;
    return String(n);
  });
}
