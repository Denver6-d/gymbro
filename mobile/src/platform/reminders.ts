/**
 * Scheduled reminders (SPEC §13). Fixed identifiers, so syncing again replaces the old
 * schedule instead of piling up duplicates. Best effort: failures are logged, never thrown.
 */
import { Linking } from 'react-native';
import * as Notifications from 'expo-notifications';
import { expoWeekday, type NotificationPrefs } from '@/domain/notifications';
import { ensureNotificationPermission, REMINDER_CHANNEL_ID, setupNotifications } from './restNotification';

const trainId = (day: number) => `gymbro-train-${day}`;
const COMEBACK_ID = 'gymbro-comeback';
const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];

/** Ask for permission because the user just turned a reminder on. */
export async function requestReminderPermission(): Promise<boolean> {
  try {
    await setupNotifications();
    return await ensureNotificationPermission(true);
  } catch (err) {
    console.warn('Permission request failed', err);
    return false;
  }
}

export type PermissionState = 'granted' | 'askable' | 'blocked';

/** 'askable' = the app may show the system prompt; 'blocked' = only the phone settings can allow it. */
export async function notificationPermissionState(): Promise<PermissionState> {
  try {
    const p = await Notifications.getPermissionsAsync();
    return p.granted ? 'granted' : p.canAskAgain ? 'askable' : 'blocked';
  } catch {
    return 'blocked';
  }
}

export async function hasNotificationPermission(): Promise<boolean> {
  try {
    return (await Notifications.getPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

/** Opens this app's page in the phone settings (to allow notifications after a refusal). */
export const openAppSettings = () => void Linking.openSettings().catch(() => undefined);

async function cancel(ids: string[]) {
  await Promise.all(ids.map((id) => Notifications.cancelScheduledNotificationAsync(id).catch(() => undefined)));
}

/** Weekly "time to train" reminders on the chosen days. */
export async function syncTrainingReminders(r: NotificationPrefs['reminder'], title: string, body: string): Promise<void> {
  try {
    await setupNotifications();
    await cancel(ALL_DAYS.map(trainId));
    if (!r.enabled || r.days.length === 0 || !(await hasNotificationPermission())) return;
    for (const day of r.days) {
      await Notifications.scheduleNotificationAsync({
        identifier: trainId(day),
        content: { title, body, sound: true },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
          weekday: expoWeekday(day),
          hour: r.hour,
          minute: r.minute,
          channelId: REMINDER_CHANNEL_ID,
        },
      });
    }
  } catch (err) {
    console.warn('Could not schedule training reminders', err);
  }
}

/** The single come-back reminder (`at` from domain `comebackAt`; null cancels it). */
export async function syncComebackReminder(at: number | null, title: string, body: string): Promise<void> {
  try {
    await setupNotifications();
    await cancel([COMEBACK_ID]);
    if (at === null || at <= Date.now() || !(await hasNotificationPermission())) return;
    await Notifications.scheduleNotificationAsync({
      identifier: COMEBACK_ID,
      content: { title, body, sound: true },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(at), channelId: REMINDER_CHANNEL_ID },
    });
  } catch (err) {
    console.warn('Could not schedule come-back reminder', err);
  }
}

/** Remove every reminder (used by "delete all data"). */
export async function cancelAllReminders(): Promise<void> {
  await cancel([...ALL_DAYS.map(trainId), COMEBACK_ID]);
}
