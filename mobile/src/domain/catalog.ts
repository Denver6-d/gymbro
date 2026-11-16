/** Fixed taxonomies (SPEC §4.2, §4.3). Stored as these string codes; labels come from i18n. */

export const MUSCLES = [
  'chest',
  'back',
  'shoulders',
  'biceps',
  'triceps',
  'forearms',
  'abs',
  'quads',
  'hamstrings',
  'glutes',
  'calves',
] as const;
export type Muscle = (typeof MUSCLES)[number];

export const EQUIPMENT = ['barbell', 'dumbbell', 'cable', 'machine', 'smith', 'bodyweight', 'bands', 'other'] as const;
export type Equipment = (typeof EQUIPMENT)[number];

export const MOVEMENTS = ['compound', 'isolation'] as const;
export type Movement = (typeof MOVEMENTS)[number];

export const DIFFICULTIES = ['beginner', 'intermediate', 'advanced'] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

export const isMuscle = (v: unknown): v is Muscle => MUSCLES.includes(v as Muscle);
export const isEquipment = (v: unknown): v is Equipment => EQUIPMENT.includes(v as Equipment);
export const isMovement = (v: unknown): v is Movement => MOVEMENTS.includes(v as Movement);
export const isDifficulty = (v: unknown): v is Difficulty => DIFFICULTIES.includes(v as Difficulty);
