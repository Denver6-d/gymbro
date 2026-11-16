/**
 * Rules for planned exercises inside a program day (SPEC §5.3, §6). A plan is a target,
 * never a record: planned volume is shown as a range and clearly separated from logged volume.
 */
import type { ProgramDay, ProgramExercise, WeightUnit } from '@/data/types';
import type { Muscle } from './catalog';
import { MAX_REPS, MAX_WEIGHT_KG } from './sets';
import { formatVolume, kgToUnit } from './units';

export const PLAN_SETS_MIN = 1;
export const PLAN_SETS_MAX = 20;
export const PLAN_REST_MIN = 15;
export const PLAN_REST_MAX = 600;
export const PLAN_REST_STEP = 15;
export const DEFAULT_PLAN = { targetSets: 3, repMin: 8, repMax: 12 } as const;

export type PlanPatch = Partial<Pick<ProgramExercise, 'targetSets' | 'repMin' | 'repMax' | 'restSeconds' | 'targetWeightKg' | 'notes'>>;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(v)));

/**
 * Apply a change to a planned exercise and keep it valid: sets 1–20, reps 1–100,
 * min ≤ max (moving one end past the other drags it along), rest 15–600 s, weight 0–1000 kg.
 */
export function applyPlanPatch(e: Pick<ProgramExercise, 'targetSets' | 'repMin' | 'repMax' | 'restSeconds' | 'targetWeightKg' | 'notes'>, patch: PlanPatch) {
  const next = { ...e, ...patch };
  next.targetSets = clamp(next.targetSets, PLAN_SETS_MIN, PLAN_SETS_MAX);
  if (next.repMin !== null) next.repMin = clamp(next.repMin, 1, MAX_REPS);
  if (next.repMax !== null) next.repMax = clamp(next.repMax, 1, MAX_REPS);
  if (next.repMin !== null && next.repMax !== null && next.repMin > next.repMax) {
    if (patch.repMin !== undefined) next.repMax = next.repMin;
    else next.repMin = next.repMax;
  }
  if (next.restSeconds !== null) next.restSeconds = clamp(next.restSeconds, PLAN_REST_MIN, PLAN_REST_MAX);
  if (next.targetWeightKg !== null) {
    next.targetWeightKg = Math.min(MAX_WEIGHT_KG, Math.max(0, Math.round(next.targetWeightKg * 10000) / 10000));
  }
  return next;
}

/** "8–12", "10", or "" when no target. */
export function formatRepRange(min: number | null, max: number | null): string {
  if (min === null && max === null) return '';
  if (min === null || max === null || min === max) return String(min ?? max);
  return `${min}–${max}`;
}

export type DayPlanStats = {
  exercises: number;
  sets: number;
  /** Primary muscles in plan order, without duplicates. */
  muscles: Muscle[];
  /** Planned volume range (kg) from exercises that have a target weight and reps; null if none. */
  volumeMinKg: number | null;
  volumeMaxKg: number | null;
};

export function dayPlanStats(day: Pick<ProgramDay, 'exercises' | 'isRest'>): DayPlanStats {
  if (day.isRest) return { exercises: 0, sets: 0, muscles: [], volumeMinKg: null, volumeMaxKg: null };
  const muscles: Muscle[] = [];
  let sets = 0;
  let vMin = 0;
  let vMax = 0;
  let any = false;
  for (const e of day.exercises) {
    sets += e.targetSets;
    if (!muscles.includes(e.primaryMuscle)) muscles.push(e.primaryMuscle);
    const lo = e.repMin ?? e.repMax;
    const hi = e.repMax ?? e.repMin;
    if (e.targetWeightKg !== null && lo !== null && hi !== null) {
      any = true;
      vMin += e.targetSets * e.targetWeightKg * lo;
      vMax += e.targetSets * e.targetWeightKg * hi;
    }
  }
  return { exercises: day.exercises.length, sets, muscles, volumeMinKg: any ? vMin : null, volumeMaxKg: any ? vMax : null };
}

/** "2,400 kg" or "2,400–3,600 kg" in the display unit. */
export function formatPlannedVolume(minKg: number, maxKg: number, unit: WeightUnit, locale: string): string {
  const hi = formatVolume(maxKg, unit, locale);
  if (Math.round(kgToUnit(minKg, unit)) === Math.round(kgToUnit(maxKg, unit))) return hi;
  return `${formatVolume(minKg, unit, locale).replace(` ${unit}`, '')}–${hi}`;
}

/** Move the item with `id` one place up (-1) or down (+1); returns the new id order. */
export function moveId(ids: string[], id: string, dir: -1 | 1): string[] {
  const i = ids.indexOf(id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= ids.length) return ids;
  const next = [...ids];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}
