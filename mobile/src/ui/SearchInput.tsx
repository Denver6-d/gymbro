import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { TextInput } from './FontText';
import { useAppLocale } from '@/i18n/LocaleContext';
import { Icon } from './Icon';
import { radius, size, space, useTheme } from './theme';

type Props = { value: string; onChangeText: (v: string) => void; placeholder: string; clearLabel: string };

export function SearchInput({ value, onChangeText, placeholder, clearLabel }: Props) {
  const theme = useTheme();
  const { isRTL } = useAppLocale();
  const [focused, setFocused] = useState(false);
  return (
    <View
      style={[
        styles.wrap,
        { backgroundColor: theme.surfaceRaised, borderColor: focused ? theme.primary : theme.border },
      ]}
    >
      <View style={styles.icon}>
        <Icon name="search" size={20} color={focused ? theme.primary : theme.textMuted} />
      </View>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={theme.textMuted}
        selectionColor={theme.primary}
        cursorColor={theme.primary}
        autoCorrect={false}
        autoCapitalize="none"
        returnKeyType="search"
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[styles.input, { color: theme.text, textAlign: isRTL ? 'right' : 'left' }]}
      />
      {value ? (
        <Pressable accessibilityRole="button" accessibilityLabel={clearLabel} onPress={() => onChangeText('')} style={styles.clear} hitSlop={8}>
          <Icon name="close" size={20} color={theme.textMuted} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: radius.md,
    minHeight: size.input,
    paddingHorizontal: space.md,
  },
  icon: { marginEnd: space.sm },
  input: { flex: 1, fontSize: 17, paddingVertical: space.sm + 2 },
  clear: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
});
