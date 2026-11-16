/**
 * Delayed deletes with Undo. Pure (timers are injected), tested in Node.
 *
 * remove(id) hides the item at once and schedules the real delete after `delayMs`.
 * undo(id) cancels it (nothing was deleted). flush() applies every pending delete now — used
 * when leaving the screen or before another structural edit, so a delete is never lost and
 * never applied twice.
 */
export type UndoQueueOptions = {
  delayMs: number;
  /** Really delete. Called exactly once per item that was not undone. */
  commit: (id: string) => void;
  /** Pending set changed (show/hide items). */
  onChange?: (pending: string[]) => void;
  schedule?: (fn: () => void, ms: number) => unknown;
  cancel?: (handle: unknown) => void;
};

export type UndoQueue = {
  remove: (id: string) => void;
  undo: (id: string) => boolean;
  flush: () => void;
  pending: () => string[];
  isPending: (id: string) => boolean;
};

export function createUndoQueue(opts: UndoQueueOptions): UndoQueue {
  const schedule = opts.schedule ?? ((fn, ms) => setTimeout(fn, ms));
  const cancel = opts.cancel ?? ((h) => clearTimeout(h as ReturnType<typeof setTimeout>));
  const timers = new Map<string, unknown>();
  const changed = () => opts.onChange?.([...timers.keys()]);

  const apply = (id: string) => {
    if (!timers.has(id)) return; // already undone or applied
    timers.delete(id);
    // Commit BEFORE announcing the change: the item must already be gone from the data when it
    // stops being "pending", or it would flash back for a moment.
    opts.commit(id);
    changed();
  };

  return {
    remove(id) {
      if (timers.has(id)) return;
      timers.set(id, schedule(() => apply(id), opts.delayMs));
      changed();
    },
    undo(id) {
      const h = timers.get(id);
      if (h === undefined) return false;
      cancel(h);
      timers.delete(id);
      changed();
      return true;
    },
    flush() {
      for (const [id, h] of [...timers]) {
        cancel(h);
        apply(id);
      }
    },
    pending: () => [...timers.keys()],
    isPending: (id) => timers.has(id),
  };
}

/** How long the Undo snackbar (and so the delay before a real delete) lasts. */
export const UNDO_MS = 5000;
