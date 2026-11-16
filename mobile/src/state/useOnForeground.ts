import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

/**
 * Calls `cb` when the app returns to the foreground. Focus effects don't fire then, so screens
 * that depend on "today" (dashboard, today's workout) use this to avoid showing yesterday's data.
 */
export function useOnForeground(cb: () => void) {
  const ref = useRef(cb);
  ref.current = cb;
  useEffect(() => {
    let prev = AppState.currentState;
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active' && prev !== 'active') ref.current();
      prev = next;
    });
    return () => sub.remove();
  }, []);
}
