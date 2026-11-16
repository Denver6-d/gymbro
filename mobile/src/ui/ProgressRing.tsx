import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { Easing, ReduceMotion, useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { RING_MS, ringDashOffset, ringGeometry } from './ringModel';
import { useTheme } from './theme';

const AnimatedCircle = Reanimated.createAnimatedComponent(Circle);

/**
 * Circular progress (0…1), starting at the top and filling clockwise. The fill animates to
 * each new value (RING_MS; `duration` can override, e.g. linear ticks for a countdown).
 * `children` are centred inside the ring. "Reduce motion": jumps to the value.
 */
export function ProgressRing({
  fraction,
  size = 56,
  stroke = 6,
  color,
  trackColor,
  duration = RING_MS,
  linear = false,
  children,
}: {
  fraction: number;
  size?: number;
  stroke?: number;
  color?: string;
  trackColor?: string;
  duration?: number;
  linear?: boolean;
  children?: ReactNode;
}) {
  const theme = useTheme();
  const g = ringGeometry(size, stroke);
  const progress = useSharedValue(fraction);

  useEffect(() => {
    progress.value = withTiming(fraction, {
      duration,
      easing: linear ? Easing.linear : Easing.out(Easing.cubic),
      reduceMotion: ReduceMotion.System,
    });
  }, [fraction, duration, linear, progress]);

  // At 0 the round cap would still draw a dot: hide the stroke instead.
  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: ringDashOffset(g.circumference, progress.value),
    strokeOpacity: progress.value > 0.001 ? 1 : 0,
  }));

  return (
    <View style={{ width: size, height: size }}>
      {/* Rotated -90° so the fill starts at 12 o'clock. Geometry is physical: the box is square. */}
      <Svg width={size} height={size} style={styles.rotate}>
        <Circle cx={g.center} cy={g.center} r={g.radius} stroke={trackColor ?? theme.surfaceRaised} strokeWidth={stroke} fill="none" />
        <AnimatedCircle
          cx={g.center}
          cy={g.center}
          r={g.radius}
          stroke={color ?? theme.primary}
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={`${g.circumference} ${g.circumference}`}
          animatedProps={animatedProps}
        />
      </Svg>
      {children ? <View style={[StyleSheet.absoluteFill, styles.center]}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  rotate: { transform: [{ rotate: '-90deg' }] },
  center: { alignItems: 'center', justifyContent: 'center' },
});
