import { useState } from 'react';
import { Keyboard, StyleSheet, View } from 'react-native';
import { Stack, router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { repos } from '@/data';
import { setsCsv, workoutsCsv } from '@/domain/csvExport';
import { todayIso } from '@/domain/program';
import { useAppLocale } from '@/i18n/LocaleContext';
import { deleteAllProfilePhotos, shareTextFile } from '@/platform/files';
import { cancelAllReminders } from '@/platform/reminders';
import { cancelRestNotification } from '@/platform/restNotification';
import { useSettings } from '@/state/SettingsContext';
import { AppText } from '@/ui/AppText';
import { IconLabel } from '@/ui/IconLabel';
import { ErrorText } from '@/ui/ErrorText';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Screen } from '@/ui/Screen';
import { TextField } from '@/ui/TextField';
import { useTheme } from '@/ui/theme';

type ExportKind = 'sets' | 'workouts';
type ExportStatus = { kind: ExportKind; state: 'working' | 'done' | 'empty' | 'unavailable' | 'error' } | null;

export default function DataScreen() {
  const { t } = useTranslation();
  const { language } = useAppLocale();
  const theme = useTheme();
  const { settings, reload } = useSettings();
  const [status, setStatus] = useState<ExportStatus>(null);
  const [confirming, setConfirming] = useState(false);
  const [typed, setTyped] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteFailed, setDeleteFailed] = useState(false);
  const confirmWord = t('data.confirmWord');
  const confirmed = typed.trim().toLowerCase() === confirmWord.toLowerCase();

  const exportCsv = async (kind: ExportKind) => {
    if (status?.state === 'working') return;
    setStatus({ kind, state: 'working' });
    try {
      const workouts = await repos.workouts.listCompleted();
      if (workouts.length === 0) return setStatus({ kind, state: 'empty' });
      const csv = kind === 'sets' ? setsCsv(workouts, settings.weightUnit, language) : workoutsCsv(workouts, settings.weightUnit);
      const r = await shareTextFile(`gymbro-${kind}-${todayIso()}.csv`, csv, 'text/csv', t(`data.${kind}Title`));
      setStatus({ kind, state: r === 'shared' ? 'done' : 'unavailable' });
    } catch (err) {
      console.warn('Export failed', err);
      setStatus({ kind, state: 'error' });
    }
  };

  const deleteEverything = async () => {
    if (!confirmed || deleting) return;
    Keyboard.dismiss();
    setDeleting(true);
    setDeleteFailed(false);
    try {
      await repos.diagnostics.deleteAllData();
    } catch (err) {
      console.warn('Delete all failed', err);
      setDeleteFailed(true); // the transaction rolled back: nothing was deleted
      setDeleting(false);
      return;
    }
    await cancelRestNotification();
    await cancelAllReminders();
    deleteAllProfilePhotos();
    // Back to Home first, then re-read settings: everything below the settings provider
    // remounts, so every screen and context starts again from the fresh, empty state.
    if (router.canDismiss()) router.dismissAll();
    router.navigate('/');
    reload();
  };

  const statusLine = (kind: ExportKind) =>
    status?.kind === kind && status.state !== 'working' ? (
      <AppText style={{ color: status.state === 'done' ? theme.success : status.state === 'empty' ? theme.textMuted : theme.danger }}>
        {t(`data.status.${status.state}`)}
      </AppText>
    ) : null;

  return (
    <>
      <Stack.Screen options={{ title: t('data.title') }} />
      <Screen scroll>
        <Card>
          <IconLabel icon="download" variant="heading">{t('data.exportTitle')}</IconLabel>
          <AppText variant="muted">{t('data.exportBody', { unit: settings.weightUnit })}</AppText>
          {(['sets', 'workouts'] as const).map((kind) => (
            <View key={kind} style={styles.block}>
              <AppText style={{ fontWeight: '700' }}>{t(`data.${kind}Title`)}</AppText>
              <AppText variant="muted" style={styles.small}>{t(`data.${kind}Body`)}</AppText>
              <View style={styles.row}>
                <Button
                  label={status?.kind === kind && status.state === 'working' ? t('data.exporting') : t('data.export')}
                  variant="secondary"
                  disabled={status?.state === 'working'}
                  onPress={() => exportCsv(kind)}
                />
              </View>
              {statusLine(kind)}
            </View>
          ))}
        </Card>

        <Card>
          <AppText variant="heading" style={{ color: theme.danger }}>{t('data.deleteTitle')}</AppText>
          <AppText>{t('data.deleteBody')}</AppText>
          <AppText variant="muted" style={styles.small}>{t('data.deleteKeeps')}</AppText>
          {!confirming ? (
            <View style={styles.row}>
              <Button label={t('data.deleteStart')} variant="secondary" onPress={() => setConfirming(true)} />
            </View>
          ) : (
            <View style={styles.block}>
              <AppText style={{ color: theme.danger, fontWeight: '700' }}>{t('data.deleteWarning')}</AppText>
              <TextField
                label={t('data.typeToConfirm', { word: confirmWord })}
                value={typed}
                onChangeText={setTyped}
                autoCapitalize="characters"
                autoCorrect={false}
              />
              <View style={styles.row}>
                <Button
                  label={t('data.cancel')}
                  variant="secondary"
                  onPress={() => {
                    setConfirming(false);
                    setTyped('');
                  }}
                />
                <Button
                  label={deleting ? t('data.deleting') : t('data.deleteFinal')}
                  disabled={!confirmed || deleting}
                  onPress={deleteEverything}
                />
              </View>
              {deleteFailed ? <ErrorText>{t('data.deleteFailed')}</ErrorText> : null}
            </View>
          )}
        </Card>
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 12 },
  block: { gap: 6, paddingTop: 4 },
  small: { fontSize: 13 },
});
