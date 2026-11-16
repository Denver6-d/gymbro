import { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Stack, router, useFocusEffect } from 'expo-router';
import { hasNotificationPermission } from '@/platform/reminders';
import { useOnForeground } from '@/state/useOnForeground';
import { ageFrom } from '@/domain/profile';
import { isoToMs } from '@/domain/program';
import { formatMediumDate } from '@/i18n/format';
import { formatWeightValue } from '@/domain/sets';
import { useTranslation } from 'react-i18next';
import { REST_MAX_SECONDS, REST_MIN_SECONDS } from '@/data';
import { useAppLocale } from '@/i18n/LocaleContext';
import { useSettings } from '@/state/SettingsContext';
import { useDiagnostics } from '@/state/useDiagnostics';
import { ActiveWorkoutBanner } from '@/ui/ActiveWorkoutBanner';
import { AppText } from '@/ui/AppText';
import { ErrorText } from '@/ui/ErrorText';
import { Avatar } from '@/ui/Avatar';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { IconLabel } from '@/ui/IconLabel';
import { Screen } from '@/ui/Screen';
import { useTheme } from '@/ui/theme';
import { useTour } from '@/ui/tour/Tour';
import { SegmentedControl } from '@/ui/SegmentedControl';
import { Toggle } from '@/ui/Toggle';
import { useGreetingControl } from '@/ui/onboarding/greetingControl';

const REST_STEP = 15;

