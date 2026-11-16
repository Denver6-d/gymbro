import { useEffect } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, View } from 'react-native';
import Reanimated, { FadeInDown, FadeOut, ReduceMotion } from 'react-native-reanimated';
import { AppText } from './AppText';
import { Text } from './FontText';
import { haptics } from './haptics';
import { darkTheme, radius, space, TOUCH, useTheme } from './theme';

export type SnackbarContent = {
  /** Changes for every new message (restarts the timer). */
  id: number;
  text: string;
  /** Optional action, e.g. "Undo". */
  actionLabel?: string;
  onAction?: () => void;
  durationMs: number;
};

/**
 * A short message at the bottom of the screen that hides itself after `durationMs`.
 * Display only: anything that must happen when time runs out (e.g. a delayed delete) is owned
 * by the caller (see undoQueue.ts), so it still happens if the snackbar is replaced or unmounted.
 */
export function Snackbar({ content, onHide }: { content: SnackbarContent | null; onHide: () => void }) {
  const theme = useTheme();
  const id = content?.id;
  const text = content?.text;
  const durationMs = content?.durationMs;

  useEffect(() => {
    if (id === undefined || durationMs === undefined) return;
    if (text) AccessibilityInfo.announceForAccessibility(text);
    const timer = setTimeout(onHide, durationMs);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per message id
  }, [id]);

  if (!content) return null;
  return (
    // Not keyed: a new message replaces the text in place (no two bars overlapping while one fades).
    <Reanimated.View
      entering={FadeInDown.duration(220).reduceMotion(ReduceMotion.System)}
      exiting={FadeOut.duration(180).reduceMotion(ReduceMotion.System)}
      style={styles.wrap}
      pointerEvents="box-none"
    >
      <View style={[styles.bar, { backgroundColor: theme.text }]} accessibilityLiveRegion="polite">
        {/* Inverted bar (light on dark theme, dark on light): the action stays a readable red on both. */}
        <AppText style={[styles.text, { color: theme.bg }]} numberOfLines={2}>
          {content.text}
        </AppText>
        {content.actionLabel && content.onAction ? (
          <Pressable
            accessibilityRole="button"
            hitSlop={8}
            onPress={() => {
              haptics.tap();
              content.onAction?.();
              onHide();
            }}
            style={({ pressed }) => [styles.action, { opacity: pressed ? 0.6 : 1 }]}
          >
            <Text style={[styles.actionText, { color: theme.dark ? theme.primary : darkTheme.primaryText }]}>{content.actionLabel}</Text>
          </Pressable>
        ) : null}
      </View>
    </Reanimated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', start: space.lg, end: space.lg, bottom: space.lg },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    borderRadius: radius.md,
    paddingStart: space.lg,
    paddingEnd: space.sm,
    minHeight: TOUCH + 4,
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
  text: { flex: 1, fontWeight: '600' },
  action: { minHeight: TOUCH, paddingHorizontal: space.md, justifyContent: 'center' },
  actionText: { fontSize: 15, fontWeight: '800' },
});
