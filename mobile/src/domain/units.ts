import type { WeightUnit } from '@/data/types';

/** Exact international definition. Weights are always STORED in kg. */
export const KG_PER_LB = 0.45359237;

export function kgToUnit(kg: number, unit: WeightUnit): number {
  return unit === 'kg' ? kg : kg / KG_PER_LB;
}

export function unitToKg(value: number, unit: WeightUnit): number {
  return unit === 'kg' ? value : value * KG_PER_LB;
}

/** Volume for display: whole numbers with thousands separators, e.g. "2,020 kg". */
export function formatVolume(kg: number, unit: WeightUnit, locale: string): string {
  const v = Math.round(kgToUnit(kg, unit));
  return `${new Intl.NumberFormat(locale).format(v)} ${unit}`;
}

/** Display value rounded to 0.1 (trailing ".0" dropped). Display only — never store this. */
export function formatWeight(kg: number, unit: WeightUnit): string {
  const v = Math.round(kgToUnit(kg, unit) * 10) / 10;
  return `${Number.isInteger(v) ? v.toFixed(0) : v.toFixed(1)} ${unit}`;
}