function formatRest(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function SaveIndicator() {
  const { t } = useTranslation();
  const theme = useTheme();
  const { saveStatus } = useSettings();
  if (saveStatus === 'idle') return null;
  const map = {
    saving: { text: t('common.saving'), color: theme.textMuted },
    saved: { text: t('common.saved'), color: theme.success },
    error: { text: t('common.saveError'), color: theme.danger },
  } as const;
  const { text, color } = map[saveStatus];
  return (
    <AppText variant="muted" style={{ color }}>
      {text}
    </AppText>
  );
}

function TechInfo() {
  const { t } = useTranslation();
  const theme = useTheme();
  const state = useDiagnostics();
  return (
    <Card>
      <IconLabel icon="info" variant="heading">{t('settings.techInfo')}</IconLabel>
      {state.status === 'loading' ? <ActivityIndicator color={theme.primary} /> : null}
      {state.status === 'error' ? <ErrorText>{t('common.errorBody')}</ErrorText> : null}
      {state.status === 'ready' ? (
        <>
          <View style={styles.kv}>
            <AppText>{t('settings.schemaVersion')}</AppText>
            <AppText variant="heading">v{state.info.schemaVersion}</AppText>
          </View>
          <AppText variant="muted">{t('settings.records')}</AppText>
          {Object.entries(state.info.counts).map(([table, n]) => (
            <View key={table} style={styles.kv}>
              <AppText variant="muted">{t(`settings.tables.${table}`)}</AppText>
              <AppText>{n}</AppText>
            </View>
          ))}
        </>
      ) : null}
    </Card>
  );
}

/**
 * Development builds only (`__DEV__`, e.g. Expo Go with `expo start`): test the daily welcome
 * screen without waiting for the next day. Never rendered in a release build.
 */
function DevGreetingTools() {
  const { t } = useTranslation();
  const { settings, update } = useSettings();
  const greeting = useGreetingControl();
  const [note, setNote] = useState<string | null>(null);
  const last = settings.onboarding.lastGreetingDate;
  return (
    <Card>
      <IconLabel icon="alert" variant="heading">
        {t('settings.dev.title')}
      </IconLabel>
      <AppText variant="muted">{t('settings.dev.lastGreeting', { date: last ?? '—' })}</AppText>
      <View style={styles.row}>
        <Button
          label={t('settings.dev.showGreeting')}
          variant="secondary"
          onPress={() => setNote(greeting.showNow() ? null : t('settings.dev.busy'))}
        />
      </View>
      <View style={styles.row}>
        <Button
          label={t('settings.dev.resetGreeting')}
          variant="secondary"
          onPress={async () => {
            const ok = await update('onboarding', (o) => ({ ...o, lastGreetingDate: null }));
            setNote(ok ? t('settings.dev.resetDone') : t('common.saveError'));
          }}
        />
      </View>
      {note ? <AppText variant="muted">{note}</AppText> : null}
    </Card>
  );
}

function ProfileCard() {
  const { t } = useTranslation();
  const { settings } = useSettings();
  const { language } = useAppLocale();
  const p = settings.profile;
  const unit = settings.weightUnit;
  const parts = [
    p.birthYear !== null ? t('profile.age', { age: ageFrom(p.birthYear, Date.now()) }) : null,
    p.heightCm !== null ? t('profile.heightValue', { cm: p.heightCm }) : null,
    p.bodyWeightKg !== null ? `${formatWeightValue(p.bodyWeightKg, unit)} ${unit}` : null,
  ].filter(Boolean);
  return (
    <Card>
      <View style={styles.profileHead}>
        <Avatar photoFile={p.photoFile} name={p.name} size={56} />
        <View style={styles.flex}>
          <AppText variant="heading">{p.name ?? t('profile.noName')}</AppText>
          {parts.length ? <AppText variant="muted">{parts.join(' · ')}</AppText> : null}
        </View>
      </View>
      {p.trainingSince ? (
        <AppText variant="muted">
          {t('profile.trainingSinceLine', { date: formatMediumDate(isoToMs(p.trainingSince), language) })}
        </AppText>
      ) : null}
      <View style={styles.row}>
        <Button label={t('profile.edit')} variant="secondary" onPress={() => router.push('/profile')} />
      </View>
    </Card>
  );
}

export default function SettingsScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const { language, setLanguage } = useAppLocale();
  const { settings, update } = useSettings();
  const tour = useTour();
  const rest = settings.defaultRestSeconds;
  // Status only — checking never shows the system prompt (that happens on the notifications screen).
  const [notificationsOn, setNotificationsOn] = useState<boolean | null>(null);
  const checkNotifications = useCallback(() => void hasNotificationPermission().then(setNotificationsOn), []);
  useFocusEffect(checkNotifications);
  useOnForeground(checkNotifications);

  return (
    <Screen scroll>
      <Stack.Screen options={{ title: t('tabs.settings') }} />
      <ActiveWorkoutBanner inset={false} />
      <SaveIndicator />

      <ProfileCard />

      <Card>
        <IconLabel icon="food" variant="heading">
          {t('nutrition.title')}
        </IconLabel>
        <AppText variant="muted">{t('nutrition.settingsHint')}</AppText>
        <View style={styles.row}>
          <Button label={t('nutrition.open')} variant="secondary" onPress={() => router.push('/nutrition')} />
        </View>
      </Card>

      <Card>
        <IconLabel icon="moon" variant="heading">{t('settings.appearance')}</IconLabel>
        <SegmentedControl
          accessibilityLabel={t('settings.appearance')}
          items={(['system', 'light', 'dark'] as const).map((th) => ({ key: th, label: t(`settings.themes.${th}`) }))}
          selected={settings.theme}
          onSelect={(th) => update('theme', th)}
        />
      </Card>

      <Card>
        <IconLabel icon="globe" variant="heading">{t('settings.language')}</IconLabel>
        <SegmentedControl
          accessibilityLabel={t('settings.language')}
          items={[
            { key: 'ar', label: t('settings.arabic') },
            { key: 'en', label: t('settings.english') },
          ]}
          selected={language}
          onSelect={setLanguage}
        />
        <AppText variant="muted">{t('settings.languageHint')}</AppText>
      </Card>

      <Card>
        <IconLabel icon="dumbbell" variant="heading">{t('settings.weightUnit')}</IconLabel>
        <SegmentedControl
          accessibilityLabel={t('settings.weightUnit')}
          items={[
            { key: 'kg', label: t('settings.kg') },
            { key: 'lb', label: t('settings.lb') },
          ]}
          selected={settings.weightUnit}
          onSelect={(u) => update('weightUnit', u)}
        />
        <AppText variant="muted">{t('settings.weightUnitHint')}</AppText>
      </Card>

      <Card>
        <IconLabel icon="timer" variant="heading">{t('settings.defaultRest')}</IconLabel>
        <View style={styles.row}>
          <Button
            label={`−${REST_STEP}`}
            variant="secondary"
            disabled={rest <= REST_MIN_SECONDS}
            onPress={() => update('defaultRestSeconds', Math.max(REST_MIN_SECONDS, rest - REST_STEP))}
          />
          <View style={styles.value}>
            <AppText variant="title" style={{ textAlign: 'center', color: theme.text }}>
              {formatRest(rest)}
            </AppText>
          </View>
          <Button
            label={`+${REST_STEP}`}
            variant="secondary"
            disabled={rest >= REST_MAX_SECONDS}
            onPress={() => update('defaultRestSeconds', Math.min(REST_MAX_SECONDS, rest + REST_STEP))}
          />
        </View>
        <Toggle label={t('settings.autoStartRest')} value={settings.autoStartRest} onChange={(v) => update('autoStartRest', v)} />
      </Card>

      <Card>
        <IconLabel icon="bell" variant="heading">
          {t('notifications.title')}
        </IconLabel>
        <AppText variant="muted">{t('notifications.settingsHint')}</AppText>
        {notificationsOn === false ? (
          <IconLabel icon="alert" iconColor={theme.danger} color={theme.danger}>
            {t('notifications.settingsOff')}
          </IconLabel>
        ) : null}
        <View style={styles.row}>
          <Button label={t('notifications.open')} variant="secondary" onPress={() => router.push('/notifications')} />
        </View>
      </Card>

      <Card>
        <IconLabel icon="download" variant="heading">
          {t('data.title')}
        </IconLabel>
        <AppText variant="muted">{t('data.settingsHint')}</AppText>
        <View style={styles.row}>
          <Button label={t('data.open')} variant="secondary" onPress={() => router.push('/data')} />
        </View>
      </Card>

      <Card>
        <IconLabel icon="info" variant="heading">
          {t('tour.settingsTitle')}
        </IconLabel>
        <AppText variant="muted">{t('tour.settingsHint')}</AppText>
        <View style={styles.row}>
          <Button label={t('tour.replay')} variant="secondary" onPress={() => tour.start()} />
        </View>
      </Card>

      {__DEV__ ? <DevGreetingTools /> : null}

      <TechInfo />
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  value: { minWidth: 96, alignItems: 'center' },
  kv: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  profileHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  flex: { flex: 1, gap: 2 },
});
