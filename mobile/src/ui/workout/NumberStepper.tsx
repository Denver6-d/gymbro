import { Pressable, StyleSheet, View } from 'react-native';
import { Text, TextInput } from '../FontText';
import { Icon } from '../Icon';
import { useTheme } from '../theme';

type Props = {
  text: string;
  onChangeText: (t: string) => void;
  /** Called when typing ends (blur / submit). */
  onCommit: () => void;
  onDecrease: () => void;
  onIncrease: () => void;
  caption: string;
  keyboardType: 'decimal-pad' | 'number-pad';
  error: boolean;
  inputWidth: number;
  labels: { decrease: string; increase: string };
};

/**
 * − [value] + with direct typing. Buttons are 36×48dp with extra vertical hit slop; the row's
 * total width is unchanged so a full set row still fits a 360dp phone.
 */
export function NumberStepper(p: Props) {
  const theme = useTheme();
  const btn = (label: string, icon: 'minus' | 'plus', onPress: () => void) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={{ top: 6, bottom: 6 }}
      style={({ pressed }) => [
        styles.btn,
        { backgroundColor: pressed ? theme.border : theme.surfaceRaised, borderColor: theme.border },
      ]}
    >
      <Icon name={icon} size={20} strokeWidth={2.6} color={theme.text} />
    </Pressable>
  );
  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        {btn(p.labels.decrease, 'minus', p.onDecrease)}
        <TextInput
          value={p.text}
          onChangeText={p.onChangeText}
          onBlur={p.onCommit}
          onSubmitEditing={p.onCommit}
          keyboardType={p.keyboardType}
          selectTextOnFocus
          returnKeyType="done"
          // The field width is fixed to keep the set row within a 360dp phone: system font
          // scaling is capped and long values (e.g. "142.25", "2204.6") get a smaller size,
          // so the whole number stays visible instead of scrolling inside the field.
          maxFontSizeMultiplier={1.1}
          selectionColor={theme.primary}
          cursorColor={theme.primary}
          style={[
            styles.input,
            {
              width: p.inputWidth,
              fontSize: p.text.length > 5 ? 14 : p.text.length > 4 ? 16 : 20,
              color: theme.text,
              backgroundColor: theme.bg,
              borderColor: p.error ? theme.danger : theme.border,
            },
          ]}
        />
        {btn(p.labels.increase, 'plus', p.onIncrease)}
      </View>
      <Text style={[styles.caption, { color: theme.textMuted }]}>{p.caption}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  btn: { width: 36, height: 48, borderRadius: 10, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  input: {
    height: 48,
    borderWidth: 1.5,
    borderRadius: 10,
    textAlign: 'center',
    fontSize: 20,
    fontWeight: '800',
    paddingHorizontal: 2,
    // Cairo's tall line box would otherwise push digits off-centre in a fixed-height field.
    paddingVertical: 0,
    fontVariant: ['tabular-nums'],
  },
  caption: { fontSize: 12, fontWeight: '600' },
});
