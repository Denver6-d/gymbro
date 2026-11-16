import { useCallback, useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { useTranslation } from 'react-i18next';
import { repos } from '@/data';
import { comebackAt } from '@/domain/notifications';
import { formatMediumDate } from '@/i18n/format';
import { useAppLocale } from '@/i18n/LocaleContext';
import { syncComebackReminder, syncTrainingReminders } from '@/platform/reminders';
import { useOnForeground } from './useOnForeground';
import { useSettings } from './SettingsContext';

/**
 * Keeps scheduled reminders in line with the settings and the training log. Renders nothing.
 *
 * Every sync runs strictly one after another and reads the LATEST preferences when it runs,
 * so quick taps (pick a day, unpick it) can never interleave and leave a stale reminder.
 * Syncs on: preference/language change, app going to the background (the come-back reminder
 * then counts from the latest workout) and app returning to the foreground (e.g. after
 * allowing notifications in the phone settings).
 */
export function ReminderSync() {
  const { t } = useTranslation();
  const { language } = useAppLocale();
  const { reminder, comeback } = useSettings().settings.notifications;
  const latest = useRef({ comeback, reminder, t, language });
  latest.current = { comeback, reminder, t, language };
  const queue = useRef<Promise<void>>(Promise.resolve());

  const enqueue = useCallback((job: () => Promise<void>) => {
    queue.current = queue.current.then(job).catch((err) => console.warn('Reminder sync failed', err));
  }, []);

  const syncTraining = useCallback(
    () =>
      enqueue(async () => {
        const { reminder: r, t: tr } = latest.current;
        await syncTrainingReminders(r, tr('notifications.reminderTitle'), tr('notifications.reminderBody'));
      }),
    [enqueue],
  );

  const syncComeback = useCallback(
    () =>
      enqueue(async () => {
        const { comeback: cb, t: tr, language: lang } = latest.current;
        // Never "come back to training" while a workout is in progress.
        const active = cb.enabled ? await repos.workouts.getActive().catch(() => null) : null;
        if (!cb.enabled || active) return syncComebackReminder(null, '', '');
        const last = await repos.workouts.lastCompletedStartedAt().catch(() => null);
        await syncComebackReminder(
          comebackAt(last, cb.afterDays, Date.now()),
          tr('notifications.comebackTitle'),
          last === null ? '' : tr('notifications.comebackBody', { date: formatMediumDate(last, lang) }),
        );
      }),
    [enqueue],
  );

  const reminderKey = JSON.stringify(reminder);
  useEffect(syncTraining, [reminderKey, language, syncTraining]);
  useEffect(syncComeback, [comeback.enabled, comeback.afterDays, language, syncComeback]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'background') syncComeback();
    });
    return () => sub.remove();
  }, [syncComeback]);

  useOnForeground(() => {
    syncTraining();
    syncComeback();
  });

  return null;
}
