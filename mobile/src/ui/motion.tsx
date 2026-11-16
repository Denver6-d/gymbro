import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, type StyleProp, type ViewStyle } from 'react-native';
import Reanimated, { FadeInDown, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

/** The system "reduce motion" setting (false until known). */
export function useReduceMotion(): boolean {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((v) => {
        if (alive) setReduce(v);
      })
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);
  return reduce;
}

/** All onboarding motion stays well under a second. */
export const MOTION_MS = 450;

// ── Reanimated-based polish (UI thread). Every timing passes ReduceMotion.System: with the
// system "reduce motion" setting on, values jump to their end state instantly. ──────────────

/** Press feedback: the pressed element shrinks slightly (0.97) and springs back. */
export function usePressScale(to = 0.97) {
  const scale = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return {
    style,
    onPressIn: () => {
      scale.value = withTiming(to, { duration: 90, reduceMotion: ReduceMotion.System });
    },
    onPressOut: () => {
      scale.value = withTiming(1, { duration: 160, reduceMotion: ReduceMotion.System });
    },
  };
}

/** Delay between cards appearing one after another; capped so long lists don't lag. */
export const STAGGER_MS = 50;
const STAGGER_MAX_STEPS = 6;

/**
 * Fades + slides a block up as it first appears, `index` steps after the first one.
 * Mount-only (re-renders don't replay it). Must wrap a block that is actually rendered:
 * an empty wrapper would still take a `gap` slot in its parent.
 */
export function Appear({ index = 0, style, children }: { index?: number; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const entering = FadeInDown.duration(280)
    .delay(Math.min(index, STAGGER_MAX_STEPS) * STAGGER_MS)
    .reduceMotion(ReduceMotion.System);
  return (
    <Reanimated.View entering={entering} style={style}>
      {children}
    </Reanimated.View>
  );
}

/**
 * Fades (and optionally slides up a few dp) its children in once, after `delay`.
 * With "reduce motion" on, the content simply appears.
 */
export function FadeIn({
  children,
  delay = 0,
  duration = MOTION_MS,
  slide = 0,
  style,
}: {
  children: ReactNode;
  delay?: number;
  duration?: number;
  slide?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const reduce = useReduceMotion();
  const progress = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduce) {
      progress.stopAnimation();
      progress.setValue(1);
      return;
    }
    // Ease-out: starts visibly, settles gently (smoother than the default ease-in-out).
    const anim = Animated.timing(progress, { toValue: 1, duration, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    anim.start();
    return () => anim.stop();
  }, [reduce, progress, delay, duration]);
  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [slide, 0] });
  return <Animated.View style={[style, { opacity: progress, transform: [{ translateY }] }]}>{children}</Animated.View>;
}
