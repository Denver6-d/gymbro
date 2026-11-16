// Unit tests for the calculation rules (SPEC §14) and edge cases (SPEC §17).
// Run:  npm.cmd test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { summarizeWorkout, setsVolumeKg } from '@/domain/volume';
import { kgToUnit, unitToKg, formatVolume } from '@/domain/units';
import {
  parseNumber,
  validateReps,
  validateWeightKg,
  completionError,
  prefillSet,
  setLabels,
  typedWeightToKg,
  formatWeightValue,
} from '@/domain/sets';
import { elapsedMs } from '@/domain/workoutTime';
import { exerciseStats } from '@/domain/exerciseStats';
import { filterHistory, EMPTY_HISTORY_FILTER } from '@/domain/historyFilter';
import { normalize } from '@/domain/exerciseSearch';
import { startTimer, pauseTimer, resumeTimer, adjustTimer } from '@/domain/restTimer';

let n = 0;
const set = (weightKg, reps, extra = {}) => ({
  id: `s${++n}`, workoutExerciseId: 'we', position: n, setType: 'working', weightKg, reps,
  isCompleted: true, completedAt: 1, note: null, createdAt: 0, updatedAt: 0, ...extra,
});
const exercise = (sets, extra = {}) => ({
  id: `we${++n}`, workoutId: 'w', exerciseId: 'seed:bench', position: 0, nameEn: 'Barbell Bench Press',
  nameAr: 'ضغط البنش بالبار', primaryMuscle: 'chest', secondaryMuscles: [], equipment: 'barbell',
  restSeconds: 90, notes: null, sets, createdAt: 0, updatedAt: 0, ...extra,
});
const workout = (exercises, extra = {}) => ({
  id: `w${++n}`, name: 'W', status: 'completed', startedAt: 0, endedAt: 3_600_000, pausedAt: null,
  pausedTotalMs: 0, notes: null, programId: null, programName: null, programDayId: null, programDayName: null, restTimer: null, exercises, createdAt: 0, updatedAt: 0, ...extra,
});

test('volume: spec example 60×12 + 70×10 + 75×8 = 2020 kg', () => {
  assert.equal(setsVolumeKg([set(60, 12), set(70, 10), set(75, 8)]), 2020);
});

test('volume: warm-ups and incomplete sets are excluded; warm-ups still count as completed sets', () => {
  const w = workout([
    exercise([set(40, 10, { setType: 'warmup' }), set(60, 12), set(70, 10), set(75, 8), set(80, 5, { isCompleted: false })]),
    exercise([set(0, 10, { isCompleted: false })]),
  ]);
  const s = summarizeWorkout(w, 0);
  assert.equal(s.volumeKg, 2020);
  assert.equal(s.completedSets, 4);
  assert.equal(s.completedWarmupSets, 1);
  assert.equal(s.exercisesDone, 1); // the exercise without completed sets does not count
});

test('volume: bodyweight sets at 0 kg add no volume but are valid', () => {
  assert.equal(setsVolumeKg([set(0, 12)]), 0);
  assert.equal(completionError({ weightKg: 0, reps: 12 }), null);
});

test('duration excludes paused time, including an open pause', () => {
  assert.equal(elapsedMs({ startedAt: 0, endedAt: 3_600_000, pausedAt: null, pausedTotalMs: 600_000 }, 0), 3_000_000);
  // paused at 30 min, "now" is 50 min: the clock stays at 30 min
  assert.equal(elapsedMs({ startedAt: 0, endedAt: null, pausedAt: 1_800_000, pausedTotalMs: 0 }, 3_000_000), 1_800_000);
});

test('units: kg is the storage unit; lb is display only', () => {
  assert.ok(Math.abs(kgToUnit(100, 'lb') - 220.462) < 0.001);
  assert.ok(Math.abs(unitToKg(kgToUnit(72.5, 'lb'), 'lb') - 72.5) < 1e-9);
  assert.equal(formatVolume(2020, 'kg', 'en'), '2,020 kg');
  assert.equal(formatVolume(2020, 'lb', 'en'), '4,453 lb');
});

