/** UI polish phase 5 (programs): drag reorder math, swipe direction, delayed delete with Undo. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  DELETE_SWIPE_RATIO,
  deleteSwipeAmount,
  dragTargetIndex,
  LONG_PRESS_MS,
  moveItem,
  SETTLE_MS,
  shiftFor,
  shouldDeleteOnRelease,
  slotOffset,
} from '@/ui/dragModel';
import { createUndoQueue, UNDO_MS } from '@/domain/undoQueue';

const src = (p) => readFileSync(new URL(`../src/${p}`, import.meta.url), 'utf8');
const GAP = 10;

test('moveItem: moves one item, keeps the rest in order, ignores bad indexes', () => {
  assert.deepEqual(moveItem(['a', 'b', 'c', 'd'], 0, 2), ['b', 'c', 'a', 'd']);
  assert.deepEqual(moveItem(['a', 'b', 'c', 'd'], 3, 0), ['d', 'a', 'b', 'c']);
  assert.deepEqual(moveItem(['a', 'b'], 1, 1), ['a', 'b']);
  assert.deepEqual(moveItem(['a', 'b'], 5, 0), ['a', 'b']);
  const src_ = ['a', 'b'];
  moveItem(src_, 0, 1);
  assert.deepEqual(src_, ['a', 'b']); // never mutates
});

test('drag target: takes a neighbour place once past its middle (equal and mixed heights)', () => {
  const h = [80, 80, 80, 80];
  assert.equal(dragTargetIndex(h, 0, 0, GAP), 0);
  assert.equal(dragTargetIndex(h, 0, 44, GAP), 0); // not yet past half of 90
  assert.equal(dragTargetIndex(h, 0, 46, GAP), 1);
  assert.equal(dragTargetIndex(h, 0, 90 + 46, GAP), 2);
  assert.equal(dragTargetIndex(h, 0, 9999, GAP), 3); // clamped to the end
  assert.equal(dragTargetIndex(h, 3, -46, GAP), 2);
  assert.equal(dragTargetIndex(h, 3, -9999, GAP), 0); // clamped to the start
  const mixed = [72, 140, 72];
  assert.equal(dragTargetIndex(mixed, 0, 70, GAP), 0); // the tall neighbour needs > 75
  assert.equal(dragTargetIndex(mixed, 0, 76, GAP), 1);
});

test('the dragged row lands exactly in its slot; the others shift by its height', () => {
  const h = [72, 140, 72];
  assert.equal(slotOffset(h, 0, 2, GAP), 140 + GAP + 72 + GAP);
  assert.equal(slotOffset(h, 2, 0, GAP), -(72 + GAP + 140 + GAP));
  assert.equal(slotOffset(h, 1, 1, GAP), 0);
  // dragging row 0 (72 tall) down to 2: rows 1 and 2 move up by 82; nothing else moves
  assert.deepEqual([0, 1, 2].map((i) => shiftFor(i, 0, 2, 72, GAP)), [0, -82, -82]);
  // dragging row 2 up to 0: rows 0 and 1 move down
  assert.deepEqual([0, 1, 2].map((i) => shiftFor(i, 2, 0, 72, GAP)), [82, 82, 0]);
  assert.deepEqual([0, 1, 2].map((i) => shiftFor(i, -1, -1, 72, GAP)), [0, 0, 0]); // no drag
});

test('swipe to delete goes toward the START: left in LTR, right in RTL', () => {
  assert.equal(deleteSwipeAmount(-120, false), 120); // LTR: swipe left
  assert.equal(deleteSwipeAmount(120, false), -120); // LTR: swipe right = wrong way
  assert.equal(deleteSwipeAmount(120, true), 120); // RTL: swipe right
  assert.equal(deleteSwipeAmount(-120, true), -120); // RTL: swipe left = wrong way
  const w = 360;
  assert.equal(shouldDeleteOnRelease(w * DELETE_SWIPE_RATIO + 1, 0, w), true);
  assert.equal(shouldDeleteOnRelease(w * DELETE_SWIPE_RATIO - 1, 0, w), false); // springs back
  assert.equal(shouldDeleteOnRelease(40, 1500, w), true); // fast fling
  assert.equal(shouldDeleteOnRelease(-200, 3000, w), false); // wrong direction never deletes
  assert.ok(SETTLE_MS < 500 && LONG_PRESS_MS < 500);
});

/** Manual clock for the undo queue. */
function fakeTimers() {
  let now = 0;
  let seq = 0;
  const jobs = new Map();
  return {
    schedule: (fn, ms) => (jobs.set(++seq, { fn, at: now + ms }), seq),
    cancel: (h) => jobs.delete(h),
    advance(ms) {
      now += ms;
      for (const [h, j] of [...jobs].sort((a, b) => a[1].at - b[1].at)) {
        if (j.at <= now) {
          jobs.delete(h);
          j.fn();
        }
      }
    },
  };
}

