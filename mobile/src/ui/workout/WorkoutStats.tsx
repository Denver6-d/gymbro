import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { WorkoutSummary } from '@/domain/volume';
import { formatVolume } from '@/domain/units';
import { formatDuration } from '@/domain/workoutTime';
import { localeTag } from '@/i18n/format';
import { useAppLocale } from '@/i18n/LocaleContext';
import { useSettings } from '@/state/SettingsContext';
import { AppText } from '../AppText';
import { StatNumber } from '../StatNumber';
import { useTheme } from '../theme';

function Stat({ label, value, note, accent }: { label: string; value: string; note?: string; accent?: boolean }) {
  const theme = useTheme();
  return (
    <View style={[styles.stat, { backgroundColor: theme.surfaceRaised, borderColor: theme.border }]}>
      <StatNumber size="md" label={label} value={value} accent={accent} />
      {note ? <AppText variant="muted" style={{ fontSize: 12 }}>{note}</AppText> : null}
    </View>
  );
}

/** 2×2 grid of workout stats (duration, exercises, completed sets, working volume) + the volume rule. */
export function WorkoutStats({ s }: { s: WorkoutSummary }) {
  const { t } = useTranslation();
  const { language } = useAppLocale();
  const { settings } = useSettings();
  return (
    <>
      <View style={styles.grid}>
        <Stat label={t('workout.summary.duration')} value={formatDuration(s.durationMs)} accent />
        <Stat label={t('workout.summary.exercises')} value={String(s.exercisesDone)} />
      </View>
      <View style={styles.grid}>
        <Stat
          label={t('workout.summary.completedSets')}
          value={String(s.completedSets)}
          note={s.completedWarmupSets ? t('workout.summary.warmupNote', { count: s.completedWarmupSets }) : undefined}
        />
        <Stat
          label={t('workout.summary.volume')}
          value={formatVolume(s.volumeKg, settings.weightUnit, localeTag(language))}
          accent
        />
      </View>
      <AppText variant="muted" style={{ fontSize: 13 }}>{t('workout.summary.volumeHint')}</AppText>
    </>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', gap: 10 },
  stat: { flex: 1, borderWidth: 1, borderRadius: 12, padding: 12, gap: 2 },
});
