import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeRecords, estimate1RM, recordsInWorkout } from '@/domain/records';

let n = 0;
const set = (weightKg, reps, extra = {}) => ({
  id: `s${++n}`, setType: 'working', weightKg, reps, isCompleted: true, ...extra,
});
const session = (workoutId, startedAt, sets) => ({ workoutId, workoutName: workoutId, startedAt, sets });

test('Epley e1RM: spec example, 1 rep = weight, unreliable above 12 reps', () => {
  assert.equal(Math.round(estimate1RM(80, 8) * 10) / 10, 101.3);
  assert.equal(estimate1RM(100, 1), 100);
  assert.equal(estimate1RM(60, 13), null);
  assert.equal(estimate1RM(0, 10), null);
});

test('records per type; heaviest weight is not automatically the best e1RM', () => {
  // newest first, as the repository returns them
  const r = computeRecords([
    session('w2', 200, [set(100, 1), set(80, 10)]),
    session('w1', 100, [set(40, 10, { setType: 'warmup' }), set(80, 8), set(85, 5)]),
  ]);
  assert.equal(r.current.weight.value, 100);
  assert.equal(r.current.weight.workoutId, 'w2');
  assert.equal(r.current.weight.previous, 85);
  // 80×10 → 106.7 beats 100×1 → 100 and 80×8 → 101.3
  assert.equal(Math.round(r.current.e1rm.value * 10) / 10, 106.7);
  assert.deepEqual([r.current.e1rm.weightKg, r.current.e1rm.reps], [80, 10]);
  assert.equal(r.current.setVolume.value, 800);
  // w1: 640 + 425 = 1065 beats w2: 100 + 800 = 900 → the record stays from w1
  assert.equal(r.current.sessionVolume.value, 1065);
  assert.equal(r.current.sessionVolume.workoutId, 'w1');
});

test('session volume record uses working sets only', () => {
  const r = computeRecords([
    session('w1', 100, [set(80, 8), set(85, 5)]), // 1065
    session('w2', 200, [set(100, 1), set(80, 10), set(200, 10, { setType: 'warmup' })]), // 900 (warm-up excluded)
  ]);
  assert.equal(r.current.sessionVolume.value, 1065);
  assert.equal(r.current.sessionVolume.workoutId, 'w1');
});

test('ties are not records; first values are baselines, not celebrations', () => {
  const r = computeRecords([
    session('a', 1, [set(60, 10)]),
    session('b', 2, [set(60, 10)]), // tie
    session('c', 3, [set(62.5, 10)]),
  ]);
  assert.deepEqual(recordsInWorkout(r.history, 'a'), []); // baseline only
  assert.deepEqual(recordsInWorkout(r.history, 'b'), []); // tie
  const c = recordsInWorkout(r.history, 'c').map((e) => e.type).sort();
  assert.deepEqual(c, ['e1rm', 'sessionVolume', 'setVolume', 'weight']);
  assert.equal(r.current.weight.previous, 60);
});

test('most reps at a given weight', () => {
  const r = computeRecords([
    session('a', 1, [set(60, 8), set(70, 5)]),
    session('b', 2, [set(60, 10), set(70, 4)]),
  ]);
  assert.deepEqual(
    r.repsAtWeight.map((e) => [e.weightKg, e.value, e.previous, e.workoutId]),
    [[70, 5, null, 'a'], [60, 10, 8, 'b']],
  );
});

test('live workout: past history + current sets → only real improvements, best per type', async () => {
  const { bestPerType } = await import('@/domain/records');
  const past = [session('old', 1, [set(80, 8), set(80, 6)])];
  const live = (sets) => bestPerType(recordsInWorkout(computeRecords([...past, session('now', 2, sets)]).history, 'now'));
  // nothing completed yet → nothing
  assert.deepEqual(live([set(90, 5, { isCompleted: false })]), []);
  // a tie with the old best → nothing
  assert.deepEqual(live([set(80, 8)]), []);
  // two heavier sets in a row → one "weight" event, the final (highest) one
  const ev = live([set(82.5, 3), set(85, 2)]);
  const w = ev.find((e) => e.type === 'weight');
  assert.equal(w.value, 85);
  assert.equal(w.previous, 80); // compared with the record before this workout, not 82.5
  assert.ok(!ev.some((e) => e.type === 'sessionVolume')); // 247.5 + 170 < 1120
  // exercise never done before → only baselines → nothing to celebrate
  const fresh = bestPerType(recordsInWorkout(computeRecords([session('now', 2, [set(50, 10)])]).history, 'now'));
  assert.deepEqual(fresh, []);
});

