import { useCallback, useRef, useState } from 'react';
import type { SaveStatus } from './SettingsContext';

/**
 * Runs writes strictly in the order they were made and reports a save status.
 * When the queue drains after any failure, `onFailure` re-reads storage so the screen
 * drops changes that were not actually saved.
 */
export function useWriteQueue(onFailure: () => Promise<void>, shared?: { current: Promise<void> }) {
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const own = useRef<Promise<void>>(Promise.resolve());
  // Screens editing the same data can share one queue, so a reload on one screen
  // always waits for writes made on another.
  const queue = shared ?? own;
  const pending = useRef(0);
  const failed = useRef(false);
  const onFailureRef = useRef(onFailure);
  onFailureRef.current = onFailure;

  const enqueue = useCallback((op: () => Promise<void>): Promise<boolean> => {
    pending.current += 1;
    setSaveStatus('saving');
    const result = queue.current.then(async () => {
      let ok = true;
      try {
        await op();
      } catch (err) {
        console.warn('Write failed', err);
        ok = false;
        failed.current = true;
      }
      pending.current -= 1;
      if (pending.current === 0) {
        if (failed.current) {
          failed.current = false;
          setSaveStatus('error');
          await onFailureRef.current().catch(() => undefined);
        } else {
          setSaveStatus('saved');
        }
      }
      return ok;
    });
    queue.current = result.then(() => undefined);
    return result;
  }, [queue]);

  /** Resolves once every queued write has finished. */
  const drained = useCallback(() => queue.current, [queue]);

  return { enqueue, saveStatus, drained };
}
