/** Domain-level errors thrown by repositories (independent of the storage engine). */

/** SPEC §17: a workout with no completed set is never saved to history. */
export class EmptyWorkoutError extends Error {
  constructor() {
    super('Cannot finish a workout without any completed set');
  }
}

export class ActiveWorkoutExistsError extends Error {
  constructor() {
    super('Another workout is already active');
  }
}
