import { useState } from 'react';
import { StyleSheet, View, type TextInputProps } from 'react-native';
import { TextInput } from './FontText';
import { useAppLocale } from '@/i18n/LocaleContext';
import { AppText } from './AppText';
import { radius, size, space, useTheme } from './theme';

type Props = TextInputProps & { label: string; error?: string | null };

export function TextField({ label, error, multiline, style, onFocus, onBlur, ...rest }: Props) {
  const theme = useTheme();
  const { isRTL } = useAppLocale();
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.wrap}>
      <AppText variant="small">{label}</AppText>
      <TextInput
        {...rest}
        multiline={multiline}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        placeholderTextColor={theme.textMuted}
        selectionColor={theme.primary}
        cursorColor={theme.primary}
        style={[
          styles.input,
          {
            color: theme.text,
            backgroundColor: theme.surfaceRaised,
            borderColor: error ? theme.danger : focused ? theme.primary : theme.border,
            textAlign: isRTL ? 'right' : 'left',
            minHeight: multiline ? 96 : size.input,
            textAlignVertical: multiline ? 'top' : 'center',
          },
          style,
        ]}
      />
      {error ? <AppText variant="small" style={{ color: theme.danger }}>{error}</AppText> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.xs + 2 },
  input: {
    borderWidth: 1.5,
    borderRadius: radius.md,
    paddingHorizontal: space.md + 2,
    paddingVertical: space.sm + 2,
    fontSize: 17,
  },
});
