import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Reanimated from 'react-native-reanimated';
import { Text } from './FontText';
import { haptics } from './haptics';
import { Icon } from './Icon';
import type { IconName } from './icons';
import { usePressScale } from './motion';
import { radius, size, space, type, useTheme } from './theme';

type Props = {
  label: string;
  selected: boolean;
  onPress: () => void;
  /** Optional leading icon (start edge, follows RTL). */
  icon?: IconName;
  /** An action (e.g. "Add exercise") drawn filled, but never announced as "selected". */
  action?: boolean;
};

const AnimatedPressable = Reanimated.createAnimatedComponent(Pressable);

export function Chip({ label, selected: isSelected, onPress, icon, action = false }: Props) {
  const theme = useTheme();
  const press = usePressScale(0.95);
  const [pressed, setPressed] = useState(false);
  const selected = isSelected || action;
  const fg = selected ? theme.onPrimary : theme.text;
  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityState={action ? undefined : { selected }}
      onPressIn={() => {
        setPressed(true);
        press.onPressIn();
      }}
      onPressOut={() => {
        setPressed(false);
        press.onPressOut();
      }}
      onPress={() => {
        if (action) haptics.tap();
        else haptics.select();
        onPress();
      }}
      hitSlop={4}
      style={[
        styles.chip,
        {
          backgroundColor: selected ? (pressed ? theme.primaryPressed : theme.primary) : pressed ? theme.border : theme.surfaceRaised,
          borderColor: selected ? theme.primary : theme.border,
        },
        press.style,
      ]}
    >
      {icon ? <Icon name={icon} size={16} color={fg} strokeWidth={2.2} /> : null}
      <Text style={[styles.label, { color: fg }]}>{label}</Text>
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: size.chip,
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs + 2,
    // Never wider than its row; a long label wraps instead of running off the edge.
    maxWidth: '100%',
  },
  label: { fontSize: type.label.fontSize, fontWeight: type.label.fontWeight, flexShrink: 1 },
});
