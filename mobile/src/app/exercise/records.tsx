import { ScrollView, StyleSheet } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { RECORD_TYPES } from '@/domain/records';
import { useSettings } from '@/state/SettingsContext';
import { useExerciseStats } from '@/state/useWorkoutHistory';
import { AppText } from '@/ui/AppText';
import { Card } from '@/ui/Card';
import { EmptyState } from '@/ui/EmptyState';
import { RecordRow } from '@/ui/RecordsCard';
import { ErrorState, LoadingState } from '@/ui/StatusViews';
import { useTheme } from '@/ui/theme';

/** Every time each record was set for one exercise, newest first (SPEC §10.3). */
export default function ExerciseRecordsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const theme = useTheme();
  const { settings } = useSettings();
  const { state, reload } = useExerciseStats(id);

  const header = <Stack.Screen options={{ title: t('records.historyTitle') }} />;
  if (state.status === 'loading') return <>{header}<LoadingState /></>;
  if (state.status === 'error') return <>{header}<ErrorState onRetry={reload} /></>;
  if (state.records.history.length === 0) return <>{header}<EmptyState icon="trophy" title={t('records.historyEmpty')} /></>;

  return (
    <>
      {header}
      <ScrollView style={{ backgroundColor: theme.bg }} contentContainerStyle={styles.content}>
        {[...RECORD_TYPES, 'repsAtWeight' as const].map((type) => {
          const events = state.records.history.filter((e) => e.type === type).reverse();
          if (events.length === 0) return null;
          return (
            <Card key={type}>
              <AppText variant="heading">{t(`records.types.${type}`)}</AppText>
              {events.map((e, i) => (
                <RecordRow key={`${e.workoutId}-${i}`} e={e} unit={settings.weightUnit} />
              ))}
            </Card>
          );
        })}
        <AppText variant="muted" style={{ fontSize: 12 }}>{t('records.rulesNote')}</AppText>
        <AppText variant="muted" style={{ fontSize: 12 }}>{t('records.estimatedNote')}</AppText>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  content: { padding: 12, gap: 10, paddingBottom: 32 },
});
