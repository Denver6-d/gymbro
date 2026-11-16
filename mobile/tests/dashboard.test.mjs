import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDashboard,
  muscleSets,
  sessionsByExercise,
  startOfWeek,
  volumeTrend,
  weekActivity,
  weekStreak,
} from '@/domain/dashboard';

const at = (y, m, d, h = 18) => new Date(y, m - 1, d, h).getTime();
let n = 0;
const set = (weightKg, reps, extra = {}) => ({
  id: `s${++n}`, setType: 'working', weightKg, reps, isCompleted: true, ...extra,
});
const ex = (exerciseId, sets, extra = {}) => ({
  id: `we${++n}`, exerciseId, nameEn: exerciseId, nameAr: exerciseId,
  primaryMuscle: 'chest', secondaryMuscles: [], sets, ...extra,
});
const workout = (id, startedAt, exercises, minutes = 60) => ({
  id, name: id, status: 'completed', startedAt, endedAt: startedAt + minutes * 60_000,
  pausedAt: null, pausedTotalMs: 0, exercises,
});

// 2026-11-14 is a Saturday.
const NOW = at(2026, 11, 14, 12);

test('week start: Saturday-first and Monday-first', () => {
  assert.equal(startOfWeek(NOW, 6), at(2026, 11, 14, 0));
  assert.equal(startOfWeek(NOW, 1), at(2026, 11, 9, 0));
  assert.equal(startOfWeek(at(2026, 11, 20), 6), at(2026, 11, 14, 0)); // Friday → same Saturday
});

test('week activity counts the current week only; distinct exercises; rest days so far', () => {
  const ws = [
    workout('mon', at(2026, 11, 9), [ex('bench', [set(60, 10), set(60, 8, { isCompleted: false })])], 45),
    workout('wed', at(2026, 11, 11), [ex('bench', [set(60, 10)]), ex('row', [set(50, 10), set(50, 10)])], 60),
    workout('wed2', at(2026, 11, 11, 20), [ex('curl', [set(10, 10, { isCompleted: false })])], 10),
    workout('lastweek', at(2026, 11, 6), [ex('bench', [set(60, 10)])]),
  ];
  const w = weekActivity(ws, NOW, 1); // Mon 9 … Sun 15, today Saturday 14
  assert.equal(w.workouts, 3);
  assert.equal(w.durationMs, (45 + 60 + 10) * 60_000);
  assert.equal(w.exercises, 2); // bench, row (curl had no completed set)
  assert.equal(w.completedSets, 4);
  assert.equal(w.trainingDays, 2);
  assert.equal(w.restDays, 6 - 2); // Mon..Sat passed = 6 days, 2 trained
  assert.deepEqual(w.days.map((d) => d.workouts), [1, 0, 2, 0, 0, 0, 0]);
  assert.ok(w.days[5].isToday && w.days[6].isFuture);
});

test('streak is in weeks; an untrained current week does not break it', () => {
  const ws = [at(2026, 11, 10), at(2026, 11, 3), at(2026, 10, 27), at(2026, 10, 13)].map((t, i) => workout(`w${i}`, t, []));
  assert.equal(weekStreak(ws, NOW, 1), 3); // weeks of 9, 2 and Oct 26; Oct 19 week missing
  assert.equal(weekStreak(ws, at(2026, 11, 16), 1), 3); // Monday of a new week, not trained yet
  assert.equal(weekStreak(ws, at(2026, 11, 24), 1), 0); // a whole week skipped
  assert.equal(weekStreak([], NOW, 1), 0);
});

test('muscle sets: primary ×1, secondary ×0.5, warm-ups and incomplete sets excluded', () => {
  const m = muscleSets([
    workout('a', NOW, [
      ex('bench', [set(60, 10), set(60, 10), set(40, 10, { setType: 'warmup' }), set(60, 5, { isCompleted: false })], {
        primaryMuscle: 'chest', secondaryMuscles: ['triceps', 'shoulders'],
      }),
      ex('pushdown', [set(20, 12)], { primaryMuscle: 'triceps' }),
    ]),
  ]);
  assert.equal(m.get('chest'), 2);
  assert.equal(m.get('triceps'), 2); // 1 + 2 × 0.5
  assert.equal(m.get('shoulders'), 1);
});

