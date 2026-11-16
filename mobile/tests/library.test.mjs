/**
 * Validation of the whole default exercise library (original 63 + every batch).
 * Runs with `npm test` (Node's built-in runner, nothing installed).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DIFFICULTIES, EQUIPMENT, MOVEMENTS, MUSCLES } from '@/domain/catalog';
import { normalize } from '@/domain/exerciseSearch';
import { skipConflicting } from '@/domain/libraryConflicts';
import { SEED_EXERCISES } from '@/db/seed/exercises';
import { ALL_SEED_EXERCISES, LIBRARY_BATCHES } from '@/db/seed/library';
import { RETIRED_EXERCISES } from '@/db/seed/library/retired';
import { createHash } from 'node:crypto';

/** Fingerprint of the 63 exercises seeded by v2 (already on phones). */
const ORIGINAL_63_SHA256 = 'aa274c7baade704b174720240e94e3bacac2c0cb448d0c9137ca67b035f5fe7a';

/**
 * Coverage per primary muscle (enforced once that muscle's batch has shipped). Lowered for
 * chest/back/biceps/forearms/abs/quads after the v16 review retired timed holds, assisted
 * machines and duplicates (see seed/library/retired.ts) — no filler was added to compensate.
 */
const TARGETS = {
  chest: { count: 30, equipment: ['barbell', 'dumbbell', 'cable', 'machine', 'smith', 'bodyweight', 'bands'] },
  back: { count: 31, equipment: ['barbell', 'dumbbell', 'cable', 'machine', 'smith', 'bodyweight', 'bands'] },
  shoulders: { count: 30, equipment: ['barbell', 'dumbbell', 'cable', 'machine', 'smith', 'bodyweight', 'bands'] },
  biceps: { count: 21, equipment: ['barbell', 'dumbbell', 'cable', 'machine', 'bodyweight', 'bands'] },
  triceps: { count: 22, equipment: ['barbell', 'dumbbell', 'cable', 'machine', 'smith', 'bodyweight', 'bands'] },
  forearms: { count: 11, equipment: ['barbell', 'dumbbell', 'cable', 'bands', 'other'] },
  abs: { count: 24, equipment: ['bodyweight', 'cable', 'machine', 'dumbbell', 'bands', 'other'] },
  quads: { count: 31, equipment: ['barbell', 'dumbbell', 'cable', 'machine', 'smith', 'bodyweight', 'bands'] },
  hamstrings: { count: 20, equipment: ['barbell', 'dumbbell', 'cable', 'machine', 'smith', 'bodyweight', 'bands'] },
  glutes: { count: 24, equipment: ['barbell', 'dumbbell', 'cable', 'machine', 'smith', 'bodyweight', 'bands'] },
  calves: { count: 12, equipment: ['machine', 'smith', 'barbell', 'dumbbell', 'bodyweight', 'bands'] },
};

const all = ALL_SEED_EXERCISES;

test('ids: unique, stable format, and the original 63 are unchanged', () => {
  const ids = all.map((e) => e.id);
  assert.equal(new Set(ids).size, ids.length, 'duplicate id');
  for (const id of ids) assert.match(id, /^seed:[a-z0-9]+(-[a-z0-9]+)*$/, id);
  assert.equal(SEED_EXERCISES.length, 63);
  assert.deepEqual(all.slice(0, 63).map((e) => e.id), SEED_EXERCISES.map((e) => e.id));
});

test('every field is complete and valid', () => {
  for (const e of all) {
    const where = e.id;
    for (const f of ['en', 'ar', 'descEn', 'descAr']) {
      assert.equal(typeof e[f], 'string', `${where} ${f}`);
      assert.ok(e[f].trim().length > 0 && e[f] === e[f].trim(), `${where} ${f} empty or untrimmed`);
    }
    assert.ok(/[؀-ۿ]/.test(e.ar) && /[؀-ۿ]/.test(e.descAr), `${where} Arabic text missing`);
    assert.ok(e.descEn.length >= 20 && e.descEn.length <= 220, `${where} descEn length ${e.descEn.length}`);
    assert.ok(e.descAr.length >= 15 && e.descAr.length <= 220, `${where} descAr length ${e.descAr.length}`);
    assert.ok(MUSCLES.includes(e.primary), `${where} primary ${e.primary}`);
    assert.ok(EQUIPMENT.includes(e.equipment), `${where} equipment ${e.equipment}`);
    assert.ok(MOVEMENTS.includes(e.movement), `${where} movement ${e.movement}`);
    assert.ok(DIFFICULTIES.includes(e.difficulty), `${where} difficulty ${e.difficulty}`);
    assert.ok(Array.isArray(e.secondary), `${where} secondary`);
    for (const m of e.secondary) assert.ok(MUSCLES.includes(m), `${where} secondary ${m}`);
    assert.equal(new Set(e.secondary).size, e.secondary.length, `${where} secondary repeated`);
    assert.ok(!e.secondary.includes(e.primary), `${where} primary listed as secondary`);
  }
});

