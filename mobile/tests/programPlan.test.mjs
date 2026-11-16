import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyPlanPatch, dayPlanStats, formatPlannedVolume, formatRepRange, moveId } from '@/domain/programPlan';

const plan = { targetSets: 3, repMin: 8, repMax: 12, restSeconds: 90, targetWeightKg: null, notes: null };

test('plan limits: sets 1–20, rest 15–600 s, weight 0–1000 kg', () => {
  assert.equal(applyPlanPatch(plan, { targetSets: 0 }).targetSets, 1);
  assert.equal(applyPlanPatch(plan, { targetSets: 25 }).targetSets, 20);
  assert.equal(applyPlanPatch(plan, { restSeconds: 0 }).restSeconds, 15);
  assert.equal(applyPlanPatch(plan, { restSeconds: 900 }).restSeconds, 600);
  assert.equal(applyPlanPatch(plan, { targetWeightKg: -5 }).targetWeightKg, 0);
  assert.equal(applyPlanPatch(plan, { targetWeightKg: 2000 }).targetWeightKg, 1000);
  assert.equal(applyPlanPatch(plan, { targetWeightKg: null }).targetWeightKg, null);
});

test('rep range stays valid: moving one end past the other drags it along', () => {
  const up = applyPlanPatch(plan, { repMin: 13 });
  assert.deepEqual([up.repMin, up.repMax], [13, 13]);
  const down = applyPlanPatch(plan, { repMax: 6 });
  assert.deepEqual([down.repMin, down.repMax], [6, 6]);
  assert.equal(applyPlanPatch(plan, { repMin: 0 }).repMin, 1);
  assert.equal(formatRepRange(8, 12), '8–12');
  assert.equal(formatRepRange(10, 10), '10');
  assert.equal(formatRepRange(null, null), '');
});

const ex = (primaryMuscle, targetSets, targetWeightKg, repMin = 8, repMax = 12) => ({
  primaryMuscle, targetSets, targetWeightKg, repMin, repMax,
});

test('planned day stats: sets, muscles in order, volume range only from targeted exercises', () => {
  const s = dayPlanStats({
    isRest: false,
    exercises: [ex('chest', 3, 60), ex('shoulders', 3, null), ex('chest', 4, 20, 10, 10)],
  });
  assert.equal(s.exercises, 3);
  assert.equal(s.sets, 10);
  assert.deepEqual(s.muscles, ['chest', 'shoulders']);
  assert.equal(s.volumeMinKg, 3 * 60 * 8 + 4 * 20 * 10); // 2240
  assert.equal(s.volumeMaxKg, 3 * 60 * 12 + 4 * 20 * 10); // 2960
  assert.equal(formatPlannedVolume(s.volumeMinKg, s.volumeMaxKg, 'kg', 'en'), '2,240–2,960 kg');
  assert.equal(dayPlanStats({ isRest: false, exercises: [ex('back', 3, null)] }).volumeMinKg, null);
  assert.equal(dayPlanStats({ isRest: true, exercises: [] }).sets, 0);
});

test('planned sets prefill: last working sets first, then plan target, warm-ups ignored', async () => {
  const { plannedSetValues } = await import('@/domain/sets');
  const p = { targetSets: 3, repMin: 6, repMax: 8, targetWeightKg: 60 };
  // no history → target weight + bottom of the rep range
  assert.deepEqual(plannedSetValues(p, undefined, false), [
    { weightKg: 60, reps: 6 }, { weightKg: 60, reps: 6 }, { weightKg: 60, reps: 6 },
  ]);
  // history with a warm-up and only 2 working sets → the third repeats the last working set
  const last = [
    { setType: 'warmup', weightKg: 40, reps: 10 },
    { setType: 'working', weightKg: 62.5, reps: 8 },
    { setType: 'working', weightKg: 65, reps: 6 },
  ];
  assert.deepEqual(plannedSetValues(p, last, false), [
    { weightKg: 62.5, reps: 8 }, { weightKg: 65, reps: 6 }, { weightKg: 65, reps: 6 },
  ]);
  // bodyweight without target → 0 kg
  assert.equal(plannedSetValues({ ...p, targetWeightKg: null }, undefined, true)[0].weightKg, 0);
  assert.equal(plannedSetValues({ ...p, targetWeightKg: null }, undefined, false)[0].weightKg, null);
});

test('moveId swaps neighbours and ignores moves past the ends', () => {
  assert.deepEqual(moveId(['a', 'b', 'c'], 'b', -1), ['b', 'a', 'c']);
  assert.deepEqual(moveId(['a', 'b', 'c'], 'c', 1), ['a', 'b', 'c']);
});
