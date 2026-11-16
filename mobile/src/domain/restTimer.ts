/**
 * Rest timer model. Running = endsAt set; paused = remainingMs set. Only timestamps are
 * stored, so the remaining time is always derived from the clock (survives backgrounding).
 */
export type RestTimer = {
  /** Workout exercise this rest belongs to (its rest time is adjusted with ±), or null for manual. */
  workoutExerciseId: string | null;
  durationMs: number;
  endsAt: number | null;
  remainingMs: number | null;
};

export const REST_ADJUST_SECONDS = 15;
export const REST_MIN_MS = 15_000;
export const REST_MAX_MS = 600_000;

export const isRunning = (r: RestTimer) => r.endsAt !== null;

export function remainingMs(r: RestTimer, now: number): number {
  if (r.endsAt !== null) return Math.max(0, r.endsAt - now);
  return Math.max(0, r.remainingMs ?? 0);
}

export const isFinished = (r: RestTimer, now: number) => remainingMs(r, now) === 0;

export function startTimer(workoutExerciseId: string | null, seconds: number, now: number): RestTimer {
  const durationMs = Math.min(REST_MAX_MS, Math.max(REST_MIN_MS, seconds * 1000));
  return { workoutExerciseId, durationMs, endsAt: now + durationMs, remainingMs: null };
}

export function pauseTimer(r: RestTimer, now: number): RestTimer {
  if (!isRunning(r)) return r;
  return { ...r, endsAt: null, remainingMs: remainingMs(r, now) };
}

export function resumeTimer(r: RestTimer, now: number): RestTimer {
  if (isRunning(r)) return r;
  return { ...r, endsAt: now + (r.remainingMs ?? 0), remainingMs: null };
}

/** Restart the countdown from the full duration. */
export const resetTimer = (r: RestTimer, now: number): RestTimer => ({
  ...r,
  endsAt: now + r.durationMs,
  remainingMs: null,
});

/** Shift by `deltaSeconds`: changes both the duration (kept within limits) and the time left. */
export function adjustTimer(r: RestTimer, deltaSeconds: number, now: number): RestTimer {
  const delta = deltaSeconds * 1000;
  const durationMs = Math.min(REST_MAX_MS, Math.max(REST_MIN_MS, r.durationMs + delta));
  const left = Math.max(0, remainingMs(r, now) + delta);
  return isRunning(r)
    ? { ...r, durationMs, endsAt: now + left }
    : { ...r, durationMs, remainingMs: left };
}
