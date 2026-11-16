/**
 * One place for haptic feedback, so every button feels the same.
 *  - tap:     ordinary buttons
 *  - select:  choosing an option (chips, tabs, segments)
 *  - success: a completed action (set completed, saved)
 *  - warning: a destructive or blocked action
 * Never throws and never blocks: devices without a vibrator (or the web) simply do nothing.
 * Haptics are not motion, so they stay on with the system "reduce motion" setting.
 */
import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

function fire(run: () => Promise<void>) {
  if (Platform.OS === 'web') return;
  try {
    run().catch(() => {});
  } catch {
    // no haptics engine available
  }
}

export const haptics = {
  tap: () => fire(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  select: () => fire(() => Haptics.selectionAsync()),
  success: () => fire(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  warning: () => fire(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
  /** A personal record: a heavy tap, distinct from an ordinary success. */
  celebrate: () => fire(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy)),
};
