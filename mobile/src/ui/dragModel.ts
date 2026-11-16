/**
 * Drag-to-reorder and swipe-to-delete rules for vertical lists. Pure, tested in Node; the
 * 'worklet' directives let them run on the UI thread inside gesture callbacks.
 *
 * Rows can have different heights (`heights[i]`), separated by `gap`.
 */

/** A copy of `items` with the item at `from` moved to `to`. */
export function moveItem<T>(items: readonly T[], from: number, to: number): T[] {
  const out = items.slice();
  if (from < 0 || from >= out.length || to < 0 || to >= out.length || from === to) return out;
  const [it] = out.splice(from, 1);
  out.splice(to, 0, it);
  return out;
}

/**
 * Where the dragged row (originally at `from`) belongs after moving `dy` dp: it takes a
 * neighbour's place once its edge passes that neighbour's middle.
 */
export function dragTargetIndex(heights: readonly number[], from: number, dy: number, gap: number): number {
  'worklet';
  let to = from;
  if (dy > 0) {
    let travel = 0;
    for (let k = from + 1; k < heights.length; k++) {
      const step = heights[k] + gap;
      if (dy > travel + step / 2) {
        to = k;
        travel += step;
      } else break;
    }
  } else if (dy < 0) {
    let travel = 0;
    for (let k = from - 1; k >= 0; k--) {
      const step = heights[k] + gap;
      if (-dy > travel + step / 2) {
        to = k;
        travel += step;
      } else break;
    }
  }
  return to;
}

/** Offset from its original spot to its new slot, for the dragged row (`from` → `to`). */
export function slotOffset(heights: readonly number[], from: number, to: number, gap: number): number {
  'worklet';
  let off = 0;
  if (to > from) for (let k = from + 1; k <= to; k++) off += heights[k] + gap;
  else for (let k = to; k < from; k++) off -= heights[k] + gap;
  return off;
}

/** How far a NOT dragged row shifts to make room (the dragged row of height `draggedH`). */
export function shiftFor(index: number, from: number, to: number, draggedH: number, gap: number): number {
  'worklet';
  if (from < 0 || index === from) return 0;
  if (from < to && index > from && index <= to) return -(draggedH + gap);
  if (to < from && index >= to && index < from) return draggedH + gap;
  return 0;
}

// ── Swipe to delete ──────────────────────────────────────────────────────────

/**
 * Swipe distance TOWARD the delete side, from the raw horizontal translation. The delete
 * button sits at the row's END, so you swipe toward the START: left in LTR, right in RTL.
 * Swiping the other way gives a negative amount (ignored).
 */
export function deleteSwipeAmount(translationX: number, isRTL: boolean): number {
  'worklet';
  return isRTL ? translationX : -translationX;
}

/** Fraction of the row width past which releasing deletes (or a fast fling toward delete). */
export const DELETE_SWIPE_RATIO = 0.4;
export const DELETE_FLING_VELOCITY = 1000;

export function shouldDeleteOnRelease(amount: number, velocityTowardDelete: number, rowWidth: number): boolean {
  'worklet';
  if (amount <= 0) return false;
  return amount > rowWidth * DELETE_SWIPE_RATIO || velocityTowardDelete > DELETE_FLING_VELOCITY;
}

/** Long press before a row lifts for dragging, and the settle animation after a drop/swipe. */
export const LONG_PRESS_MS = 300;
export const SETTLE_MS = 200;
