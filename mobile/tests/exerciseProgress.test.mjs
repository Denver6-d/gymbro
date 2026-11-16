import { test } from 'node:test';
import assert from 'node:assert/strict';
import { axisBounds, inRange, nearestIndex, progressChange, progressPoints, weightsUsed } from '@/domain/exerciseProgress';

let n = 0;
const set = (weightKg, reps, extra = {}) => ({ id: `s${++n}`, setType: 'working', weightKg, reps, isCompleted: true, ...extra });
const session = (workoutId, startedAt, sets) => ({ workoutId, workoutName: workoutId, startedAt, sets });

// newest first, as the repository returns them
const sessions = [
  session('c', 300, [set(80, 6), set(70, 10)]),
  session('b', 200, [set(100, 1), set(70, 8), set(120, 5, { setType: 'warmup' })]),
  session('a', 100, [set(60, 12), set(70, 6), set(200, 1, { isCompleted: false })]),
];

test('heaviest weight per session, oldest first; warm-ups and unfinished sets ignored', () => {
  assert.deepEqual(progressPoints(sessions, 'weight').map((p) => [p.workoutId, p.value]), [['a', 70], ['b', 100], ['c', 80]]);
});

test('heaviest weight is not the best performance: e1RM can disagree', () => {
  const e = progressPoints(sessions, 'e1rm').map((p) => [p.workoutId, Math.round(p.value * 10) / 10]);
  // a: 60×12 → 84 beats 70×6 → 84 (tie keeps first); b: 100×1 → 100 vs 70×8 → 88.7; c: 80×6 → 96 vs 70×10 → 93.3
  assert.deepEqual(e, [['a', 84], ['b', 100], ['c', 96]]);
  // more than 12 reps is never estimated
  assert.deepEqual(progressPoints([session('x', 1, [set(50, 15)])], 'e1rm'), []);
});

test('reps are compared at one weight only; most used weight first', () => {
  assert.deepEqual(weightsUsed(sessions), [70, 100, 80, 60]);
  assert.deepEqual(progressPoints(sessions, 'reps', 70).map((p) => [p.workoutId, p.value]), [['a', 6], ['b', 8], ['c', 10]]);
  assert.deepEqual(progressPoints(sessions, 'reps', null), []);
  // bodyweight
  assert.deepEqual(progressPoints([session('x', 1, [set(0, 12)])], 'reps', 0).map((p) => p.value), [12]);
  assert.deepEqual(progressPoints([session('x', 1, [set(0, 12)])], 'weight'), []);
});

test('session volume of working sets', () => {
  assert.deepEqual(progressPoints(sessions, 'volume').map((p) => p.value), [720 + 420, 100 + 560, 480 + 700]);
});

test('change needs two sessions; ranges by calendar months', () => {
  const pts = progressPoints(sessions, 'weight');
  assert.equal(progressChange(pts.slice(0, 1)), null);
  const c = progressChange(pts);
  assert.deepEqual([c.first.value, c.last.value, c.best.value, c.diff, c.percent], [70, 80, 100, 10, 14]);

  const now = new Date(2026, 10, 14).getTime();
  const p = (y, m, d) => ({ startedAt: new Date(y, m - 1, d).getTime(), value: 1 });
  const all = [p(2025, 11, 13), p(2026, 5, 14), p(2026, 8, 14), p(2026, 11, 1)];
  assert.equal(inRange(all, '3m', now).length, 2); // from Aug 14
  assert.equal(inRange(all, '6m', now).length, 3); // from May 14
  assert.equal(inRange(all, '1y', now).length, 3); // from Nov 14 2025
  assert.equal(inRange(all, 'all', now).length, 4);
  // May 31 − 3 months = Feb 28 (clamped), so Feb 28 – Mar 2 are included
  const may31 = new Date(2026, 4, 31, 12).getTime();
  assert.equal(inRange([p(2026, 2, 28), p(2026, 3, 2), p(2026, 2, 27)], '3m', may31).length, 2);
  // unit-conversion noise is no change
  const noise = progressChange([{ startedAt: 1, value: 45.36 }, { startedAt: 2, value: 45.359237 }]);
  assert.deepEqual([noise.diff, noise.percent], [0, 0]);
});

test('axis bounds and nearest point', () => {
  assert.deepEqual(axisBounds([60, 80]), { min: 58, max: 82 });
  assert.deepEqual(axisBounds([100, 100]), { min: 90, max: 110 });
  assert.equal(axisBounds([1, 2]).min >= 0, true);
  assert.equal(nearestIndex([{ startedAt: 10 }, { startedAt: 20 }, { startedAt: 40 }], 28), 1);
  assert.equal(nearestIndex([], 5), -1);
});
