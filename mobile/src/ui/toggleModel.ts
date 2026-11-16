/**
 * Toggle switch thumb position. Pure, tested in Node; 'worklet' for the UI thread.
 * "On" puts the thumb at the END edge: right in LTR, left in RTL (the platform convention for
 * mirrored layouts). Positions are physical (distance from the track's left edge).
 */
export const TOGGLE = { width: 52, height: 32, thumb: 26, pad: 3 } as const;
export const TOGGLE_MS = 180;

/** How far the thumb can travel. */
export const toggleTravel = () => TOGGLE.width - TOGGLE.thumb - 2 * TOGGLE.pad;

/** Thumb offset from its left-most spot for a progress `p` (0 = off, 1 = on). */
export function thumbOffset(p: number, isRTL: boolean, travel: number): number {
  'worklet';
  const q = p < 0 ? 0 : p > 1 ? 1 : p;
  return isRTL ? (1 - q) * travel : q * travel;
}
