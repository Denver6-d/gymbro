import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { COMEBACK_RANGE, formatClock, GOAL_RANGE, type NotificationPrefs } from '@/domain/notifications';
import { localeTag } from '@/i18n/format';
import { useAppLocale } from '@/i18n/LocaleContext';
import {
  notificationPermissionState,
  openAppSettings,
  requestReminderPermission,
  type PermissionState,
} from '@/platform/reminders';
import { useSettings } from '@/state/SettingsContext';
import { useOnForeground } from '@/state/useOnForeground';
import { AppText } from '@/ui/AppText';
import { ErrorText } from '@/ui/ErrorText';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Chip } from '@/ui/Chip';
import { IconLabel } from '@/ui/IconLabel';
import { MiniStepper } from '@/ui/MiniStepper';
import { Screen } from '@/ui/Screen';
import { useTheme } from '@/ui/theme';

/** Sunday-based day numbers, shown starting from the user's first day of the week. */
const dayOrder = (language: 'ar' | 'en') => (language === 'ar' ? [6, 0, 1, 2, 3, 4, 5] : [1, 2, 3, 4, 5, 6, 0]);

function OnOff({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  const { t } = useTranslation();
  return (
    <View style={styles.row}>
      <Button label={t('common.on')} variant="secondary" selected={value} onPress={() => onChange(true)} />
      <Button label={t('common.off')} variant="secondary" selected={!value} onPress={() => onChange(false)} />
    </View>
  );
}

export default function NotificationsScreen() {
  const { t } = useTranslation();
  const { language } = useAppLocale();
  const theme = useTheme();
  const { settings, update } = useSettings();
  const n = settings.notifications;
  const [permission, setPermission] = useState<PermissionState | null>(null);

  const checkPermission = () => void notificationPermissionState().then(setPermission);
  useEffect(checkPermission, []);
  // Back from the phone settings (where the user may have allowed notifications).
  useOnForeground(checkPermission);

  const save = (patch: Partial<NotificationPrefs>) => update('notifications', (cur) => ({ ...cur, ...patch }));

  /**
   * The ONLY places that show the system permission prompt: this screen's "Allow" button and
   * switching a notification on here — never the workout screen.
   */
  const askPermission = async () => {
    const ok = await requestReminderPermission();
    checkPermission();
    return ok;
  };

  /** Turning a notification on asks for permission first; without it the switch stays off. */
  const enableWith = async (apply: () => void) => {
    if (await askPermission()) apply();
  };

  const weekday = (d: number) =>
    new Intl.DateTimeFormat(localeTag(language), { weekday: 'short' }).format(new Date(2026, 10, 15 + d)); // Nov 15 2026 = Sunday
  /** Changes computed from the latest stored prefs (quick repeated taps never use a stale copy). */
  const saveWith = (fn: (cur: NotificationPrefs) => Partial<NotificationPrefs>) =>
    update('notifications', (cur) => ({ ...cur, ...fn(cur) }));
  const toggleDay = (d: number) =>
    saveWith(({ reminder: r }) => {
      const days = r.days.includes(d) ? r.days.filter((x) => x !== d) : [...r.days, d].sort();
      return { reminder: { ...r, days, enabled: r.enabled && days.length > 0 } };
    });
  const shiftTime = (minutes: number) =>
    saveWith(({ reminder: r }) => {
      const total = (((r.hour * 60 + r.minute + minutes) % 1440) + 1440) % 1440;
      return { reminder: { ...r, hour: Math.floor(total / 60), minute: total % 60 } };
    });
  const stepComeback = (dir: 1 | -1) =>
    saveWith(({ comeback: c }) => ({
      comeback: { ...c, afterDays: Math.min(COMEBACK_RANGE[1], Math.max(COMEBACK_RANGE[0], c.afterDays + dir)) },
    }));
  const stepGoal = (dir: 1 | -1) =>
    saveWith(({ weeklyGoal: g }) => ({
      weeklyGoal:
        dir > 0 ? (g === null ? 3 : Math.min(GOAL_RANGE[1], g + 1)) : g === null || g <= GOAL_RANGE[0] ? null : g - 1,
    }));
  const setEnabled = (which: 'reminder' | 'comeback', enabled: boolean) =>
    saveWith((cur) =>
      which === 'reminder'
        ? { reminder: { ...cur.reminder, enabled: enabled && cur.reminder.days.length > 0 } }
        : { comeback: { ...cur.comeback, enabled } },
    );

  return (
    <>
      <Stack.Screen options={{ title: t('notifications.title') }} />
      <Screen scroll>
        <AppText variant="muted">{t('notifications.intro')}</AppText>
        {permission === 'askable' ? (
          <Card>
            <AppText style={{ fontWeight: '700' }}>{t('notifications.permissionAsk')}</AppText>
            <View style={styles.row}>
              <Button label={t('notifications.allow')} onPress={() => void askPermission()} />
            </View>
          </Card>
        ) : null}
        {permission === 'blocked' ? (
          <Card>
            <ErrorText>{t('notifications.permissionOff')}</ErrorText>
            <View style={styles.row}>
              <Button label={t('notifications.openSettings')} variant="secondary" onPress={openAppSettings} />
            </View>
          </Card>
        ) : null}

        <Card>
          <IconLabel icon="bell" variant="heading">{t('notifications.reminderHeading')}</IconLabel>
          <AppText variant="muted" style={styles.small}>{t('notifications.reminderHint')}</AppText>
          <View style={styles.wrap}>
            {dayOrder(language).map((d) => (
              <Chip key={d} label={weekday(d)} selected={n.reminder.days.includes(d)} onPress={() => toggleDay(d)} />
            ))}
          </View>
          <View style={styles.timeRow}>
            <MiniStepper
              label={t('notifications.at')}
              value={formatClock(n.reminder.hour, n.reminder.minute)}
              onDecrease={() => shiftTime(-15)}
              onIncrease={() => shiftTime(15)}
              a11y={{ decrease: t('notifications.earlier'), increase: t('notifications.later') }}
            />
          </View>
          {n.reminder.days.length === 0 ? (
            <AppText variant="muted" style={styles.small}>{t('notifications.pickDays')}</AppText>
          ) : (
            <OnOff
              value={n.reminder.enabled}
              onChange={(v) => (v ? void enableWith(() => setEnabled('reminder', true)) : setEnabled('reminder', false))}
            />
          )}
        </Card>

        <Card>
          <IconLabel icon="undo" variant="heading">{t('notifications.comebackHeading')}</IconLabel>
          <View style={styles.timeRow}>
            <MiniStepper
              label={t('notifications.comebackAfter')}
              value={String(n.comeback.afterDays)}
              canDecrease={n.comeback.afterDays > COMEBACK_RANGE[0]}
              canIncrease={n.comeback.afterDays < COMEBACK_RANGE[1]}
              onDecrease={() => stepComeback(-1)}
              onIncrease={() => stepComeback(1)}
              a11y={{ decrease: t('notifications.less'), increase: t('notifications.more') }}
            />
          </View>
          <AppText variant="muted" style={styles.small}>{t('notifications.comebackHint')}</AppText>
          <OnOff
            value={n.comeback.enabled}
            onChange={(v) => (v ? void enableWith(() => setEnabled('comeback', true)) : setEnabled('comeback', false))}
          />
        </Card>

        <Card>
          <IconLabel icon="target" variant="heading">{t('notifications.goalHeading')}</IconLabel>
          <View style={styles.timeRow}>
            <MiniStepper
              label={t('notifications.goalPerWeek')}
              value={n.weeklyGoal === null ? t('notifications.noGoal') : String(n.weeklyGoal)}
              canDecrease={n.weeklyGoal !== null}
              canIncrease={n.weeklyGoal === null || n.weeklyGoal < GOAL_RANGE[1]}
              onDecrease={() => stepGoal(-1)}
              onIncrease={() => stepGoal(1)}
              a11y={{ decrease: t('notifications.less'), increase: t('notifications.more') }}
            />
          </View>
          <AppText variant="muted" style={styles.small}>{t('notifications.goalHint')}</AppText>
          {n.weeklyGoal !== null ? <OnOff value={n.goal} onChange={(goal) => save({ goal })} /> : null}
        </Card>

        <Card>
          <IconLabel icon="timer" variant="heading">{t('notifications.restHeading')}</IconLabel>
          <AppText variant="muted" style={styles.small}>{t('notifications.restHint')}</AppText>
          <OnOff
            value={n.restTimer}
            onChange={(v) => (v ? void enableWith(() => save({ restTimer: true })) : save({ restTimer: false }))}
          />
        </Card>

        <Card>
          <IconLabel icon="trophy" variant="heading">{t('notifications.recordsHeading')}</IconLabel>
          <AppText variant="muted" style={styles.small}>{t('notifications.recordsHint')}</AppText>
          <OnOff value={n.records} onChange={(records) => save({ records })} />
        </Card>
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 12 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  timeRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  small: { fontSize: 13 },
});
