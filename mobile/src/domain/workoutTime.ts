import type { Workout } from '@/data/types';

/**
 * Active training time in ms: wall-clock time since start, minus paused time.
 * Derived from stored timestamps, so it stays correct after the app is closed or killed.
 */
export function elapsedMs(w: Pick<Workout, 'startedAt' | 'endedAt' | 'pausedAt' | 'pausedTotalMs'>, now: number): number {
  const end = w.endedAt ?? w.pausedAt ?? now;
  return Math.max(0, end - w.startedAt - w.pausedTotalMs);
}

/** "m:ss" under an hour, "h:mm:ss" otherwise. */
export function formatDuration(ms: number): string {
  const total = Math.floor(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const ss = s.toString().padStart(2, '0');
  return h > 0 ? `${h}:${m.toString().padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}
