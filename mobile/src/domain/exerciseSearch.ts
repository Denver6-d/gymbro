import type { Exercise, Language } from '@/data/types';
import type { Difficulty, Equipment, Movement, Muscle } from './catalog';

export type ExerciseFilter = {
  query: string;
  muscle: Muscle | null;
  equipment: Equipment | null;
  movement: Movement | null;
  difficulty: Difficulty | null;
  favoritesOnly: boolean;
};

export const EMPTY_FILTER: ExerciseFilter = {
  query: '',
  muscle: null,
  equipment: null,
  movement: null,
  difficulty: null,
  favoritesOnly: false,
};

/**
 * Normalize for forgiving search: lowercase, strip Arabic diacritics/tatweel,
 * unify alef/yaa/taa-marbuta variants, drop punctuation.
 */
export function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[ً-ٰٟـ]/g, '') // tashkeel + tatweel
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/['’]/g, '') // "Farmer's" matches "farmers"
    .replace(/[^0-9a-z؀-ۿ]+/g, ' ') // keep Latin, digits, Arabic block
    .trim();
}

export function exerciseName(e: Pick<Exercise, 'nameEn' | 'nameAr'>, lang: Language): string {
  return lang === 'ar' ? e.nameAr : e.nameEn;
}

/** Number of non-query filters currently active (for the "Clear" affordance). */
export function activeFilterCount(f: ExerciseFilter): number {
  return [f.muscle, f.equipment, f.movement, f.difficulty].filter((v) => v !== null).length + (f.favoritesOnly ? 1 : 0);
}

/**
 * Every query word must appear in the English OR Arabic name (either language works
 * regardless of the UI language). Muscle filter matches the PRIMARY muscle.
 * Results sorted by name in the current language.
 */
export function filterExercises(list: Exercise[], f: ExerciseFilter, lang: Language): Exercise[] {
  const words = normalize(f.query).split(' ').filter(Boolean);
  const result = list.filter((e) => {
    if (f.muscle && e.primaryMuscle !== f.muscle) return false;
    if (f.equipment && e.equipment !== f.equipment) return false;
    if (f.movement && e.movement !== f.movement) return false;
    if (f.difficulty && e.difficulty !== f.difficulty) return false;
    if (f.favoritesOnly && !e.isFavorite) return false;
    if (words.length === 0) return true;
    const haystack = `${normalize(e.nameEn)} ${normalize(e.nameAr)}`;
    return words.every((w) => haystack.includes(w));
  });
  const collator = new Intl.Collator(lang);
  return result.sort((a, b) => collator.compare(exerciseName(a, lang), exerciseName(b, lang)));
}
