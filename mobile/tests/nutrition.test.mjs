import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ACTIVITY_FACTORS,
  bmrMifflin,
  DEFAULT_NUTRITION_PREFS,
  nutritionTargets,
  roundCalories,
  sanitizeNutritionPrefs,
  waterLiters,
} from '@/domain/nutrition';
import { EMPTY_PROFILE, sanitizeProfile, validateProfile } from '@/domain/profile';

const base = { weightKg: 80, heightCm: 180, age: 30, sex: 'male', activity: 'sedentary', goal: 'maintain' };
const run = (patch = {}) => nutritionTargets({ ...base, ...patch });
const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, `${a} ≈ ${b}`);

test('Mifflin-St Jeor BMR', () => {
  assert.equal(bmrMifflin(80, 180, 30, 'male'), 1780);
  assert.equal(bmrMifflin(60, 165, 30, 'female'), 1320.25);
});

test('TDEE uses the five activity factors', () => {
  for (const [activity, f] of Object.entries(ACTIVITY_FACTORS)) close(run({ activity }).value.tdee, 1780 * f);
  assert.deepEqual(Object.values(ACTIVITY_FACTORS), [1.2, 1.375, 1.55, 1.725, 1.9]);
});

test('goals: maintain = TDEE, fat loss −20 %, muscle gain +10 %', () => {
  const tdee = 1780 * 1.55;
  close(run({ activity: 'moderate' }).value.calories, tdee);
  close(run({ activity: 'moderate', goal: 'cut' }).value.calories, tdee * 0.8);
  close(run({ activity: 'moderate', goal: 'bulk' }).value.calories, tdee * 1.1);
  assert.equal(run({ activity: 'moderate', goal: 'cut' }).value.clampedToMinimum, false);
});

test('safe minimum: never below max(BMR, 1200 female / 1500 male)', () => {
  // 45 kg, 155 cm, 40 y female: BMR 1007.75; sedentary cut = 967.4 → raised to 1200
  const r = run({ weightKg: 45, heightCm: 155, age: 40, sex: 'female', goal: 'cut' }).value;
  assert.equal(r.calories, 1200);
  assert.equal(r.clampedToMinimum, true);
  // BMR above the sex floor → the floor is the BMR (male 120 kg: BMR 2180 > 1500; sedentary cut = 2092.8)
  const big = run({ weightKg: 120, goal: 'cut' }).value;
  close(big.minimumCalories, 2180);
  close(big.calories, 2180);
  assert.equal(big.clampedToMinimum, true);
});

test('macros: protein range and target, fat 25 %, carbs the rest, energy adds up', () => {
  for (const goal of ['maintain', 'cut', 'bulk']) {
    const v = run({ activity: 'active', goal }).value;
    close(v.protein.min, 1.6 * 80);
    close(v.protein.max, 2.2 * 80);
    close(v.fat * 9, v.calories * 0.25);
    close(v.protein.target * 4 + v.carbs * 4 + v.fat * 9, v.calories);
    assert.ok(v.carbs >= 0);
  }
  close(run({ goal: 'maintain' }).value.protein.target, 128);
  close(run({ goal: 'bulk' }).value.protein.target, 144);
  close(run({ goal: 'cut' }).value.protein.target, 160);
});

test('carbs never go negative; when protein + fat exceed the calories, energy still adds up', () => {
  const v = run({ weightKg: 300, heightCm: 140, age: 90, sex: 'female', goal: 'cut' }).value;
  assert.ok(v.carbs >= 0);
  assert.equal(v.macrosAdjusted, false);
  // extreme: protein 800 g alone is 3200 kcal of ~3790 → fat lowered, carbs 0
  const x = run({ weightKg: 400, heightCm: 80, age: 90, sex: 'female', goal: 'cut' }).value;
  assert.equal(x.macrosAdjusted, true);
  assert.equal(x.carbs, 0);
  close(x.protein.target * 4 + x.fat * 9, x.calories);
  assert.ok(x.fat >= 0);
});

test('adults only, with the birth-year uncertainty: "maybe 17" is not calculated', () => {
  assert.deepEqual(run({ age: 18, youngestAge: 17 }), { ok: false, reason: 'under18' });
  assert.ok(run({ age: 19, youngestAge: 18 }).ok);
});

test('displayed numbers add up to the displayed calories (within one gram of carbs)', async () => {
  const { displayMacros } = await import('@/domain/nutrition');
  for (const goal of ['maintain', 'cut', 'bulk']) {
    for (const activity of ['sedentary', 'moderate', 'veryActive']) {
      const d = displayMacros(run({ goal, activity }).value);
      assert.ok(Math.abs(d.protein * 4 + d.carbs * 4 + d.fat * 9 - d.calories) <= 2, JSON.stringify(d));
    }
  }
  // reviewer's example: 80 kg male, sedentary, maintain → 2140 shown
  const d = displayMacros(run().value);
  assert.equal(d.calories, 2140);
  assert.ok(Math.abs(d.protein * 4 + d.carbs * 4 + d.fat * 9 - 2140) <= 2);
});

test('fibre (min 25 g) and water (35 ml/kg)', () => {
  const v = run().value; // 1780 × 1.2 = 2136 kcal
  close(v.fiber, 2136 * 0.014);
  assert.equal(run({ weightKg: 45, heightCm: 155, age: 40, sex: 'female' }).value.fiber, 25);
  assert.equal(v.waterMl, 2800);
  assert.equal(waterLiters(2800), 2.8);
  assert.equal(roundCalories(2136), 2140);
});

test('missing data is listed; under 18 is not calculated', () => {
  assert.deepEqual(
    nutritionTargets({ weightKg: null, heightCm: 180, age: null, sex: null, activity: null, goal: 'cut' }).missing,
    ['weight', 'age', 'sex', 'activity'],
  );
  assert.deepEqual(run({ age: 17 }), { ok: false, reason: 'under18' });
  assert.ok(run({ age: 18 }).ok);
});

test('stored prefs and profile sex are read tolerantly; older profiles have no sex', () => {
  assert.deepEqual(sanitizeNutritionPrefs(null), DEFAULT_NUTRITION_PREFS);
  assert.deepEqual(sanitizeNutritionPrefs({ activity: 'moderate', goal: 'x' }), { activity: 'moderate', goal: null });
  assert.equal(sanitizeProfile({ name: 'A' }).sex, null);
  assert.equal(sanitizeProfile({ sex: 'female' }).sex, 'female');
  assert.equal(sanitizeProfile({ sex: 'other' }).sex, null);
  const form = { name: '', birthYear: '', heightCm: '', bodyWeight: '', trainingSince: null, bio: '', sex: 'male' };
  assert.equal(validateProfile(form, EMPTY_PROFILE, 'kg', Date.now()).value.sex, 'male');
});

test('the display unit never changes the result: re-saving the profile in lb keeps the same kg', () => {
  const saved = { ...EMPTY_PROFILE, bodyWeightKg: 80 };
  const form = { name: '', birthYear: '', heightCm: '', bodyWeight: '176.37', trainingSince: null, bio: '', sex: 'male' };
  const kg = validateProfile(form, saved, 'lb', Date.now()).value.bodyWeightKg; // 80 kg shown as 176.37 lb
  assert.equal(kg, 80);
  assert.deepEqual(run({ weightKg: kg }), run({ weightKg: 80 }));
});
