/** UI polish phase 7 (settings): toggle thumb side in RTL/LTR, segmented controls wiring. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { thumbOffset, TOGGLE, TOGGLE_MS, toggleTravel } from '@/ui/toggleModel';
import { highlightBox } from '@/ui/slidingModel';

const src = (p) => readFileSync(new URL(`../src/${p}`, import.meta.url), 'utf8');

test('toggle: "on" puts the thumb at the END edge (right in LTR, left in RTL)', () => {
  const travel = toggleTravel();
  assert.equal(travel, TOGGLE.width - TOGGLE.thumb - 2 * TOGGLE.pad);
  assert.equal(thumbOffset(0, false, travel), 0); // LTR off: left
  assert.equal(thumbOffset(1, false, travel), travel); // LTR on: right
  assert.equal(thumbOffset(0, true, travel), travel); // RTL off: right
  assert.equal(thumbOffset(1, true, travel), 0); // RTL on: left
  assert.equal(thumbOffset(0.5, true, travel), travel / 2);
  assert.equal(thumbOffset(2, false, travel), travel); // clamped
  assert.equal(thumbOffset(-1, true, travel), travel);
  assert.ok(TOGGLE_MS < 500);
});

test('segmented thumb follows the measured segment (mirrored order in RTL)', () => {
  // Two equal segments in a 300 dp track with 4 dp padding; RTL lays "ar" out on the right.
  const rtl = { ar: { x: 150, width: 146 }, en: { x: 4, width: 146 } };
  assert.deepEqual(highlightBox(rtl, 'ar'), { x: 150, width: 146 });
  assert.deepEqual(highlightBox(rtl, 'en'), { x: 4, width: 146 });
});

test('settings use the segmented controls and the toggle; no On/Off button pair left', () => {
  const s = src('app/settings.tsx');
  assert.equal((s.match(/<SegmentedControl/g) ?? []).length, 3); // theme, language, weight unit
  assert.match(s, /<Toggle label=\{t\('settings\.autoStartRest'\)\} value=\{settings\.autoStartRest\}/);
  assert.doesNotMatch(s, /t\('common\.on'\)/);
  const seg = src('ui/SegmentedControl.tsx');
  assert.match(seg, /accessibilityRole="radio"/);
  assert.match(seg, /styles\.ltr/);
  const tog = src('ui/Toggle.tsx');
  assert.match(tog, /accessibilityRole="switch"/);
  assert.match(tog, /accessibilityState=\{\{ checked: value \}\}/);
  assert.match(tog, /reduceMotion: ReduceMotion\.System/);
  assert.match(tog, /haptics\.select\(\)/);
});
