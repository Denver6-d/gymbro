/** UI polish phase 1: pure helpers behind the counters and macro bars, plus wiring checks. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { COUNTER_MS, easeOutCubic, tweenValue } from '@/ui/tween';
import { displayMacros, macroShares } from '@/domain/nutrition';

const src = (p) => readFileSync(new URL(`../src/${p}`, import.meta.url), 'utf8');

test('easing: starts at 0, ends at 1, monotonic, clamped', () => {
  assert.equal(easeOutCubic(0), 0);
  assert.equal(easeOutCubic(1), 1);
  assert.equal(easeOutCubic(-1), 0);
  assert.equal(easeOutCubic(2), 1);
  let prev = -1;
  for (let i = 0; i <= 20; i++) {
    const v = easeOutCubic(i / 20);
    assert.ok(v >= prev);
    prev = v;
  }
  assert.ok(easeOutCubic(0.5) > 0.5); // ease-out: most of the change happens early
});

test('counter tween: exact start and end values, never overshoots', () => {
  assert.equal(tweenValue(0, 2450, 0, COUNTER_MS), 0);
  assert.equal(tweenValue(0, 2450, COUNTER_MS, COUNTER_MS), 2450);
  assert.equal(tweenValue(0, 2450, COUNTER_MS * 3, COUNTER_MS), 2450);
  for (let ms = 0; ms <= COUNTER_MS; ms += 15) {
    const v = tweenValue(1800, 2450, ms, COUNTER_MS);
    assert.ok(v >= 1800 && v <= 2450, `${v} at ${ms} ms`);
  }
  // counting down works too, and a zero duration jumps straight to the target
  assert.ok(tweenValue(2450, 1800, COUNTER_MS / 2, COUNTER_MS) < 2450);
  assert.equal(tweenValue(5, 9, 10, 0), 9);
  assert.ok(COUNTER_MS < 500, 'project rule: animations under 0.5 s');
});

test('macro shares are energy shares (4/4/9 kcal per g) and add up to 1', () => {
  const s = macroShares({ protein: 150, carbs: 250, fat: 70 }); // 600 + 1000 + 630 = 2230 kcal
  assert.ok(Math.abs(s.protein - 600 / 2230) < 1e-9);
  assert.ok(Math.abs(s.carbs - 1000 / 2230) < 1e-9);
  assert.ok(Math.abs(s.fat - 630 / 2230) < 1e-9);
  assert.ok(Math.abs(s.protein + s.carbs + s.fat - 1) < 1e-9);
});

test('macro shares never break the bars: zero / negative / NaN inputs give 0, not NaN', () => {
  assert.deepEqual(macroShares({ protein: 0, carbs: 0, fat: 0 }), { protein: 0, carbs: 0, fat: 0 });
  assert.deepEqual(macroShares({ protein: -5, carbs: 0, fat: 0 }), { protein: 0, carbs: 0, fat: 0 });
  assert.deepEqual(macroShares({ protein: NaN, carbs: NaN, fat: NaN }), { protein: 0, carbs: 0, fat: 0 });
  // carbs can be 0 for extreme bodies (see nutritionTargets) — the bar is then empty, the rest still add up
  const s = macroShares({ protein: 200, carbs: 0, fat: 50 });
  assert.equal(s.carbs, 0);
  assert.ok(Math.abs(s.protein + s.fat - 1) < 1e-9);
});

test('the bars use the same rounded grams the card and nutrition screen show', () => {
  const shown = displayMacros({ calories: 2234, protein: { target: 151.4 }, fat: 62.1 });
  const s = macroShares(shown);
  assert.ok(s.protein > 0 && s.carbs > 0 && s.fat > 0);
});

test('haptics and press feedback are wired into the shared buttons', () => {
  for (const f of ['ui/Button.tsx', 'ui/Chip.tsx']) {
    const code = src(f);
    assert.match(code, /haptics\.(tap|select|warning)\(\)/, f);
    assert.match(code, /usePressScale\(/, f);
  }
  assert.match(src('app/(tabs)/_layout.tsx'), /haptics\.select\(\)/);
  assert.match(src('ui/workout/SetRow.tsx'), /haptics\.success\(\)/);
  // every Reanimated timing in the shared motion helpers respects "reduce motion"
  const motion = src('ui/motion.tsx');
  const timings = motion.match(/withTiming\([^)]*\)/g) ?? [];
  assert.ok(timings.length >= 2);
  for (const t of timings) assert.match(t, /ReduceMotion\.System/);
  assert.match(motion, /\.reduceMotion\(ReduceMotion\.System\)/);
});

test('Home shows the skeleton while loading (not the old spinner)', () => {
  const home = src('app/(tabs)/index.tsx');
  assert.match(home, /state\.status === 'loading'\) return <HomeSkeleton \/>/);
  assert.doesNotMatch(home, /LoadingState/);
});
