import { test } from 'node:test';
import assert from 'node:assert/strict';
import { comparePeriods, delta, periodDays, presetPeriods, volumeBuckets } from '@/domain/analytics';

const at = (y, m, d, h = 18) => new Date(y, m - 1, d, h).getTime();
let n = 0;
const set = (weightKg, reps, extra = {}) => ({ id: `s${++n}`, setType: 'working', weightKg, reps, isCompleted: true, ...extra });
const ex = (exerciseId, sets, extra = {}) => ({
  id: `we${++n}`, exerciseId, nameEn: exerciseId, nameAr: exerciseId, primaryMuscle: 'chest', secondaryMuscles: [], sets, ...extra,
});
const workout = (id, startedAt, exercises, minutes = 60) => ({
  id, name: id, status: 'completed', startedAt, endedAt: startedAt + minutes * 60_000, pausedAt: null, pausedTotalMs: 0, exercises,
});
const NO_WARMUPS = { includeWarmups: false };
const NOW = at(2026, 11, 14, 12); // Saturday

test('weekly and monthly volume buckets, warm-ups optional', () => {
  const ws = [
    workout('a', at(2026, 11, 14), [ex('bench', [set(100, 10), set(50, 10, { setType: 'warmup' })])]),
    workout('b', at(2026, 11, 13), [ex('bench', [set(100, 5)])]),
    workout('c', at(2026, 10, 2), [ex('bench', [set(10, 10)])]),
  ];
  const weeks = volumeBuckets(ws, 'week', 3, NOW, 6, NO_WARMUPS); // Saturday-first
  assert.deepEqual(weeks.map((b) => [b.from, b.to, b.volumeKg, b.isCurrent]), [
    ['2026-10-31', '2026-11-06', 0, false],
    ['2026-11-07', '2026-11-13', 500, false],
    ['2026-11-14', '2026-11-20', 1000, true],
  ]);
  const withWarmups = volumeBuckets(ws, 'week', 1, NOW, 6, { includeWarmups: true });
  assert.equal(withWarmups[0].volumeKg, 1500);
  const months = volumeBuckets(ws, 'month', 2, NOW, 6, NO_WARMUPS);
  assert.deepEqual(months.map((b) => [b.from, b.to, b.volumeKg, b.workouts]), [
    ['2026-10-01', '2026-10-31', 100, 1],
    ['2026-11-01', '2026-11-30', 1500, 2],
  ]);
});

test('preset periods are like for like: an unfinished week/month vs the same elapsed days', () => {
  const w = presetPeriods('week', NOW, 1); // Saturday: Mon–Sat this week vs Mon–Sat last week
  assert.deepEqual([w.current, w.previous, w.partial], [
    { from: '2026-11-09', to: '2026-11-14' }, { from: '2026-11-02', to: '2026-11-07' }, true,
  ]);
  const sun = presetPeriods('week', at(2026, 11, 15), 1); // last day: full weeks
  assert.deepEqual([sun.previous, sun.partial], [{ from: '2026-11-02', to: '2026-11-08' }, false]);
  const m = presetPeriods('month', at(2026, 3, 31), 1); // finished month vs the whole previous month
  assert.deepEqual([m.current, m.previous, m.partial], [
    { from: '2026-03-01', to: '2026-03-31' }, { from: '2026-02-01', to: '2026-02-28' }, false,
  ]);
  assert.equal(m.comparable, true); // whole months: a normal calendar comparison
  const m2 = presetPeriods('month', at(2026, 3, 30), 1); // 30 elapsed days, Feb has only 28
  assert.deepEqual([m2.previous, m2.partial, m2.comparable], [{ from: '2026-02-01', to: '2026-02-28' }, true, false]);
  const m3 = presetPeriods('month', NOW, 1); // Nov 1–14 vs Oct 1–14
  assert.deepEqual([m3.previous, m3.comparable], [{ from: '2026-10-01', to: '2026-10-14' }, true]);
  const m4 = presetPeriods('month', at(2026, 3, 28), 1); // Mar 1–28 vs all of Feb (28 days): equal
  assert.equal(m4.comparable, true);
  assert.equal(presetPeriods('week', NOW, 1).comparable, true);
  const d = presetPeriods('days30', NOW, 1);
  assert.deepEqual([d.current, d.previous], [{ from: '2026-10-16', to: '2026-11-14' }, { from: '2026-09-16', to: '2026-10-15' }]);
  assert.equal(periodDays(d.current), 30);
  assert.equal(periodDays(d.previous), 30);
});

test('comparison: totals, weights only for exercises in both periods, muscles', () => {
  const ws = [
    workout('cur1', at(2026, 11, 10), [ex('bench', [set(85, 5), set(40, 10, { setType: 'warmup' })]), ex('squat', [set(100, 5)], { primaryMuscle: 'quads' })], 50),
    workout('prev1', at(2026, 11, 3), [ex('bench', [set(80, 5), set(90, 1, { isCompleted: false })])], 40),
    workout('prev2', at(2026, 11, 5), [ex('row', [set(60, 10)], { primaryMuscle: 'back' })], 30),
  ];
  const { current, previous } = presetPeriods('week', NOW, 1);
  const c = comparePeriods(ws, current, previous, NO_WARMUPS);
  assert.deepEqual([c.workouts.current, c.workouts.previous, c.workouts.percent], [1, 2, -50]);
  assert.deepEqual([c.sets.current, c.sets.previous], [3, 2]); // warm-up counted as performed; unfinished set not
  assert.deepEqual([c.volumeKg.current, c.volumeKg.previous], [925, 1000]);
  assert.deepEqual([c.durationMs.current, c.durationMs.previous], [50 * 60_000, 70 * 60_000]);
  assert.deepEqual(c.weights.map((x) => [x.exerciseId, x.previous, x.current, x.diff]), [['bench', 80, 85, 5]]); // squat/row not in both
  assert.deepEqual(c.muscles.map((m) => [m.muscle, m.current, m.previous]), [['chest', 1, 1], ['quads', 1, 0], ['back', 0, 1]]);
});

test('custom periods: different lengths or a future end are not comparable', async () => {
  const { customComparable } = await import('@/domain/analytics');
  const today = '2026-11-14';
  assert.deepEqual(customComparable({ from: '2026-11-01', to: '2026-11-14' }, { from: '2026-10-18', to: '2026-10-31' }, today), { sameLength: true, endsInFuture: false });
  assert.equal(customComparable({ from: '2026-10-16', to: '2026-11-14' }, { from: '2026-10-01', to: '2026-10-07' }, today).sameLength, false);
  assert.equal(customComparable({ from: '2026-11-10', to: '2026-11-20' }, { from: '2026-10-01', to: '2026-10-11' }, today).endsInFuture, true);
});

test('the same weight entered in kg and in lb is not a weight change', () => {
  const ws = [
    workout('cur', at(2026, 11, 10), [ex('bench', [set(45.359237, 5)])]), // 100 lb
    workout('prev', at(2026, 11, 3), [ex('bench', [set(45.36, 5)])]),
  ];
  const c = comparePeriods(ws, { from: '2026-11-09', to: '2026-11-14' }, { from: '2026-11-02', to: '2026-11-07' }, NO_WARMUPS);
  assert.equal(c.weights[0].diff, 0);
});

test('no percentage against zero', () => {
  assert.equal(delta(5, 0).percent, null);
  assert.equal(delta(0, 0).percent, null);
  assert.equal(delta(15, 10).percent, 50);
});