function setup() {
  const clock = fakeTimers();
  const committed = [];
  const changes = [];
  const q = createUndoQueue({
    delayMs: UNDO_MS,
    commit: (id) => committed.push(id),
    onChange: (p) => changes.push(p),
    schedule: clock.schedule,
    cancel: clock.cancel,
  });
  return { q, clock, committed, changes };
}

test('delete is only applied after the snackbar times out', () => {
  const { q, clock, committed, changes } = setup();
  q.remove('day1');
  assert.deepEqual(q.pending(), ['day1']); // hidden at once
  assert.deepEqual(changes.at(-1), ['day1']);
  clock.advance(UNDO_MS - 1);
  assert.deepEqual(committed, []); // not yet
  clock.advance(1);
  assert.deepEqual(committed, ['day1']); // now really deleted, exactly once
  assert.deepEqual(q.pending(), []);
  clock.advance(UNDO_MS * 3);
  assert.deepEqual(committed, ['day1']);
});

test('Undo cancels the delete completely', () => {
  const { q, clock, committed } = setup();
  q.remove('day1');
  clock.advance(2000);
  assert.equal(q.undo('day1'), true);
  assert.deepEqual(q.pending(), []); // shown again
  clock.advance(UNDO_MS * 2);
  assert.deepEqual(committed, []); // never deleted
  assert.equal(q.undo('day1'), false); // nothing left to undo
});

test('flush applies pending deletes now (leaving the screen), each once; undo after flush is too late', () => {
  const { q, clock, committed } = setup();
  q.remove('a');
  q.remove('b');
  q.remove('a'); // double swipe: still one delete
  q.flush();
  assert.deepEqual(committed.sort(), ['a', 'b']);
  assert.equal(q.undo('a'), false);
  clock.advance(UNDO_MS * 2);
  assert.deepEqual(committed.sort(), ['a', 'b']); // timers were cancelled: no second delete
});

test('several deletes keep their own timers; undoing one does not touch the others', () => {
  const { q, clock, committed } = setup();
  q.remove('a');
  clock.advance(1000);
  q.remove('b');
  q.undo('b');
  clock.advance(UNDO_MS);
  assert.deepEqual(committed, ['a']);
});

test('wiring: long-press drag + swipe race, gesture-aware scroll, flush on leaving and before edits', () => {
  const list = src('ui/program/ReorderableDays.tsx');
  assert.match(list, /Gesture\.Race\(lift, swipe\)/);
  assert.match(list, /activateAfterLongPress\(LONG_PRESS_MS\)/);
  assert.match(list, /deleteSwipeAmount\(e\.translationX, isRTL\)/);
  assert.match(list, /scheduleOnRN\(hapticSelect\)/); // haptic per new slot
  assert.match(list, /accessibilityActions=\{\[\{ name: 'delete'/); // screen-reader alternative to swiping
  for (const c of list.match(/const (settle|springBack) = \{[^}]*\}/g) ?? []) assert.match(c, /ReduceMotion\.System/);
  const screen = src('app/program/[id].tsx');
  assert.match(screen, /from 'react-native-gesture-handler'/);
  assert.match(screen, /scrollEnabled=\{!dragging\}/);
  assert.match(screen, /useFocusEffect\(useCallback\(\(\) => \(\) => applyPending\(\), \[applyPending\]\)\)/);
  assert.match(screen, /queue\.flush\(\);\s*setSnack\(null\);/); // leaving: deletes applied AND their Undo hidden
  assert.match(screen, /applyPending\(\); \/\/ apply swiped deletes first/);
  assert.match(screen, /if \(d\) applyPending\(\);/); // lifting a day applies pending deletes first
  assert.match(screen, /commit: \(dayId\) => removeRef\.current\(dayId\)/); // optimistic: gone from memory at once
  assert.match(screen, /n: visibleDays\.length \+ 1/);
  assert.match(screen, /onAction: \(\) => queue\.undo\(day\.id\)/);
});

test('review fixes: commit happens before the pending change (no flash back); drag guards', () => {
  const order = [];
  const q = createUndoQueue({
    delayMs: 10,
    commit: () => order.push('commit'),
    onChange: (p) => order.push(`change:${p.length}`),
    schedule: () => 1,
    cancel: () => {},
  });
  q.remove('x');
  q.flush();
  assert.deepEqual(order, ['change:1', 'commit', 'change:0']); // deleted from data before it stops being hidden
  const list = src('ui/program/ReorderableDays.tsx');
  assert.match(list, /if \(active\.value >= 0\) \{\s*mine\.value = false;/); // a 2nd lift during a drag is ignored
  assert.match(list, /if \(finished && active\.value === index\) scheduleOnRN\(onDrop/);
  assert.match(list, /sizes\.current\.length = days\.length;/); // removed last row: heights trimmed
});
