/**
 * Expanded default library, one file per primary muscle. Each batch ships with its OWN
 * migration (v5, v6, …) that calls `seedLibraryBatch`, because a migration that has reached a
 * phone is never edited again. The original 63 exercises stay in ../exercises.ts (seeded by v2).
 *
 * Ids follow the same stable scheme `seed:<slug>` and must never change or be reused.
 */
import type { Muscle } from '@/domain/catalog';
import { SEED_EXERCISES, type SeedExercise } from '../exercises';
import { ABS } from './abs';
import { BACK } from './back';
import { BICEPS } from './biceps';
import { CALVES } from './calves';
import { CHEST } from './chest';
import { FOREARMS } from './forearms';
import { GLUTES } from './glutes';
import { HAMSTRINGS } from './hamstrings';
import { QUADS } from './quads';
import { SHOULDERS } from './shoulders';
import { TRICEPS } from './triceps';

export type LibraryBatch = { muscle: Muscle; exercises: SeedExercise[] };

/** Added in order, one per step (each with its own migration in db/migrations.ts). */
export const LIBRARY_BATCHES: LibraryBatch[] = [
  { muscle: 'chest', exercises: CHEST }, // v5
  { muscle: 'back', exercises: BACK }, // v6
  { muscle: 'shoulders', exercises: SHOULDERS }, // v7
  { muscle: 'biceps', exercises: BICEPS }, // v8
  { muscle: 'triceps', exercises: TRICEPS }, // v9
  { muscle: 'forearms', exercises: FOREARMS }, // v10
  { muscle: 'abs', exercises: ABS }, // v11
  { muscle: 'quads', exercises: QUADS }, // v12
  { muscle: 'hamstrings', exercises: HAMSTRINGS }, // v13
  { muscle: 'glutes', exercises: GLUTES }, // v14
  { muscle: 'calves', exercises: CALVES }, // v15
];

/** Every default exercise: the original 63 plus all batches. */
export const ALL_SEED_EXERCISES: SeedExercise[] = [...SEED_EXERCISES, ...LIBRARY_BATCHES.flatMap((b) => b.exercises)];
