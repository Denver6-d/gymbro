import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from './FontText';
import { AppText } from './AppText';
import { useTheme } from './theme';

type Props = {
  label: string;
  value: string;
  onDecrease: () => void;
  onIncrease: () => void;
  canDecrease?: boolean;
  canIncrease?: boolean;
  a11y: { decrease: string; increase: string };
};

/** Compact "− value +" for small bounded integers (sets, reps, rest). Buttons are 44dp. */
export function MiniStepper({ label, value, onDecrease, onIncrease, canDecrease = true, canIncrease = true, a11y }: Props) {
  const theme = useTheme();
  const btn = (glyph: string, onPress: () => void, enabled: boolean, name: string) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name} ${label}`}
      disabled={!enabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.btn,
        { borderColor: theme.border, backgroundColor: pressed ? theme.border : theme.bg, opacity: enabled ? 1 : 0.35 },
      ]}
    >
      <Text style={{ color: theme.text, fontSize: 22, fontWeight: '600' }}>{glyph}</Text>
    </Pressable>
  );
  return (
    <View style={styles.wrap}>
      <AppText variant="muted" style={{ fontSize: 13 }}>{label}</AppText>
      <View style={styles.row}>
        {btn('−', onDecrease, canDecrease, a11y.decrease)}
        <Text style={[styles.value, { color: theme.text }]} accessibilityLiveRegion="polite">{value}</Text>
        {btn('+', onIncrease, canIncrease, a11y.increase)}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, gap: 4, minWidth: 140 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  btn: { width: 44, height: 44, borderRadius: 10, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  value: { flex: 1, textAlign: 'center', fontSize: 18, fontWeight: '700', fontVariant: ['tabular-nums'] },
});
