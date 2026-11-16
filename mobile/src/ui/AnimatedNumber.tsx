import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useReducedMotion } from 'react-native-reanimated';
import { COUNTER_MS, tweenValue } from './tween';

/**
 * Counts from the previous value (0 on first show) to `value` in COUNTER_MS, then stays put.
 * Runs on the JS thread on purpose: the text keeps Intl number formatting and the Cairo font.
 * Only ~25 small text updates per change. With "reduce motion" on, the final value shows at once.
 *
 * `render` builds what to show from the current (unrounded) number, e.g. a translated label.
 */
export function AnimatedNumber({
  value,
  render,
  duration = COUNTER_MS,
  fromValueOnMount = false,
}: {
  value: number;
  render: (n: number) => ReactNode;
  duration?: number;
  /** Show the value as-is when first shown; only later changes count (e.g. live workout volume). */
  fromValueOnMount?: boolean;
}) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(reduce || fromValueOnMount ? value : 0);
  const shownRef = useRef(shown);
  shownRef.current = shown;

  useEffect(() => {
    if (reduce) {
      setShown(value);
      return;
    }
    const from = shownRef.current;
    if (from === value) return;
    const start = Date.now();
    let frame = 0;
    const step = () => {
      const v = tweenValue(from, value, Date.now() - start, duration);
      setShown(v);
      if (v !== value) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value, duration, reduce]);

  return <>{render(shown)}</>;
}
