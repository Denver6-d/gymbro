import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View, type DimensionValue } from 'react-native';
import Reanimated, {
  cancelAnimation,
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useAppLocale } from '@/i18n/LocaleContext';
import { radius as R, space, useTheme } from './theme';

/** One shimmer sweep. A loading indicator loops, so this is the period of the loop. */
const SWEEP_MS = 1100;

/**
 * A placeholder block with a soft light band sweeping across it (in the reading direction:
 * right → left in Arabic). With "reduce motion" on it is a still block.
 */
export function SkeletonBlock({ width = '100%', height, radius = R.sm }: { width?: DimensionValue; height: number; radius?: number }) {
  const theme = useTheme();
  const { isRTL } = useAppLocale();
  const reduce = useReducedMotion();
  const [w, setW] = useState(0);
  const progress = useSharedValue(0);

  useEffect(() => {
    if (reduce || w === 0) return;
    progress.value = 0;
    progress.value = withRepeat(
      withTiming(1, { duration: SWEEP_MS, easing: Easing.inOut(Easing.quad), reduceMotion: ReduceMotion.Never }),
      -1,
    );
    return () => cancelAnimation(progress);
  }, [reduce, w, progress]);

  const band = Math.max(60, w * 0.45);
  // Physical travel: RN's `direction` doesn't flip transforms, so RTL just runs the other way.
  const bandStyle = useAnimatedStyle(() => {
    const x = -band + progress.value * (w + band);
    return { transform: [{ translateX: isRTL ? w - band - x : x }] };
  });

  return (
    <View
      onLayout={(e) => setW(e.nativeEvent.layout.width)}
      // LTR inside: the band is positioned physically from the left edge, then the sweep
      // direction is chosen from the language (RN treats left/right as start/end under RTL).
      style={{ width, height, borderRadius: radius, backgroundColor: theme.surfaceRaised, overflow: 'hidden', direction: 'ltr' }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {!reduce && w > 0 ? (
        <Reanimated.View style={[styles.band, { width: band, height }, bandStyle]}>
          <Svg width={band} height={height}>
            <Defs>
              <LinearGradient id="shine" x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor={theme.text} stopOpacity={0} />
                <Stop offset="0.5" stopColor={theme.text} stopOpacity={theme.dark ? 0.08 : 0.12} />
                <Stop offset="1" stopColor={theme.text} stopOpacity={0} />
              </LinearGradient>
            </Defs>
            <Rect x={0} y={0} width={band} height={height} fill="url(#shine)" />
          </Svg>
        </Reanimated.View>
      ) : null}
    </View>
  );
}

/** Card-shaped placeholder. */
function SkeletonCard({ children }: { children: ReactNode }) {
  const theme = useTheme();
  return <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>{children}</View>;
}

/** The Home screen's shape while its data loads (greeting, today, nutrition, week). */
export function HomeSkeleton() {
  const theme = useTheme();
  return (
    <View style={[styles.home, { backgroundColor: theme.bg }]} accessibilityRole="progressbar">
      <View style={styles.greet}>
        <SkeletonBlock width="70%" height={32} />
        <SkeletonBlock width="45%" height={16} />
      </View>
      <SkeletonCard>
        <SkeletonBlock width="40%" height={14} />
        <SkeletonBlock width="75%" height={24} />
        <SkeletonBlock height={56} radius={R.md} />
      </SkeletonCard>
      <SkeletonCard>
        <SkeletonBlock width="50%" height={20} />
        <SkeletonBlock width="35%" height={28} />
        <SkeletonBlock height={8} radius={R.pill} />
        <SkeletonBlock height={8} radius={R.pill} />
        <SkeletonBlock height={8} radius={R.pill} />
      </SkeletonCard>
      <SkeletonCard>
        <SkeletonBlock width="40%" height={20} />
        <SkeletonBlock height={96} radius={R.md} />
      </SkeletonCard>
    </View>
  );
}

const styles = StyleSheet.create({
  band: { position: 'absolute', left: 0, top: 0 },
  home: { flex: 1, padding: 12, gap: 12 },
  greet: { paddingHorizontal: 4, paddingTop: 4, gap: space.sm },
  card: { borderWidth: 1, borderRadius: R.lg, padding: space.lg, gap: space.md },
});
