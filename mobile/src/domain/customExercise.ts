import type { Exercise } from '@/data/types';
import type { Difficulty, Equipment, Movement, Muscle } from './catalog';
import { normalize } from './exerciseSearch';

export const NAME_MAX = 60;
export const TEXT_MAX = 1000;

export type CustomExerciseInput = {
  name: string;
  primaryMuscle: Muscle | null;
  secondaryMuscles: Muscle[];
  equipment: Equipment | null;
  movement: Movement;
  difficulty: Difficulty;
  description: string;
  notes: string;
};

/** Input after validation: required fields guaranteed, text trimmed. */
export type ValidCustomExercise = Omit<CustomExerciseInput, 'primaryMuscle' | 'equipment'> & {
  primaryMuscle: Muscle;
  equipment: Equipment;
};

export type CustomExerciseError =
  | 'nameRequired'
  | 'nameTooLong'
  | 'nameDuplicate'
  | 'primaryRequired'
  | 'equipmentRequired'
  | 'textTooLong';

/**
 * Validate a custom exercise. `existing` is the current library; `selfId` excludes the
 * exercise being edited from the duplicate-name check (compares EN and AR names, normalized).
 */
export function validateCustomExercise(
  input: CustomExerciseInput,
  existing: Exercise[],
  selfId: string | null,
): { ok: true; value: ValidCustomExercise } | { ok: false; errors: CustomExerciseError[] } {
  const errors: CustomExerciseError[] = [];
  const name = input.name.trim().replace(/\s+/g, ' ');
  const description = input.description.trim();
  const notes = input.notes.trim();

  if (!name) errors.push('nameRequired');
  else if (name.length > NAME_MAX) errors.push('nameTooLong');
  else {
    const n = normalize(name);
    const dup = existing.some(
      (e) => e.id !== selfId && (normalize(e.nameEn) === n || normalize(e.nameAr) === n),
    );
    if (dup) errors.push('nameDuplicate');
  }
  if (!input.primaryMuscle) errors.push('primaryRequired');
  if (!input.equipment) errors.push('equipmentRequired');
  if (description.length > TEXT_MAX || notes.length > TEXT_MAX) errors.push('textTooLong');

  if (errors.length > 0 || !input.primaryMuscle || !input.equipment) return { ok: false, errors };

  const primary = input.primaryMuscle;
  return {
    ok: true,
    value: {
      ...input,
      name,
      description,
      notes,
      primaryMuscle: primary,
      equipment: input.equipment,
      // A muscle can't be both primary and secondary; drop duplicates.
      secondaryMuscles: [...new Set(input.secondaryMuscles)].filter((m) => m !== primary),
    },
  };
}
