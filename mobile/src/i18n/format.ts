import type { Language } from '@/data/types';

/** Locale tag; Arabic uses Latin digits so numbers match what users type and see in sets. */
export const localeTag = (lang: Language) => (lang === 'ar' ? 'ar-u-nu-latn' : 'en');

export function formatShortDate(ms: number, lang: Language): string {
  return new Intl.DateTimeFormat(localeTag(lang), { day: 'numeric', month: 'short' }).format(new Date(ms));
}

/** e.g. "Nov 13, 2026" / "13 نوفمبر 2026". */
export function formatMediumDate(ms: number, lang: Language): string {
  return new Intl.DateTimeFormat(localeTag(lang), { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(ms));
}

/** e.g. "Fri, Nov 13, 2026" / "الجمعة، 13 نوفمبر 2026". */
export function formatLongDate(ms: number, lang: Language): string {
  return new Intl.DateTimeFormat(localeTag(lang), {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(ms));
}

/** Local clock time, e.g. "6:05 PM" / "6:05 م". */
export function formatTime(ms: number, lang: Language): string {
  return new Intl.DateTimeFormat(localeTag(lang), { hour: 'numeric', minute: '2-digit' }).format(new Date(ms));
}
