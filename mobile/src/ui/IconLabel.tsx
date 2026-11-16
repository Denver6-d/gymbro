import type { ReactNode } from 'react';
import { StyleSheet, View, type ColorValue, type TextStyle } from 'react-native';
import { AppText } from './AppText';
import { Icon } from './Icon';
import type { IconName } from './icons';
import { space, useTheme } from './theme';

type Props = {
  icon: IconName;
  children: ReactNode;
  variant?: 'heading' | 'body' | 'title' | 'muted' | 'small' | 'label';
  /** Icon colour; brand red by default. */
  iconColor?: ColorValue;
  /** Text colour override. */
  color?: string;
  bold?: boolean;
  iconSize?: number;
};

/** An icon at the start edge followed by text — replaces "🏆 Title" style emoji prefixes. */
export function IconLabel({ icon, children, variant = 'body', iconColor, color, bold, iconSize }: Props) {
  const theme = useTheme();
  const size = iconSize ?? (variant === 'heading' || variant === 'title' ? 22 : 18);
  const textStyle: TextStyle = { flex: 1, ...(color ? { color } : null), ...(bold ? { fontWeight: '700' } : null) };
  return (
    <View style={styles.row}>
      <Icon name={icon} size={size} color={iconColor ?? theme.primary} />
      <AppText variant={variant} style={textStyle}>
        {children}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
});
