import { isMuscle, type Muscle } from '@/domain/catalog';

/** Parse a JSON muscle list stored in a snapshot column; unknown values are dropped. */
export function parseMuscles(json: string): Muscle[] {
  try {
    const arr: unknown = JSON.parse(json);
    return Array.isArray(arr) ? arr.filter(isMuscle) : [];
  } catch {
    return [];
  }
}
