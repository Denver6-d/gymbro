/**
 * Training-program rules (SPEC §5). Pure functions only.
 * Dates are local calendar days stored as "YYYY-MM-DD" (a plan is about days, not instants).
 */
import type { Program } from '@/data/types';
import { NAME_MAX, TEXT_MAX } from './customExercise';

/** Distinct colours that read well on light and dark backgrounds. The first (brand red) is the default. */
export const PROGRAM_COLORS = ['#E01E26', '#1F6FEB', '#2E7D32', '#EF6C00', '#6A1B9A', '#00838F', '#AD1457', '#5D4037'] as const;
export const DEFAULT_PROGRAM_COLOR = PROGRAM_COLORS[0];

/** Colours from earlier palettes, mapped to their current replacement (the old red became the brand red). */
const LEGACY_PROGRAM_COLORS: Readonly<Record<string, string>> = { '#C62828': '#E01E26' };

/**
 * Colour to store for a program. Case-insensitive; the old red maps to the brand red; any other
 * valid "#RRGGBB" is kept as it is (never silently recoloured); only a non-colour falls back to
 * the default.
 */
export function normalizeProgramColor(color: string): string {
  const upper = color.trim().toUpperCase();
  const c = LEGACY_PROGRAM_COLORS[upper] ?? upper;
  if ((PROGRAM_COLORS as readonly string[]).includes(c)) return c;
  return /^#[0-9A-F]{6}$/.test(c) ? c : DEFAULT_PROGRAM_COLOR;
}

export type ProgramDetailsInput = {
  name: string;
  description: string;
  color: string;
  startDate: string | null;
  endDate: string | null;
};

export type ValidProgramDetails = {
  name: string;
  description: string | null;
  color: string;
  startDate: string | null;
  endDate: string | null;
};

export type ProgramError = 'nameRequired' | 'nameTooLong' | 'textTooLong' | 'endBeforeStart' | 'invalidDate';

const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isIsoDate(s: string): boolean {
  const m = ISO.exec(s);
  if (!m) return false;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return d.getFullYear() === Number(m[1]) && d.getMonth() === Number(m[2]) - 1 && d.getDate() === Number(m[3]);
}

const pad = (n: number) => String(n).padStart(2, '0');
export const toIsoDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayIso = (now: number = Date.now()) => toIsoDate(new Date(now));

/** Local midnight (ms) of an ISO date. */
export function isoToMs(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).getTime();
}

export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  return toIsoDate(new Date(y, m - 1, d + days));
}

/** Add months, clamping the day (Jan 31 + 1 month → Feb 28/29). */
export function addMonths(iso: string, months: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const first = new Date(y, m - 1 + months, 1);
  const lastDay = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  return toIsoDate(new Date(first.getFullYear(), first.getMonth(), Math.min(d, lastDay)));
}

export function validateProgramDetails(
  input: ProgramDetailsInput,
): { ok: true; value: ValidProgramDetails } | { ok: false; errors: ProgramError[] } {
  const errors: ProgramError[] = [];
  const name = input.name.trim().replace(/\s+/g, ' ');
  if (!name) errors.push('nameRequired');
  else if (name.length > NAME_MAX) errors.push('nameTooLong');
  const description = input.description.trim();
  if (description.length > TEXT_MAX) errors.push('textTooLong');
  for (const d of [input.startDate, input.endDate]) if (d !== null && !isIsoDate(d)) errors.push('invalidDate');
  if (input.startDate && input.endDate && input.endDate < input.startDate) errors.push('endBeforeStart');
  if (errors.length) return { ok: false, errors: [...new Set(errors)] };
  return {
    ok: true,
    value: {
      name,
      description: description || null,
      color: normalizeProgramColor(input.color),
      startDate: input.startDate,
      endDate: input.endDate,
    },
  };
}

/**
 * Whether today falls outside the program's dates. Informational only: the user can still
 * train with it (a plan never blocks logging).
 */
export function programDateStatus(p: Pick<Program, 'startDate' | 'endDate'>, today: string): 'notStarted' | 'ended' | null {
  if (p.startDate && today < p.startDate) return 'notStarted';
  if (p.endDate && today > p.endDate) return 'ended';
  return null;
}

/** Cycle length and the split between training and rest days (derived, never stored). */
export function programCycle(p: Pick<Program, 'days'>) {
  const rest = p.days.filter((d) => d.isRest).length;
  return { cycleDays: p.days.length, trainingDays: p.days.length - rest, restDays: rest };
}

/** Current program first, then other active programs by name, then archived. */
export function sortPrograms(list: Program[]): Program[] {
  const rank = (p: Program) => (p.isCurrent ? 0 : p.status === 'active' ? 1 : 2);
  return [...list].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
}
