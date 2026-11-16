import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Reanimated from 'react-native-reanimated';
import { Text } from './FontText';
import { haptics } from './haptics';
import { radius, size, space, type, useTheme } from './theme';
import { useSlidingHighlight } from './useSlidingHighlight';

/**
 * A horizontally scrolling row of single-select filter chips. The red highlight slides from the
 * old choice to the new one; tapping the selected chip clears it (highlight fades out).
 */
export function SlidingChips<K extends string>({
  items,
  selected,
  onSelect,
}: {
  items: readonly { key: K; label: string }[];
  selected: K | null;
  /** Called with the tapped key; the caller decides (usually: same key again = clear). */
  onSelect: (key: K) => void;
}) {
  const theme = useTheme();
  const hl = useSlidingHighlight(selected);
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled">
      <View style={styles.row}>
        {/* LTR layer: the highlight is placed from physical onLayout x (see slidingModel.ts). */}
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.ltr]}>
          <Reanimated.View style={[styles.highlight, { backgroundColor: theme.primary }, hl.style]} />
        </View>
        {items.map((it) => {
          const on = it.key === selected;
          return (
            <Pressable
              key={it.key}
              onLayout={hl.onItemLayout(it.key)}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              hitSlop={4}
              onPress={() => {
                haptics.select();
                onSelect(it.key);
              }}
              style={({ pressed }) => [
                styles.chip,
                { borderColor: on ? theme.primary : theme.border, backgroundColor: pressed && !on ? theme.surfaceRaised : 'transparent' },
              ]}
            >
              <Text style={[styles.label, { color: on ? theme.onPrimary : theme.text }]}>{it.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.sm },
  ltr: { direction: 'ltr' },
  highlight: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: radius.pill },
  chip: {
    minHeight: size.chip,
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { fontSize: type.label.fontSize, fontWeight: type.label.fontWeight },
});