test('sessions per exercise merge the same exercise twice in one workout', () => {
  const g = sessionsByExercise([workout('a', NOW, [ex('bench', [set(60, 10)]), ex('bench', [set(70, 5)])])]);
  assert.equal(g.length, 1);
  assert.equal(g[0].sessions.length, 1);
  assert.equal(g[0].sessions[0].sets.length, 2);
});

test('volume trend: rolling 7 days, only when there is a real increase over real data', () => {
  const day = (d, kg) => workout(`d${d}`, at(2026, 11, d), [ex('bench', [set(kg, 10)])]);
  assert.equal(volumeTrend([day(13, 100)], NOW), null); // nothing to compare with
  assert.equal(volumeTrend([day(13, 100), day(5, 100)], NOW), null); // equal → no claim
  assert.equal(volumeTrend([day(13, 90), day(5, 100)], NOW), null); // dropped → not a highlight
  assert.equal(volumeTrend([day(13, 102), day(5, 100)], NOW), null); // +2% is noise
  assert.equal(volumeTrend([day(13, 500), day(5, 100)], NOW), null); // +400%: earlier week too light
  assert.deepEqual(volumeTrend([day(8, 120), day(7, 100)], NOW), { currentKg: 1200, previousKg: 1000, percent: 20 });
});

test('dashboard: totals, records count and recent records', () => {
  const ws = [
    workout('w1', at(2026, 10, 30), [ex('bench', [set(80, 8)])]),
    workout('w2', at(2026, 11, 12), [ex('bench', [set(85, 5), set(40, 10, { setType: 'warmup' })]), ex('pullup', [set(0, 10)], { primaryMuscle: 'back' })]),
    workout('w3', at(2026, 11, 13), [ex('pullup', [set(0, 12)], { primaryMuscle: 'back' })]),
  ];
  const d = buildDashboard(ws, NOW, 6);
  assert.equal(d.stats.workouts, 3);
  assert.equal(d.stats.volumeKg, 640 + 425);
  assert.equal(d.last.id, 'w3');
  assert.equal(d.daysSinceLast, 1);
  // bench w2: weight 85 > 80 (record); e1rm 99.2 < 101.3, set volume 425 < 640 → not records.
  // pullup w3: 12 reps at 0 kg > 10 → record. Baselines don't count.
  assert.equal(d.stats.records, 2);
  assert.deepEqual(d.recentRecords.map((r) => [r.exerciseId, r.event.type]), [['pullup', 'repsAtWeight'], ['bench', 'weight']]);
  assert.deepEqual(d.stats.topMuscle, { muscle: 'chest', sets: 2 }); // warm-up excluded; a tie keeps the first
});

test('records total: first workout counts nothing; one per type per workout', () => {
  const ws = [
    workout('w1', at(2026, 11, 1), [ex('bench', [set(60, 10), set(70, 8), set(80, 6)])]), // baseline only
    // weight 82.5 → 85 and e1rm 99 → 102 merge to one each; set volume 510 < 600 is no record
    workout('w2', at(2026, 11, 12), [ex('bench', [set(82.5, 6), set(85, 6)])]),
  ];
  const d = buildDashboard(ws, NOW, 6);
  assert.equal(d.stats.records, 2);
  assert.equal(d.recentRecords.length, 1);
  assert.equal(d.recentRecords[0].event.type, 'weight');
  assert.deepEqual([d.recentRecords[0].event.value, d.recentRecords[0].event.previous], [85, 80]);
});

test('dashboard week uses the given week start', () => {
  const ws = [workout('fri', at(2026, 11, 13), []), workout('sat', at(2026, 11, 14, 8), [])];
  assert.equal(buildDashboard(ws, NOW, 6).week.workouts, 1); // week began today (Saturday)
  assert.equal(buildDashboard(ws, NOW, 1).week.workouts, 2); // Monday-first: both in this week
});
