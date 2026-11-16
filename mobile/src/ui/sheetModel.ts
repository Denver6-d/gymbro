/**
 * Bottom-sheet gesture rules. Pure, tested in Node. The 'worklet' directives let the
 * Reanimated babel plugin run them on the UI thread inside gesture callbacks (in Node they are
 * plain string statements and do nothing).
 */

/** Dragging the sheet down past this share of its height closes it on release. */
export const SHEET_CLOSE_DISTANCE_RATIO = 0.25;
/** …or a downward flick at least this fast (dp per second). */
export const SHEET_CLOSE_VELOCITY = 900;
/** Backdrop dim when the sheet is fully open. */
export const SHEET_BACKDROP_OPACITY = 0.6;
/** Closing slide (opening uses a spring that settles in about the same time). */
export const SHEET_CLOSE_MS = 220;
export const SHEET_OPEN_MS = 380;

/** Sheet offset while dragging: it follows the finger down, never above its open position. */
export function dragOffset(translationY: number): number {
  'worklet';
  return translationY > 0 ? translationY : 0;
}

/** On release: close, or spring back open. */
export function shouldCloseSheet(translationY: number, velocityY: number, sheetHeight: number): boolean {
  'worklet';
  if (translationY <= 0) return false; // dragged up or not at all
  return translationY > sheetHeight * SHEET_CLOSE_DISTANCE_RATIO || velocityY > SHEET_CLOSE_VELOCITY;
}

/** Backdrop dim for a sheet `offset` dp below its open position (fades out as it slides away). */
export function backdropFor(offset: number, sheetHeight: number): number {
  'worklet';
  if (!(sheetHeight > 0)) return 0;
  const shown = 1 - Math.min(1, Math.max(0, offset / sheetHeight));
  return SHEET_BACKDROP_OPACITY * shown;
}