test('§17 unit change: re-confirming a shown lb value never drifts the stored kg', () => {
  for (const kg of [60, 62.5, 72.5, 100, 137.5, 0]) {
    const shown = formatWeightValue(kg, 'lb');
    assert.equal(typedWeightToKg(shown, kg, 'lb'), kg, `kg=${kg} shown=${shown}`);
  }
  // A genuinely new value is converted and rounded
  assert.equal(typedWeightToKg('135', 60, 'lb'), 61.2350);
  assert.equal(typedWeightToKg('', 60, 'lb'), null);
  assert.ok(Number.isNaN(typedWeightToKg('abc', 60, 'lb')));
});

test('parsing accepts Arabic-Indic digits and Arabic/European decimal separators', () => {
  assert.equal(parseNumber('٧٢٫٥'), 72.5);
  assert.equal(parseNumber('72,5'), 72.5);
  assert.equal(parseNumber('  '), null);
  assert.ok(Number.isNaN(parseNumber('1.2.3')));
  assert.ok(Number.isNaN(parseNumber('-5')));
});

test('§17 validation: weights and unrealistic reps', () => {
  assert.equal(validateWeightKg(0), null);
  assert.equal(validateWeightKg(-1), 'negative');
  assert.equal(validateWeightKg(1001), 'tooHeavy');
  assert.equal(validateReps(0), 'tooFew');
  assert.equal(validateReps(8.5), 'notInteger');
  assert.equal(validateReps(101), 'tooMany');
  assert.equal(validateReps(100), null);
  assert.equal(completionError({ weightKg: null, reps: 5 }), 'weightMissing');
  assert.equal(completionError({ weightKg: 20, reps: null }), 'repsMissing');
});

test('prefill: last session at same index, else previous set, else 0 for bodyweight', () => {
  const last = [{ setType: 'warmup', weightKg: 40, reps: 10 }, { setType: 'working', weightKg: 60, reps: 12 }];
  assert.deepEqual(prefillSet(0, [], last, false), last[0]);
  assert.deepEqual(prefillSet(2, [set(70, 10)], last, false), { setType: 'working', weightKg: 70, reps: 10 });
  assert.deepEqual(prefillSet(0, [], undefined, true), { setType: 'working', weightKg: 0, reps: null });
});

test('set labels skip warm-ups in numbering', () => {
  assert.deepEqual(
    setLabels([{ setType: 'warmup' }, { setType: 'working' }, { setType: 'drop' }, { setType: 'failure' }]),
    ['W', '1', '2D', '3F'],
  );
});

test('exercise stats: best weight / best reps ignore warm-ups; heaviest is not the only "best"', () => {
  const sessions = [
    { workoutId: 'b', workoutName: 'B', startedAt: 200, sets: [set(80, 8), set(100, 1, { setType: 'warmup' })] },
    { workoutId: 'a', workoutName: 'A', startedAt: 100, sets: [set(60, 12), set(80, 6)] },
  ];
  const s = exerciseStats(sessions);
  assert.equal(s.sessions, 2);
  assert.equal(s.lastPerformedAt, 200);
  assert.deepEqual([s.bestWeight.weightKg, s.bestWeight.reps, s.bestWeight.workoutId], [80, 8, 'b']);
  assert.deepEqual([s.bestReps.reps, s.bestReps.weightKg], [12, 60]);
});

test('exercise stats: no history and bodyweight-only history', () => {
  assert.deepEqual(exerciseStats([]), { sessions: 0, lastPerformedAt: null, bestWeight: null, bestReps: null });
  const s = exerciseStats([{ workoutId: 'a', workoutName: 'A', startedAt: 1, sets: [set(0, 15)] }]);
  assert.equal(s.bestWeight, null);
  assert.equal(s.bestReps.reps, 15);
});

