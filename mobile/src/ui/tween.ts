/**
 * Number tweening for animated counters. Pure (no React Native), tested in Node.
 */

/** Ease-out cubic: fast start, gentle stop. `t` in [0, 1]. */
export const easeOutCubic = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);

/** Value between `from` and `to` after `elapsedMs` of a `durationMs` tween (eased, clamped). */
export function tweenValue(from: number, to: number, elapsedMs: number, durationMs: number): number {
  if (!(durationMs > 0) || elapsedMs >= durationMs) return to;
  if (elapsedMs <= 0) return from;
  return from + (to - from) * easeOutCubic(elapsedMs / durationMs);
}

/** Counters stay short (project rule: every animation under 0.5 s). */
export const COUNTER_MS = 450;
