/**
 * Local "rest is over" notification. Best effort: if permission is denied or anything
 * fails, the in-app timer still works — errors are logged, never thrown.
 */
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import i18n from '@/i18n';

const CHANNEL_ID = 'rest-timer';
/** Fixed id: scheduling again replaces the previous one; cancelling needs no stored id. */
const NOTIFICATION_ID = 'gymbro-rest-timer';

let setupPromise: Promise<void> | null = null;

export const REMINDER_CHANNEL_ID = 'reminders';

/**
 * Shared notification setup (handler + Android channels). Every caller waits for the same
 * run, so nothing is scheduled on a channel that does not exist yet; a failed run is retried
 * by the next caller.
 */
export function setupNotifications(): Promise<void> {
  if (!setupPromise) {
    setupPromise = runSetup().catch((err) => {
      setupPromise = null;
      throw err;
    });
  }
  return setupPromise;
}

async function runSetup(): Promise<void> {
  // When the app is in the foreground the timer bar + vibration already alert the user,
  // and a reminder to train is pointless while using the app: no duplicate system banner.
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: false,
      shouldShowList: false,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
  if (Platform.OS === 'android') {
    // Android 13+: the channel must exist before asking for permission.
    // Channel names appear in the phone's notification settings, so they are translated.
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: i18n.t('notifications.channelRest'),
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 400, 200, 400],
    });
    await Notifications.setNotificationChannelAsync(REMINDER_CHANNEL_ID, {
      name: i18n.t('notifications.channelReminders'),
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
}

/**
 * Notification permission. The system prompt is shown ONLY for an explicit user action in
 * Settings (`userAction`); scheduling during a workout never asks, so no dialog ever pops up
 * over the workout screen — without permission the in-app timer and vibration still work.
 */
export async function ensureNotificationPermission(userAction = false): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!userAction || !current.canAskAgain) return false;
  const res = await Notifications.requestPermissionsAsync();
  return res.granted;
}

export async function scheduleRestNotification(endsAt: number, title: string, body: string): Promise<void> {
  try {
    await setupNotifications();
    if (!(await ensureNotificationPermission())) return;
    if (endsAt <= Date.now()) return;
    await Notifications.scheduleNotificationAsync({
      identifier: NOTIFICATION_ID,
      content: { title, body, sound: true },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: new Date(endsAt),
        channelId: CHANNEL_ID,
        // setAlarmClock(): delivered at the exact second and never deferred by battery saving
        // (OEMs may delay ordinary exact alarms by minutes). Needs the exact-alarm permission,
        // declared by plugins/withExactAlarms.js; without it Android falls back to best effort.
        delivery: 'alarmClock',
      },
    });
  } catch (err) {
    console.warn('Could not schedule rest notification', err);
  }
}

export async function cancelRestNotification(): Promise<void> {
  try {
    await Notifications.cancelScheduledNotificationAsync(NOTIFICATION_ID);
  } catch (err) {
    console.warn('Could not cancel rest notification', err);
  }
}
