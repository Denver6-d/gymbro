import type { WeightUnit } from '@/data';
import type { RecordEvent } from '@/domain/records';
import { formatWeightValue } from '@/domain/sets';
import { formatVolume, formatWeight } from '@/domain/units';

const isVolume = (e: RecordEvent) => e.type === 'setVolume' || e.type === 'sessionVolume';

/** The record's value in the display unit ("100 kg", "≈ 106.7 kg", "800 kg", "10"). */
export function recordValue(e: RecordEvent, unit: WeightUnit, locale: string): string {
  if (e.type === 'repsAtWeight') return String(e.value);
  if (isVolume(e)) return formatVolume(e.value, unit, locale);
  if (e.type === 'e1rm') return `≈ ${formatWeight(e.value, unit)}`;
  return `${formatWeightValue(e.value, unit)} ${unit}`;
}

/** The set that achieved it, e.g. "80 × 10". */
export function recordSet(e: RecordEvent, unit: WeightUnit): string | null {
  if (e.weightKg === null || e.reps === null) return null;
  return `${formatWeightValue(e.weightKg, unit)} ${unit} × ${e.reps}`;
}

/** Previous value and the improvement, or null for a first (baseline) record. */
export function recordImprovement(e: RecordEvent, unit: WeightUnit, locale: string) {
  if (e.previous === null) return null;
  const diff = e.value - e.previous;
  const prev: RecordEvent = { ...e, value: e.previous };
  const delta: RecordEvent = { ...e, value: diff };
  const amount = e.type === 'repsAtWeight' ? String(diff) : recordValue(delta, unit, locale).replace('≈ ', '');
  return {
    previous: recordValue(prev, unit, locale),
    /**
     * Signed improvement, e.g. "+5 kg". The estimated 1RM's keeps its marker — "≈ +3.5 kg" —
     * so an estimate never reads like a measured value (SPEC §14.10).
     */
    diff: e.type === 'e1rm' ? `≈ +${amount}` : `+${amount}`,
    percent: e.previous > 0 ? Math.round((diff / e.previous) * 100) : null,
  };
}
