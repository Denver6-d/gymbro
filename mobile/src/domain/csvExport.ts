/**
 * CSV export of the training log (SPEC §12.4). Pure: builds text only; writing the file and
 * sharing it happen in the platform layer.
 *  - UTF-8 with a BOM so Excel shows Arabic correctly.
 *  - RFC 4180 quoting (commas, quotes, line breaks).
 *  - Cells starting with = + - @ are prefixed with ' so spreadsheets never run them as formulas
 *    (names and notes are user text).
 *  - Weights in the user's display unit, with the unit in its own column; volume excludes
 *    warm-ups and unfinished sets, exactly like the app (§14).
 */
import type { Language, WeightUnit, Workout } from '@/data/types';
import { formatWeightValue } from './sets';
import { kgToUnit } from './units';
import { setVolumeKg, summarizeWorkout } from './volume';

export const CSV_BOM = '﻿';

export function csvCell(v: string | number | null | undefined): string {
  if (v === null || v === undefined) return '';
  let s = String(v);
  if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export const csvLine = (cells: (string | number | null | undefined)[]) => cells.map(csvCell).join(',');

const pad = (n: number) => String(n).padStart(2, '0');
/** Local date and time as sortable text (spreadsheets read both). */
export const localDate = (ms: number) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
export const localTime = (ms: number) => {
  const d = new Date(ms);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const round1 = (n: number) => Math.round(n * 10) / 10;
const byStart = (ws: Workout[]) => [...ws].sort((a, b) => a.startedAt - b.startedAt);

/** One row per set of every completed workout, oldest first. */
export function setsCsv(workouts: Workout[], unit: WeightUnit, lang: Language): string {
  const header = [
    'date', 'start_time', 'workout', 'program', 'program_day', 'exercise', 'exercise_other_language',
    'primary_muscle', 'set_number', 'set_type', 'weight', 'unit', 'reps', 'completed', 'volume',
  ];
  const lines = [csvLine(header)];
  for (const w of byStart(workouts)) {
    for (const we of w.exercises) {
      const [name, other] = lang === 'ar' ? [we.nameAr, we.nameEn] : [we.nameEn, we.nameAr];
      we.sets.forEach((s, i) => {
        lines.push(
          csvLine([
            localDate(w.startedAt), localTime(w.startedAt), w.name, w.programName, w.programDayName, name, other,
            we.primaryMuscle, i + 1, s.setType,
            s.weightKg === null ? null : formatWeightValue(s.weightKg, unit), unit, s.reps,
            s.isCompleted ? 'yes' : 'no',
            Math.round(kgToUnit(setVolumeKg(s), unit)),
          ]),
        );
      });
    }
  }
  return CSV_BOM + lines.join('\r\n') + '\r\n';
}

/** One row per completed workout, oldest first. */
export function workoutsCsv(workouts: Workout[], unit: WeightUnit): string {
  const header = [
    'date', 'start_time', 'end_time', 'workout', 'program', 'program_day', 'duration_min',
    'exercises', 'completed_sets', 'warmup_sets', 'volume', 'unit', 'notes',
  ];
  const lines = [csvLine(header)];
  for (const w of byStart(workouts)) {
    const end = w.endedAt ?? w.startedAt;
    const s = summarizeWorkout(w, end);
    lines.push(
      csvLine([
        localDate(w.startedAt), localTime(w.startedAt), localTime(end), w.name, w.programName, w.programDayName,
        round1(s.durationMs / 60_000), s.exercisesDone, s.completedSets, s.completedWarmupSets,
        Math.round(kgToUnit(s.volumeKg, unit)), unit, w.notes,
      ]),
    );
  }
  return CSV_BOM + lines.join('\r\n') + '\r\n';
}
