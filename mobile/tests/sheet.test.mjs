/** UI polish phase 2: bottom sheet gesture rules and wiring. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  backdropFor,
  dragOffset,
  SHEET_BACKDROP_OPACITY,
  SHEET_CLOSE_DISTANCE_RATIO,
  SHEET_CLOSE_MS,
  SHEET_CLOSE_VELOCITY,
  SHEET_OPEN_MS,
  shouldCloseSheet,
} from '@/ui/sheetModel';

const src = (p) => readFileSync(new URL(`../src/${p}`, import.meta.url), 'utf8');
const H = 700;

test('drag follows the finger down only (never above the open position)', () => {
  assert.equal(dragOffset(120), 120);
  assert.equal(dragOffset(0), 0);
  assert.equal(dragOffset(-80), 0);
});

test('release: closes past a quarter of the height or on a fast downward flick', () => {
  assert.equal(shouldCloseSheet(H * SHEET_CLOSE_DISTANCE_RATIO + 1, 0, H), true);
  assert.equal(shouldCloseSheet(H * SHEET_CLOSE_DISTANCE_RATIO - 1, 0, H), false); // springs back
  assert.equal(shouldCloseSheet(40, SHEET_CLOSE_VELOCITY + 1, H), true); // short but fast flick
  assert.equal(shouldCloseSheet(40, SHEET_CLOSE_VELOCITY - 1, H), false);
  assert.equal(shouldCloseSheet(-200, 5000, H), false); // flung upward: stays open
  assert.equal(shouldCloseSheet(0, 5000, H), false);
});

test('backdrop dims fully when open and fades out as the sheet slides away', () => {
  assert.equal(backdropFor(0, H), SHEET_BACKDROP_OPACITY);
  assert.equal(backdropFor(H, H), 0);
  assert.ok(Math.abs(backdropFor(H / 2, H) - SHEET_BACKDROP_OPACITY / 2) < 1e-9);
  assert.equal(backdropFor(H * 2, H), 0); // clamped
  assert.equal(backdropFor(-50, H), SHEET_BACKDROP_OPACITY);
  assert.equal(backdropFor(10, 0), 0); // not laid out yet: no NaN
});

test('animations stay under 0.5 s and respect reduce motion', () => {
  assert.ok(SHEET_OPEN_MS < 500 && SHEET_CLOSE_MS < 500);
  const sheet = src('ui/BottomSheet.tsx');
  for (const call of sheet.match(/with(Spring|Timing)\([^;]*/g) ?? []) {
    assert.match(call, /OPEN_SPRING|ReduceMotion\.System/, call);
  }
  assert.match(sheet, /OPEN_SPRING = \{[^}]*reduceMotion: ReduceMotion\.System/);
});

test('sheet wiring: own gesture root + direction inside the Modal, Android back closes, app root has the gesture root', () => {
  const sheet = src('ui/BottomSheet.tsx');
  assert.match(sheet, /<GestureHandlerRootView style=\{\[styles\.fill, \{ direction \}\]\}>/);
  assert.match(sheet, /onRequestClose=\{onClose\}/);
  assert.match(src('app/_layout.tsx'), /<GestureHandlerRootView style=\{\{ flex: 1 \}\}>/);
});

test('starting a free workout opens the exercise sheet; the route picker still works for program days', () => {
  const workout = src('app/(tabs)/workout.tsx');
  assert.match(workout, /onStartedFree=\{\(\) => setPickerOpen\(true\)\}/);
  assert.match(workout, /<BottomSheet visible=\{visible\}/);
  assert.doesNotMatch(workout, /router\.push\('\/session\/add-exercises'\)/);
  const screen = src('app/session/add-exercises.tsx');
  assert.match(screen, /<ExercisePicker/);
  assert.match(screen, /dayMode \? addToDay : addExercises/);
});

test('review fixes: no stuck sheet, no lost reopen, fresh content, only on the focused Workout tab', () => {
  const sheet = src('ui/BottomSheet.tsx');
  assert.match(sheet, /\.enabled\(visible\)/); // gesture off once closing
  assert.match(sheet, /if \(!isOpen\.value\) \{\s*scheduleOnRN\(slideClosed\)/); // a drag ending after close re-runs the close slide
  assert.match(sheet, /if \(!visibleRef\.current\) setMounted\(false\)/); // reopen during the slide is not unmounted
  assert.match(sheet, /<View key=\{openCount\}/); // new picker state per opening
  assert.match(sheet, /Math\.max\(insets\.bottom, keyboard\)/); // keyboard not counted twice with the home indicator
  const workout = src('app/(tabs)/workout.tsx');
  assert.match(workout, /pickerOpen=\{pickerOpen && focused\}/);
  assert.match(workout, /if \(!focused \|\| \(state\.status === 'ready' && !hasWorkout\)\) setPickerOpen\(false\)/);
});
