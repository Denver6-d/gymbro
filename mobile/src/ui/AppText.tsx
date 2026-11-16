import { StyleSheet, type TextProps, type TextStyle } from 'react-native';
import { useAppLocale } from '@/i18n/LocaleContext';
import { Text } from './FontText';
import { type, useTheme } from './theme';

type Variant = 'display' | 'titleLg' | 'title' | 'heading' | 'body' | 'label' | 'small' | 'muted';

const sizes: Record<Variant, TextStyle> = {
  display: type.display,
  titleLg: type.titleLg,
  title: type.title,
  heading: type.heading,
  body: type.body,
  label: type.label,
  small: type.small,
  // Secondary text: body-ish size in the muted colour.
  muted: { fontSize: 14, lineHeight: 22, fontWeight: '400' },
};

/** Text that aligns to the start edge of the current in-app language. */
export function AppText({ variant = 'body', style, ...rest }: TextProps & { variant?: Variant }) {
  const theme = useTheme();
  const { isRTL } = useAppLocale();
  // A caller that overrides fontSize without a lineHeight gets a proportional one,
  // so the variant's line height never clips a bigger custom size.
  const flat = StyleSheet.flatten(style) ?? {};
  const fitLine =
    flat.fontSize !== undefined && flat.lineHeight === undefined ? { lineHeight: Math.round(flat.fontSize * 1.5) } : null;
  return (
    <Text
      {...rest}
      style={[
        sizes[variant],
        {
          color: variant === 'muted' || variant === 'small' ? theme.textMuted : theme.text,
          textAlign: isRTL ? 'right' : 'left',
          writingDirection: isRTL ? 'rtl' : 'ltr',
        },
        style,
        fitLine,
      ]}
    />
  );
}