test('bodyweight: more reps at 0 kg is announced; loaded "reps at weight" is not', async () => {
  const { bestPerType } = await import('@/domain/records');
  const live = (past, sets) =>
    bestPerType(recordsInWorkout(computeRecords([...past, session('now', 9, sets)]).history, 'now'));
  const bw = live([session('a', 1, [set(0, 12)])], [set(0, 15)]);
  assert.deepEqual(bw.map((e) => [e.type, e.value, e.previous]), [['repsAtWeight', 15, 12]]);
  assert.deepEqual(live([session('a', 1, [set(0, 12)])], [set(0, 12)]), []); // tie
  const loaded = live([session('a', 1, [set(60, 8), set(80, 5)])], [set(60, 9)]);
  assert.ok(!loaded.some((e) => e.type === 'repsAtWeight'));
});

test('the whole first workout is a baseline: improving within it is not a record', () => {
  const r = computeRecords([session('first', 1, [set(60, 10), set(70, 8), set(80, 6), set(0, 5), set(0, 8)])]);
  assert.deepEqual(recordsInWorkout(r.history, 'first'), []);
  assert.equal(r.current.weight.value, 80);
  assert.equal(r.current.weight.previous, null);
  assert.equal(r.history.filter((e) => e.type === 'weight').length, 1); // one baseline, not three events
  assert.equal(r.repsAtWeight.find((e) => e.weightKg === 0).value, 8);
  // the next workout compares against the first workout's best
  const r2 = computeRecords([session('first', 1, [set(60, 10), set(80, 6)]), session('second', 2, [set(82.5, 3)])]);
  const w = recordsInWorkout(r2.history, 'second').find((e) => e.type === 'weight');
  assert.deepEqual([w.value, w.previous], [82.5, 80]);
});

test('one event per type per workout: several improvements in a workout keep the original previous', () => {
  const r = computeRecords([session('a', 1, [set(80, 5)]), session('b', 2, [set(85, 5), set(90, 5)])]);
  const weight = r.history.filter((e) => e.type === 'weight');
  assert.deepEqual(weight.map((e) => [e.workoutId, e.value, e.previous]), [['a', 80, null], ['b', 90, 80]]);
  assert.equal(r.current.weight.previous, 80); // the records card shows the same as the summary
  // reps at a weight too
  const reps = computeRecords([session('a', 1, [set(0, 10)]), session('b', 2, [set(0, 12), set(0, 15)])]);
  assert.deepEqual(
    reps.history.filter((e) => e.type === 'repsAtWeight').map((e) => [e.workoutId, e.value, e.previous]),
    [['a', 10, null], ['b', 15, 10]],
  );
});

test('the same weight entered in lb then kg is a tie, not a record', () => {
  const r = computeRecords([session('lb', 1, [set(45.359237, 5)]), session('kg', 2, [set(45.36, 5)])]);
  assert.deepEqual(recordsInWorkout(r.history, 'kg'), []);
  // a real 0.5 kg improvement still counts
  const r2 = computeRecords([session('a', 1, [set(45.36, 5)]), session('b', 2, [set(45.86, 5)])]);
  assert.ok(recordsInWorkout(r2.history, 'b').some((e) => e.type === 'weight'));
});

test('incomplete sets and warm-ups never set records; no data → nothing', () => {
  const r = computeRecords([session('a', 1, [set(200, 5, { isCompleted: false }), set(150, 5, { setType: 'warmup' })])]);
  assert.equal(r.current.weight, null);
  assert.equal(r.history.length, 0);
  assert.equal(computeRecords([]).current.e1rm, null);
});
