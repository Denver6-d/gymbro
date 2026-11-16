import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Reanimated from 'react-native-reanimated';
import { Text } from './FontText';
import { haptics } from './haptics';
import { usePressScale } from './motion';
import { radius, size, space, type Theme, useTheme } from './theme';

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost';

type Props = {
  label: string;
  onPress: () => void;
  variant?: Variant;
  /** `lg` for the big in-workout actions. */
  size?: 'md' | 'lg';
  selected?: boolean;
  disabled?: boolean;
  /** Optional leading icon (sits at the start edge, so it follows RTL). */
  icon?: ReactNode;
};

function colors(theme: Theme, variant: Variant, selected: boolean | undefined, pressed: boolean) {
  switch (variant) {
    case 'primary':
      return {
        bg: pressed ? theme.primaryPressed : theme.primary,
        border: pressed ? theme.primaryPressed : theme.primary,
        text: theme.onPrimary,
      };
    case 'danger':
      return { bg: pressed ? theme.primaryMuted : 'transparent', border: theme.danger, text: theme.danger };
    case 'ghost':
      return { bg: pressed ? theme.surfaceRaised : 'transparent', border: 'transparent', text: theme.primaryText };
    case 'secondary':
    default:
      if (selected) return { bg: theme.primaryMuted, border: theme.primary, text: theme.primaryText };
      return { bg: pressed ? theme.border : theme.surfaceRaised, border: theme.border, text: theme.text };
  }
}

const AnimatedPressable = Reanimated.createAnimatedComponent(Pressable);

export function Button({ label, onPress, variant = 'primary', size: btnSize = 'md', selected, disabled, icon }: Props) {
  const theme = useTheme();
  const press = usePressScale();
  const [pressed, setPressed] = useState(false);
  const minHeight = btnSize === 'lg' ? size.buttonLg : variant === 'primary' ? size.button : size.touch;
  const c = colors(theme, variant, selected, pressed && !disabled);
  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPressIn={() => {
        setPressed(true);
        press.onPressIn();
      }}
      onPressOut={() => {
        setPressed(false);
        press.onPressOut();
      }}
      onPress={() => {
        if (variant === 'danger') haptics.warning();
        else haptics.tap();
        onPress();
      }}
      style={[
        styles.base,
        { minHeight, backgroundColor: c.bg, borderColor: c.border, opacity: disabled ? 0.45 : 1 },
        press.style,
      ]}
    >
      <View style={styles.content}>
        {icon}
        <Text style={[styles.label, { color: c.text, fontSize: btnSize === 'lg' ? 18 : variant === 'primary' ? 17 : 16 }]}>
          {label}
        </Text>
      </View>
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  base: {
    paddingHorizontal: space.xl,
    borderRadius: radius.md,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    flexGrow: 1,
  },
  // flexShrink lets a long label wrap inside the button instead of overflowing next to an icon.
  content: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, flexShrink: 1 },
  label: { fontWeight: '700', textAlign: 'center', flexShrink: 1 },
});
