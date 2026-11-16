import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { BURST_COUNT, BURST_MS, burstPoints } from '../ringModel';

const DOT = 6;

function Dot({ x, y, progress, color }: { x: number; y: number; progress: SharedValue<number>; color: string }) {
  const style = useAnimatedStyle(() => ({
    opacity: 1 - progress.value,
    transform: [{ translateX: x * progress.value }, { translateY: y * progress.value }, { scale: 1 - 0.5 * progress.value }],
  }));
  return <Reanimated.View style={[styles.dot, { backgroundColor: color }, style]} />;
}

/**
 * A small ring of dots flying out from the centre of its parent and fading, once (BURST_MS).
 * Symmetric, so it looks the same in RTL. Nothing at all with "reduce motion" on.
 */
export function RecordBurst({ color, distance = 28 }: { color: string; distance?: number }) {
  const reduce = useReducedMotion();
  const progress = useSharedValue(0);
  useEffect(() => {
    if (reduce) return;
    progress.value = withTiming(1, { duration: BURST_MS, easing: Easing.out(Easing.quad), reduceMotion: ReduceMotion.System });
  }, [reduce, progress]);
  if (reduce) return null;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.center]}>
      {burstPoints(BURST_COUNT, distance).map((p, i) => (
        <Dot key={i} x={p.x} y={p.y} progress={progress} color={color} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  dot: { position: 'absolute', width: DOT, height: DOT, borderRadius: DOT / 2 },
});
