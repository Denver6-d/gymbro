import { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../FontText';
import { useTranslation } from 'react-i18next';
import type { LastPerformance, WeightUnit, WorkoutExercise, WorkoutSet } from '@/data';
import { exerciseName } from '@/domain/exerciseSearch';
import { formatRepRange } from '@/domain/programPlan';
import { formatWeightValue, setLabels } from '@/domain/sets';
import { formatDuration } from '@/domain/workoutTime';
import { formatShortDate } from '@/i18n/format';
import { useAppLocale } from '@/i18n/LocaleContext';
import { useActiveWorkout } from '@/state/ActiveWorkoutContext';
import { AppText } from '../AppText';
import { Button } from '../Button';
import { Card } from '../Card';
import { Icon } from '../Icon';
import { IconLabel } from '../IconLabel';
import type { IconName } from '../icons';
import { useTheme } from '../theme';
import { SetRow } from './SetRow';

const UNDO_MS = 6000;

function formatPerf(s: { weightKg: number | null; reps: number | null }, unit: WeightUnit): string {
  return `${s.weightKg === null ? '–' : formatWeightValue(s.weightKg, unit)}×${s.reps ?? '–'}`;
}

type Props = {
  exercise: WorkoutExercise;
  index: number;
  isLast: boolean;
  unit: WeightUnit;
  last: LastPerformance | undefined;
};

export function ExerciseCard({ exercise: we, index, isLast, unit, last }: Props) {
  const { t } = useTranslation();
  const { language } = useAppLocale();
  const theme = useTheme();
  const { addSet, updateSet, deleteSet, restoreSet, moveExercise, removeExercise, newRecords } = useActiveWorkout();
  const records = newRecords[we.exerciseId];

  const confirmRemove = () => {
    if (we.sets.length === 0) return removeExercise(we.id); // nothing to lose: no confirmation
    Alert.alert(t('workout.removeTitle'), t('workout.removeBody'), [
      { text: t('workout.cancel'), style: 'cancel' },
      { text: t('workout.remove'), style: 'destructive', onPress: () => removeExercise(we.id) },
    ]);
  };

  const iconBtn = (icon: IconName, label: string, onPress: () => void, disabled = false) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [
        styles.icon,
        { borderColor: theme.border, opacity: disabled ? 0.3 : pressed ? 0.6 : 1 },
      ]}
    >
      <Icon name={icon} size={20} color={icon === 'close' ? theme.danger : theme.text} />
    </Pressable>
  );
  const [deleted, setDeleted] = useState<WorkoutSet | null>(null);

  useEffect(() => {
    if (!deleted) return;
    const timer = setTimeout(() => setDeleted(null), UNDO_MS);
    return () => clearTimeout(timer);
  }, [deleted]);

  const labels = setLabels(we.sets);

  return (
    <Card compact>
      <View style={styles.headRow}>
        <AppText variant="heading" style={{ flex: 1 }}>
          {index + 1}. {exerciseName(we, language)}
        </AppText>
        {iconBtn('chevronUp', t('workout.moveUp'), () => moveExercise(we.id, -1), index === 0)}
        {iconBtn('chevronDown', t('workout.moveDown'), () => moveExercise(we.id, 1), isLast)}
        {iconBtn('close', t('workout.removeExercise'), confirmRemove)}
      </View>
      <View>
        <AppText variant="muted">
          {t(`muscles.${we.primaryMuscle}`)} · {t(`equipment.${we.equipment}`)}
        </AppText>
        {we.targetSets !== null ? (
          <AppText style={{ color: theme.primaryText, fontWeight: '600' }}>
            {t('workout.target', { sets: we.targetSets, reps: formatRepRange(we.repMin, we.repMax) || '–' })}
            {we.targetWeightKg !== null
              ? t('workout.targetWeight', { weight: `${formatWeightValue(we.targetWeightKg, unit)} ${unit}` })
              : ''}
            {'  ·  '}
            {t('workout.setsProgress', {
              done: we.sets.filter((s) => s.isCompleted && s.setType !== 'warmup').length,
              planned: we.targetSets,
            })}
          </AppText>
        ) : null}
        {we.restSeconds !== null ? (
          <AppText variant="muted" style={{ fontSize: 13 }}>
            {t('workout.rest.forExercise', { time: formatDuration(we.restSeconds * 1000) })}
          </AppText>
        ) : null}
      </View>

      {records ? (
        <IconLabel icon="trophy" iconColor={theme.warning} color={theme.warning} bold>
          {t('records.badge', { types: records.map((e) => t(`records.types.${e.type}`)).join(' · ') })}
        </IconLabel>
      ) : null}

      <AppText variant="muted" style={{ fontSize: 13 }}>
        {last
          ?`${t('workout.sets.lastTime', { date: formatShortDate(last.startedAt, language) })} ${last.sets
              .map((s) => formatPerf(s, unit))
              .join(' · ')} ${unit}`
          : t('workout.sets.firstTime')}
      </AppText>

      {we.sets.length > 0 ? (
        <View>
          {we.sets.map((s, i) => (
            <SetRow
              key={s.id}
              set={s}
              label={labels[i]}
              previous={last?.sets[i] ? formatPerf(last.sets[i], unit) : null}
              unit={unit}
              onUpdate={updateSet}
              onDelete={(id) => setDeleted(deleteSet(id))}
            />
          ))}
          <AppText variant="muted" style={{ fontSize: 12, marginTop: 4 }}>
            {t('workout.sets.typeHint')}
          </AppText>
        </View>
      ) : null}

      {deleted ? (
        <View style={[styles.undo, { backgroundColor: theme.bg, borderColor: theme.border }]}>
          <AppText style={{ flex: 1 }}>{t('workout.sets.setDeleted')}</AppText>
          <Pressable
            onPress={() => {
              restoreSet(deleted);
              setDeleted(null);
            }}
            style={styles.undoBtn}
            hitSlop={6}
          >
            <Text style={{ color: theme.primaryText, fontWeight: '700', fontSize: 16 }}>{t('workout.sets.undo')}</Text>
          </Pressable>
        </View>
      ) : null}

      <View style={styles.row}>
        <Button label={t('workout.sets.addSet')} variant="secondary" onPress={() => addSet(we.id)} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  headRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  icon: { width: 36, height: 36, borderRadius: 8, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  undo: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, minHeight: 44 },
  undoBtn: { paddingHorizontal: 8, height: 40, justifyContent: 'center' },
});
