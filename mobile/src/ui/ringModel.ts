/**
 * Geometry for progress rings and the record "burst". Pure, tested in Node; 'worklet'
 * directives let Reanimated run them on the UI thread.
 */

export type RingGeometry = { size: number; stroke: number; radius: number; circumference: number; center: number };

/** A ring of outer `size` with a stroke of `stroke`, drawn fully inside the box. */
export function ringGeometry(size: number, stroke: number): RingGeometry {
  const radius = Math.max(0, (size - stroke) / 2);
  return { size, stroke, radius, circumference: 2 * Math.PI * radius, center: size / 2 };
}

/** strokeDashoffset that shows `fraction` (0…1, clamped; NaN = 0) of the ring. */
export function ringDashOffset(circumference: number, fraction: number): number {
  'worklet';
  const f = fraction > 0 ? (fraction < 1 ? fraction : 1) : 0;
  return circumference * (1 - f);
}

/** Ring animations (progress changes) stay short. */
export const RING_MS = 400;

/** Record burst: `count` points evenly around a circle, the first straight up. */
export function burstPoints(count: number, distance: number): { x: number; y: number }[] {
  return Array.from({ length: Math.max(0, count) }, (_, i) => {
    const angle = -Math.PI / 2 + (2 * Math.PI * i) / count;
    return { x: Math.cos(angle) * distance, y: Math.sin(angle) * distance };
  });
}

export const BURST_MS = 450;
export const BURST_COUNT = 8;
