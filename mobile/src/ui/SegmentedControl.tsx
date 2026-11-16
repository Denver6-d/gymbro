import { Pressable, StyleSheet, View } from 'react-native';
import Reanimated from 'react-native-reanimated';
import { Text } from './FontText';
import { haptics } from './haptics';
import { radius, size, space, useTheme } from './theme';
import { useSlidingHighlight } from './useSlidingHighlight';

const PAD = 4;

/**
 * Equal-width segments with a red thumb that slides to the chosen one (same engine as the
 * filter chips: measured boxes, LTR highlight layer, so it lands correctly in Arabic too).
 */
export function SegmentedControl<K extends string>({
  items,
  selected,
  onSelect,
  accessibilityLabel,
}: {
  items: readonly { key: K; label: string }[];
  selected: K;
  onSelect: (key: K) => void;
  accessibilityLabel?: string;
}) {
  const theme = useTheme();
  const hl = useSlidingHighlight(selected);
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={accessibilityLabel} style={[styles.track, { backgroundColor: theme.surfaceRaised, borderColor: theme.border }]}>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.ltr]}>
        <Reanimated.View style={[styles.thumb, { backgroundColor: theme.primary }, hl.style]} />
      </View>
      {items.map((it) => {
        const on = it.key === selected;
        return (
          <Pressable
            key={it.key}
            onLayout={hl.onItemLayout(it.key)}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            onPress={() => {
              if (on) return;
              haptics.select();
              onSelect(it.key);
            }}
            style={styles.segment}
          >
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
              style={[styles.label, { color: on ? theme.onPrimary : theme.text }]}
            >
              {it.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', borderRadius: radius.md, borderWidth: 1, padding: PAD },
  ltr: { direction: 'ltr' },
  thumb: { position: 'absolute', left: 0, top: PAD, bottom: PAD, borderRadius: radius.sm },
  segment: { flex: 1, minHeight: size.touch, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.sm },
  label: { fontSize: 15, fontWeight: '700', textAlign: 'center' },
});
