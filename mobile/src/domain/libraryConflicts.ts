/**
 * Library expansion vs the user's own exercises.
 *
 * A new default exercise is NOT added when one of the user's (non-deleted) custom exercises
 * already has the same English or Arabic name after normalisation (case, Arabic letter
 * variants, diacritics, punctuation). The user's exercise and its history stay untouched,
 * and the library never shows two entries with the same name.
 *
 * Known limits (by design):
 *  - A skipped default stays skipped: its migration ran once and is never repeated, so deleting
 *    the custom exercise later does not bring the default back.
 *  - Matching is exact after normalisation: a custom "Planks" does not block "Plank".
 */
import { normalize } from './exerciseSearch';

export type NamedSeed = { en: string; ar: string };
export type CustomName = { nameEn: string; nameAr: string };

/** Normalised names a seed or custom exercise is known by (empty names ignored). */
const keys = (...names: string[]) => names.map(normalize).filter((n) => n.length > 0);

export function skipConflicting<T extends NamedSeed>(seeds: T[], customs: CustomName[]): { keep: T[]; skipped: T[] } {
  const taken = new Set(customs.flatMap((c) => keys(c.nameEn, c.nameAr)));
  const keep: T[] = [];
  const skipped: T[] = [];
  for (const s of seeds) (keys(s.en, s.ar).some((k) => taken.has(k)) ? skipped : keep).push(s);
  return { keep, skipped };
}