test('no duplicate names after normalisation (English and Arabic, across the whole library)', () => {
  for (const key of ['en', 'ar']) {
    const seen = new Map();
    for (const e of all) {
      const n = normalize(e[key]);
      assert.ok(!seen.has(n), `${key} name "${e[key]}" (${e.id}) duplicates ${seen.get(n)}`);
      seen.set(n, e.id);
    }
  }
});

test('batches: one per muscle, in order, every exercise belongs to its muscle', () => {
  const muscles = LIBRARY_BATCHES.map((b) => b.muscle);
  assert.equal(new Set(muscles).size, muscles.length, 'a muscle has two batches');
  for (const b of LIBRARY_BATCHES) {
    assert.ok(b.exercises.length > 0, `${b.muscle} batch is empty`);
    for (const e of b.exercises) assert.equal(e.primary, b.muscle, `${e.id} is in the ${b.muscle} batch`);
  }
});

test('coverage targets for every muscle whose batch has shipped', () => {
  for (const b of LIBRARY_BATCHES) {
    const target = TARGETS[b.muscle];
    const mine = all.filter((e) => e.primary === b.muscle);
    assert.ok(mine.length >= target.count, `${b.muscle}: ${mine.length} < ${target.count}`);
    const eq = new Set(mine.map((e) => e.equipment));
    for (const q of target.equipment) assert.ok(eq.has(q), `${b.muscle}: no ${q} exercise`);
  }
});

test('the original 63 are unchanged in CONTENT, not only ids (v2 has shipped)', () => {
  const digest = createHash('sha256').update(JSON.stringify(SEED_EXERCISES)).digest('hex');
  assert.equal(digest, ORIGINAL_63_SHA256, 'src/db/seed/exercises.ts content changed — add a new migration instead');
});

test('migrations: v1–v4 schema, one per batch in a fixed order, the v16 review, then v17 profiles', async () => {
  const { MIGRATIONS, SCHEMA_VERSION, createProfilesTable } = await import('@/db/migrations');
  assert.deepEqual(LIBRARY_BATCHES.map((b) => b.muscle), [
    'chest', 'back', 'shoulders', 'biceps', 'triceps', 'forearms', 'abs', 'quads', 'hamstrings', 'glutes', 'calves',
  ]); // shipped as v5…v15 in this order: never reorder or insert in the middle
  assert.equal(MIGRATIONS.length, 4 + LIBRARY_BATCHES.length + 2);
  assert.equal(SCHEMA_VERSION, 17);
  assert.equal(MIGRATIONS[16], createProfilesTable);
  for (const m of MIGRATIONS.slice(4)) assert.equal(typeof m, 'function');
});

test('retired exercises: listed once, stable ids, never back in the library', () => {
  const ids = RETIRED_EXERCISES.map((r) => r.id);
  assert.equal(new Set(ids).size, ids.length);
  const live = new Set(all.map((e) => e.id));
  for (const id of ids) {
    assert.match(id, /^seed:[a-z0-9-]+$/);
    assert.ok(!live.has(id), `${id} is retired but still in the library`);
  }
});

test('conflicts: a default is skipped when a custom exercise has the same name after normalisation', () => {
  const seeds = [
    { id: 'seed:a', en: 'Incline Dumbbell Fly', ar: 'تفتيح مائل بالدمبل' },
    { id: 'seed:b', en: 'Cable Crossover', ar: 'تقاطع الكابل' },
    { id: 'seed:c', en: 'Hammer Curl', ar: 'كيرل المطرقة' },
    { id: 'seed:d', en: 'Close-Grip Bench Press', ar: 'ضغط بنش بقبضة ضيقة' },
  ];
  const customs = [
    { nameEn: 'incline dumbbell  FLY', nameAr: '' }, // case / spaces
    { nameEn: 'My crossover', nameAr: 'تقاطع الكابل' }, // Arabic name only
    { nameEn: 'x', nameAr: 'كيرل المطرقه' }, // ة / ه
    { nameEn: 'Close Grip Bench Press', nameAr: 'y' }, // hyphen vs space
  ];
  const { keep, skipped } = skipConflicting(seeds, customs);
  assert.deepEqual(skipped.map((s) => s.id), ['seed:a', 'seed:b', 'seed:c', 'seed:d']);
  assert.deepEqual(keep, []);
  // empty / unrelated custom names never block anything
  assert.equal(skipConflicting(seeds, [{ nameEn: '', nameAr: '' }, { nameEn: 'Squat', nameAr: 'سكوات' }]).keep.length, 4);
  // hamza variants: أ / إ / آ / ا
  assert.equal(skipConflicting([{ en: 'Z', ar: 'إطالة' }], [{ nameEn: 'q', nameAr: 'اطالة' }]).keep.length, 0);
});
