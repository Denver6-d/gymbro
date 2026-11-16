/** UI polish phase 3 (workout screen): progress ring math, burst geometry, wiring. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setsProgress, summarizeWorkout } from '@/domain/volume';
import { BURST_COUNT, BURST_MS, burstPoints, RING_MS, ringDashOffset, ringGeometry } from '@/ui/ringModel';

const src = (p) => readFileSync(new URL(`../src/${p}`, import.meta.url), 'utf8');
const set = (isCompleted, setType = 'working', weightKg = 60, reps = 10) => ({ isCompleted, setType, weightKg, reps });
const workout = (...exercises) => ({ startedAt: 0, endedAt: null, pausedAt: null, pausedTotalMs: 0, exercises: exercises.map((sets) => ({ sets })) });

test('sets progress: completed out of all sets, same count as the summary', () => {
  const w = workout([set(true), set(true, 'warmup'), set(false)], [set(false)], []);
  assert.deepEqual(setsProgress(w), { done: 2, total: 4, fraction: 0.5 });
  assert.equal(setsProgress(w).done, summarizeWorkout(w, 0).completedSets); // ring and tile agree
  assert.deepEqual(setsProgress(workout()), { done: 0, total: 0, fraction: 0 }); // empty: no NaN
  assert.equal(setsProgress(workout([set(true)], [set(true)])).fraction, 1);
});

test('ring geometry: drawn inside its box; dash offset maps 0…1 to empty…full', () => {
  const g = ringGeometry(64, 6);
  assert.equal(g.radius, 29);
  assert.equal(g.center, 32);
  assert.ok(Math.abs(g.circumference - 2 * Math.PI * 29) < 1e-9);
  assert.equal(ringDashOffset(g.circumference, 0), g.circumference); // nothing drawn
  assert.equal(ringDashOffset(g.circumference, 1), 0); // full ring
  assert.ok(Math.abs(ringDashOffset(g.circumference, 0.25) - g.circumference * 0.75) < 1e-9);
  // clamped, and NaN never reaches the SVG
  assert.equal(ringDashOffset(100, 1.7), 0);
  assert.equal(ringDashOffset(100, -0.3), 100);
  assert.equal(ringDashOffset(100, NaN), 100);
  assert.equal(ringGeometry(4, 10).radius, 0);
});

test('record burst: points evenly around a circle, first one straight up, symmetric (RTL-neutral)', () => {
  const pts = burstPoints(BURST_COUNT, 28);
  assert.equal(pts.length, BURST_COUNT);
  assert.ok(Math.abs(pts[0].x) < 1e-9 && Math.abs(pts[0].y + 28) < 1e-9);
  for (const p of pts) assert.ok(Math.abs(Math.hypot(p.x, p.y) - 28) < 1e-9);
  const sumX = pts.reduce((s, p) => s + p.x, 0);
  const sumY = pts.reduce((s, p) => s + p.y, 0);
  assert.ok(Math.abs(sumX) < 1e-9 && Math.abs(sumY) < 1e-9); // balanced: looks the same mirrored
  assert.deepEqual(burstPoints(0, 10), []);
});

test('all phase 3 motion is short and respects reduce motion', () => {
  assert.ok(RING_MS < 500 && BURST_MS < 500);
  for (const f of ['ui/ProgressRing.tsx', 'ui/workout/RecordBurst.tsx', 'ui/workout/SetRow.tsx']) {
    const code = src(f);
    const calls = code.match(/withTiming\([^;]*?\}\)/gs) ?? [];
    assert.ok(calls.length > 0, f);
    for (const c of calls) assert.match(c, /reduceMotion: ReduceMotion\.System/, `${f}: ${c}`);
  }
  const toast = src('ui/workout/RecordToast.tsx');
  assert.equal((toast.match(/\.reduceMotion\(ReduceMotion\.System\)/g) ?? []).length, 3); // enter, exit, badge
  assert.match(src('ui/workout/RecordBurst.tsx'), /if \(reduce\) return null;/);
});

test('wiring: ring + counted volume in live stats, ring in the rest timer, haptic on records, pop only on completing', () => {
  const w = src('app/(tabs)/workout.tsx');
  assert.match(w, /<ProgressRing fraction=\{p\.fraction\}/);
  assert.match(w, /<AnimatedNumber\s+value=\{s\.volumeKg\}/);
  const rest = src('ui/workout/RestTimerBar.tsx');
  assert.match(rest, /<ProgressRing fraction=\{progress\}[^>]*duration=\{0\}/); // stepped, no per-frame SVG redraws
  assert.match(rest, /remainingMs\(timer, running \? Math\.max\(now, Date\.now\(\)\) : now\)/); // no stale flash on resume
  assert.match(w, /<AnimatedNumber\s+value=\{s\.volumeKg\}\s+fromValueOnMount/);
  const toast = src('ui/workout/RecordToast.tsx');
  assert.match(toast, /haptics\.celebrate\(\)/); // distinct from the ✓ press's own success haptic
  assert.doesNotMatch(toast, /Vibration/);
  assert.match(toast, /AccessibilityInfo\.announceForAccessibility\(/);
  assert.match(src('ui/workout/SetRow.tsx'), /if \(done && !wasDone\.current\)/);
});