test('history filters: date, duration, muscle, exercise name in either language', () => {
  const DAY = 86_400_000;
  const now = 100 * DAY;
  const item = (w) => ({ workout: w, summary: summarizeWorkout(w, 0) });
  const chest = item(workout([exercise([set(60, 10)])], { startedAt: now - 2 * DAY, endedAt: now - 2 * DAY + 45 * 60_000 }));
  const legs = item(workout(
    [exercise([set(100, 5)], { nameEn: 'Back Squat', nameAr: 'سكوات خلفي', primaryMuscle: 'quads' })],
    { startedAt: now - 40 * DAY, endedAt: now - 40 * DAY + 100 * 60_000 },
  ));
  const all = [chest, legs];
  const f = (patch) => filterHistory(all, { ...EMPTY_HISTORY_FILTER, ...patch }, now);
  assert.deepEqual(f({}), all);
  assert.deepEqual(f({ date: '7d' }), [chest]);
  assert.deepEqual(f({ duration: 'gt90' }), [legs]);
  assert.deepEqual(f({ duration: '30to60' }), [chest]);
  assert.deepEqual(f({ muscle: 'quads' }), [legs]);
  assert.deepEqual(f({ exerciseQuery: 'bench' }), [chest]);
  assert.deepEqual(f({ exerciseQuery: 'سكوات' }), [legs]);
  assert.deepEqual(f({ muscle: 'chest', date: '7d', exerciseQuery: 'squat' }), []);
});

test('history filters: by program (snapshot names) and free workouts', async () => {
  const { historyPrograms, FREE_WORKOUTS } = await import('@/domain/historyFilter');
  const mk = (programId, programName) => {
    const w = workout([exercise([set(60, 10)])], { programId, programName, programDayName: programName ? 'Push' : null });
    return { workout: w, summary: summarizeWorkout(w, 0) };
  };
  const newest = mk('p1', 'PPL v2'); // renamed later: newest snapshot name wins
  const older = mk('p1', 'PPL');
  const deleted = mk('p2', 'Old program'); // program since deleted: still listed by snapshot
  const free = mk(null, null);
  const all = [newest, older, deleted, free];
  assert.deepEqual(historyPrograms(all), [{ id: 'p1', name: 'PPL v2' }, { id: 'p2', name: 'Old program' }]);
  const f = (program) => filterHistory(all, { ...EMPTY_HISTORY_FILTER, program }, 0);
  assert.deepEqual(f('p1'), [newest, older]);
  assert.deepEqual(f('p2'), [deleted]);
  assert.deepEqual(f(FREE_WORKOUTS), [free]);
  assert.deepEqual(f(null), all);
});

test('history "last 7 days" = today and the 6 calendar days before (same rule as the dashboard)', () => {
  const now = new Date(2026, 10, 16, 8, 0).getTime(); // Monday 08:00
  const at = (d, h) => {
    const w = workout([exercise([set(60, 10)])], { startedAt: new Date(2026, 10, d, h).getTime(), endedAt: new Date(2026, 10, d, h + 1).getTime() });
    return { workout: w, summary: summarizeWorkout(w, w.endedAt) };
  };
  const lastMonday = at(9, 9); // 7 calendar days ago (8th day counting today) → outside
  const tuesday = at(10, 6); // 6 days ago → inside
  const r = filterHistory([lastMonday, tuesday], { ...EMPTY_HISTORY_FILTER, date: '7d' }, now);
  assert.deepEqual(r, [tuesday]);
});

test('history filters: an exercise with no completed sets does not match', () => {
  const w = workout([exercise([set(60, 10, { isCompleted: false })]), exercise([set(20, 10)], { primaryMuscle: 'biceps', nameEn: 'Curl', nameAr: 'كيرل' })]);
  const items = [{ workout: w, summary: summarizeWorkout(w, 0) }];
  assert.equal(filterHistory(items, { ...EMPTY_HISTORY_FILTER, muscle: 'chest' }, 0).length, 0);
  assert.equal(filterHistory(items, { ...EMPTY_HISTORY_FILTER, muscle: 'biceps' }, 0).length, 1);
});

test('search normalization unifies Arabic letter variants and apostrophes', () => {
  assert.equal(normalize('إحماء'), normalize('احماء'));
  assert.equal(normalize("Farmer's Walk"), 'farmers walk');
  assert.equal(normalize('ضغطة'), normalize('ضغطه'));
});

test('rest timer survives pause/resume and adjusts within limits', () => {
  const t0 = startTimer('we', 90, 1000);
  assert.equal(t0.endsAt, 91_000);
  const p = pauseTimer(t0, 31_000); // 60 s left
  assert.equal(p.remainingMs, 60_000);
  const r = resumeTimer(p, 500_000);
  assert.equal(r.endsAt, 560_000);
  const a = adjustTimer(r, -1000, 500_000); // can't go below 15 s total
  assert.ok(a.durationMs >= 15_000);
});
