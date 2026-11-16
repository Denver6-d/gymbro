import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Reanimated, { interpolateColor, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useAppLocale } from '@/i18n/LocaleContext';
import { AppText } from './AppText';
import { haptics } from './haptics';
import { space, TOUCH, useTheme } from './theme';
import { thumbOffset, TOGGLE, TOGGLE_MS, toggleTravel } from './toggleModel';

/**
 * A labelled on/off switch: the whole row is the touch target. The thumb slides to the end edge
 * (left in Arabic) and the track fills red. "Reduce motion": it simply switches.
 */
export function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (next: boolean) => void }) {
  const theme = useTheme();
  const { isRTL } = useAppLocale();
  const p = useSharedValue(value ? 1 : 0);
  useEffect(() => {
    p.value = withTiming(value ? 1 : 0, { duration: TOGGLE_MS, reduceMotion: ReduceMotion.System });
  }, [value, p]);
  const travel = toggleTravel();
  const off = theme.border;
  const on = theme.primary;
  const trackStyle = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(p.value, [0, 1], [off, on]) }));
  const thumbStyle = useAnimatedStyle(() => ({ transform: [{ translateX: thumbOffset(p.value, isRTL, travel) }] }));

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
      onPress={() => {
        haptics.select();
        onChange(!value);
      }}
      style={({ pressed }) => [styles.row, { opacity: pressed ? 0.7 : 1 }]}
    >
      <AppText style={styles.label}>{label}</AppText>
      {/* LTR inside: the thumb is placed physically from the left, side chosen by language. */}
      <Reanimated.View style={[styles.track, trackStyle]}>
        <View style={styles.ltr}>
          <Reanimated.View style={[styles.thumb, { backgroundColor: theme.onPrimary }, thumbStyle]} />
        </View>
      </Reanimated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: TOUCH },
  label: { flex: 1 },
  track: { width: TOGGLE.width, height: TOGGLE.height, borderRadius: TOGGLE.height / 2, padding: TOGGLE.pad, justifyContent: 'center' },
  ltr: { direction: 'ltr', flex: 1, justifyContent: 'center' },
  thumb: {
    position: 'absolute',
    left: 0,
    width: TOGGLE.thumb,
    height: TOGGLE.thumb,
    borderRadius: TOGGLE.thumb / 2,
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: 1 },
  },
});
