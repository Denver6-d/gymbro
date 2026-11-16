/** UI polish phase 6 (history + progress): heatmap grid and intensity levels, chart draw-in, wiring. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { HEAT_LEVELS, intensityLevel, monthHeatmap, monthStartOf, polylineLength } from '@/domain/heatmap';

const src = (p) => readFileSync(new URL(`../src/${p}`, import.meta.url), 'utf8');
const at = (m, d, h = 18) => new Date(2026, m, d, h).getTime(); // 2026, local time
const NOW = at(10, 15, 9); // 15 Nov 2026
const days = (map) => map.weeks.flat().filter((c) => !c.blank);

test('intensity levels: 0 without workouts, 1–4 by share of the busiest day, bodyweight days still show', () => {
  assert.equal(intensityLevel(0, 0, 10000), 0);
  assert.equal(intensityLevel(1, 0, 10000), 1); // workout without weight
  assert.equal(intensityLevel(1, 1, 10000), 1);
  assert.equal(intensityLevel(1, 2500, 10000), 1);
  assert.equal(intensityLevel(1, 2501, 10000), 2);
  assert.equal(intensityLevel(1, 5000, 10000), 2);
  assert.equal(intensityLevel(1, 7500, 10000), 3);
  assert.equal(intensityLevel(1, 7501, 10000), 4);
  assert.equal(intensityLevel(2, 10000, 10000), HEAT_LEVELS); // the busiest day is always the darkest
  assert.equal(intensityLevel(1, NaN, 10000), 1); // never NaN levels
  assert.equal(intensityLevel(1, 500, 0), 1);
});

test('month grid: every day once, whole weeks, blanks before the 1st per week start', () => {
  // November 2026 starts on a Sunday.
  const sat = monthHeatmap([], NOW, 6, NOW); // Arabic: Saturday-first
  assert.equal(days(sat).length, 30);
  assert.ok(sat.weeks.every((w) => w.length === 7));
  assert.equal(sat.weeks[0].findIndex((c) => !c.blank), 1); // Sat blank, Sun = 1st
  const mon = monthHeatmap([], NOW, 1, NOW); // English: Monday-first
  assert.equal(mon.weeks[0].findIndex((c) => !c.blank), 6); // Mon…Sat blank
  assert.deepEqual(days(mon).map((c) => c.dayOfMonth), Array.from({ length: 30 }, (_, i) => i + 1));
  // February 2026 (28 days, starts on Sunday): Sunday-first gives exactly 4 rows
  assert.equal(monthHeatmap([], at(1, 10), 0, NOW).weeks.length, 4);
});

test('volumes add up per local day; levels relative to the month; other months ignored', () => {
  const ws = [
    { startedAt: at(10, 3, 7), volumeKg: 4000 },
    { startedAt: at(10, 3, 19), volumeKg: 6000 }, // same day → 10000 (busiest)
    { startedAt: at(10, 10), volumeKg: 2000 },
    { startedAt: at(10, 12), volumeKg: 0 }, // bodyweight only
    { startedAt: at(9, 31, 23), volumeKg: 99999 }, // October: ignored
    { startedAt: at(11, 1, 0), volumeKg: 99999 }, // December: ignored
  ];
  const map = monthHeatmap(ws, NOW, 1, NOW);
  const byDay = Object.fromEntries(days(map).map((c) => [c.dayOfMonth, c]));
  assert.equal(map.maxVolumeKg, 10000);
  assert.equal(map.trainingDays, 3);
  assert.deepEqual([byDay[3].workouts, byDay[3].volumeKg, byDay[3].level], [2, 10000, 4]);
  assert.equal(byDay[10].level, 1); // 20 %
  assert.equal(byDay[12].level, 1); // bodyweight
  assert.equal(byDay[11].level, 0);
  assert.equal(byDay[15].isToday, true);
  assert.equal(byDay[16].isFuture, true);
  assert.equal(byDay[14].isFuture, false);
});

test('month navigation anchors (local 1st of month, across year boundaries)', () => {
  assert.equal(monthStartOf(at(10, 15)), new Date(2026, 10, 1).getTime());
  assert.equal(monthStartOf(at(0, 20), -1), new Date(2025, 11, 1).getTime());
  assert.equal(monthStartOf(at(11, 31), 1), new Date(2027, 0, 1).getTime());
});

test('chart draw-in length: sum of segment lengths', () => {
  assert.equal(polylineLength([]), 0);
  assert.equal(polylineLength([{ x: 0, y: 0 }]), 0);
  assert.equal(polylineLength([{ x: 0, y: 0 }, { x: 3, y: 4 }, { x: 3, y: 10 }]), 11);
});

test('wiring: stagger within 0.5 s, reduce motion, expandable cards, draw-in', () => {
  const heat = src('ui/CalendarHeatmap.tsx');
  const stagger = Number(heat.match(/CELL_STAGGER_MS = (\d+)/)[1]);
  const fade = Number(heat.match(/CELL_FADE_MS = (\d+)/)[1]);
  assert.ok(41 * stagger + fade < 500, 'last of 6 rows × 7 cells done within 0.5 s');
  assert.match(heat, /\.reduceMotion\(ReduceMotion\.System\)/);
  const card = src('ui/HistoryCard.tsx');
  assert.match(card, /accessibilityState=\{\{ expanded \}\}/);
  for (const b of card.match(/(FadeIn|FadeOut|LinearTransition)\.duration\(\d+\)[^;]*/g) ?? []) assert.match(b, /reduceMotion\(ReduceMotion\.System\)/);
  const hist = src('app/(tabs)/history.tsx');
  assert.match(hist, /<CalendarHeatmap workouts=\{heat\} \/>/);
  assert.match(hist, /expandable \/>/);
  const chart = src('ui/LineChart.tsx');
  assert.match(chart, /DRAW_MS = (\d+)/);
  assert.ok(Number(chart.match(/DRAW_MS = (\d+)/)[1]) < 500);
  assert.match(chart, /reduceMotion: ReduceMotion\.System/);
});

test('review fix: selecting a point does not redraw the line (memo keyed by values, not array identity)', () => {
  const chart = src('ui/LineChart.tsx');
  assert.match(chart, /\[signature, width, min, max\]/);
});
