import { test } from 'node:test';
import assert from 'node:assert/strict';
import { heatLevel, muscleBreakdown, muscleDetail, musclePeriod, perWeek } from '@/domain/muscles';

test('heat levels: 0 only when untrained, 1–5 relative to the top muscle', () => {
  assert.equal(heatLevel(0, 10), 0);
  assert.equal(heatLevel(0.5, 10), 1); // a little is still visible
  assert.equal(heatLevel(4, 10), 2);
  assert.equal(heatLevel(10, 10), 5);
  assert.equal(heatLevel(3, 0), 0);
});

const at = (y, m, d, h = 18) => new Date(y, m - 1, d, h).getTime();
let n = 0;
const set = (extra = {}) => ({ id: `s${++n}`, setType: 'working', weightKg: 50, reps: 10, isCompleted: true, ...extra });
const ex = (exerciseId, primaryMuscle, secondaryMuscles, sets) => ({
  id: `we${++n}`, exerciseId, nameEn: exerciseId, nameAr: exerciseId, primaryMuscle, secondaryMuscles, sets,
});
const workout = (id, startedAt, exercises) => ({
  id, name: id, status: 'completed', startedAt, endedAt: startedAt + 3_600_000, pausedAt: null, pausedTotalMs: 0, exercises,
});
const NOW = at(2026, 11, 14, 12);

const ws = [
  workout('a', at(2026, 11, 12), [
    ex('bench', 'chest', ['triceps', 'shoulders'], [set(), set(), set(), set({ setType: 'warmup' }), set({ isCompleted: false })]),
    ex('pushdown', 'triceps', [], [set(), set()]),
  ]),
  workout('b', at(2026, 11, 13), [ex('bench', 'chest', ['triceps', 'shoulders'], [set(), set()])]),
  workout('old', at(2026, 10, 1), [ex('row', 'back', ['biceps'], [set(), set(), set()])]),
];

test('rolling periods', () => {
  assert.deepEqual(musclePeriod('7d', NOW), { period: { from: '2026-11-08', to: '2026-11-14' }, weeks: 1 });
  assert.equal(musclePeriod('12w', NOW).weeks, 12);
});

test('primary and secondary sets are kept apart; estimate = primary + ½ secondary', () => {
  const rows = muscleBreakdown(ws, musclePeriod('7d', NOW).period);
  const get = (m) => rows.find((r) => r.muscle === m);
  assert.deepEqual([get('chest').primarySets, get('chest').secondarySets, get('chest').estimated, get('chest').workouts], [5, 0, 5, 2]);
  assert.deepEqual([get('triceps').primarySets, get('triceps').secondarySets, get('triceps').estimated, get('triceps').workouts], [2, 5, 4.5, 2]);
  assert.deepEqual([get('shoulders').estimated, get('back').estimated], [2.5, 0]); // back is outside the period
  assert.equal(rows.length, 11); // every muscle listed, untrained ones too
  assert.deepEqual(rows.slice(0, 3).map((r) => r.muscle), ['chest', 'triceps', 'shoulders']);
  assert.equal(get('chest').share, 42); // 5 / 12
  assert.equal(get('back').share, 0);
  assert.equal(muscleBreakdown([], musclePeriod('7d', NOW).period)[0].share, null);
});

test('muscle detail: exercises in the period and weekly estimate over 12 weeks', () => {
  const d = muscleDetail(ws, 'triceps', musclePeriod('30d', NOW).period, NOW, 1);
  assert.deepEqual(d.exercises.map((e) => [e.exerciseId, e.primarySets, e.secondarySets]), [['bench', 0, 5], ['pushdown', 2, 0]]);
  assert.equal(d.weekly.length, 12);
  assert.deepEqual(d.weekly[11], { from: '2026-11-09', estimated: 4.5, isCurrent: true });
  const back = muscleDetail(ws, 'back', musclePeriod('7d', NOW).period, NOW, 1);
  assert.deepEqual(back.exercises, []); // not in the 7-day period…
  assert.equal(back.weekly.reduce((s, w) => s + w.estimated, 0), 3); // …but still in the 12-week history
  assert.equal(perWeek(10, 30 / 7), 2.3);
});
