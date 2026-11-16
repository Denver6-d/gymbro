/**
 * Default exercises shipped in v5–v15 and later withdrawn from the library (review, v16).
 * Their ids stay reserved forever: never reuse them for another exercise.
 *
 * On phones that already have them, migration v16 hides each one (soft delete) ONLY if it was
 * never used in a workout or a program — history and plans that use it keep working.
 */
export const RETIRED_EXERCISES: { id: string; reason: 'timedHold' | 'assisted' | 'duplicate' }[] = [
  // Held for time: sets are logged as weight × reps (1–100), so a hold cannot be recorded correctly.
  { id: 'seed:plank', reason: 'timedHold' },
  { id: 'seed:side-plank', reason: 'timedHold' },
  { id: 'seed:hollow-body-hold', reason: 'timedHold' },
  { id: 'seed:superman-hold', reason: 'timedHold' },
  { id: 'seed:dead-hang', reason: 'timedHold' },
  { id: 'seed:plate-pinch-hold', reason: 'timedHold' },
  { id: 'seed:wall-sit', reason: 'timedHold' },
  // The weight entered is ASSISTANCE: more weight = easier, which would invert records and volume.
  { id: 'seed:assisted-pull-up-machine', reason: 'assisted' },
  { id: 'seed:assisted-dip-machine', reason: 'assisted' },
  // Same movement and equipment as an existing exercise (would split history and records).
  { id: 'seed:rope-triceps-pushdown', reason: 'duplicate' }, // = seed:triceps-pushdown (bar or rope)
  { id: 'seed:wide-grip-lat-pulldown', reason: 'duplicate' }, // = seed:lat-pulldown
  { id: 'seed:high-to-low-cable-fly', reason: 'duplicate' }, // = seed:cable-crossover
  { id: 'seed:alternating-dumbbell-curl', reason: 'duplicate' }, // = seed:dumbbell-curl
  { id: 'seed:close-grip-chin-up', reason: 'duplicate' }, // = seed:chin-up
];
