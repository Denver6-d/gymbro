import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { Program, ProgramDay } from '@/data';
import { isoToMs, programDateStatus, todayIso } from '@/domain/program';
import { dayPlanStats } from '@/domain/programPlan';
import type { TodaySuggestion } from '@/domain/todayPlan';
import { formatMediumDate } from '@/i18n/format';
import { useAppLocale } from '@/i18n/LocaleContext';
import { AppText } from './AppText';
import { Button } from './Button';
import { Card } from './Card';
import { Chip } from './Chip';
import { Icon } from './Icon';
import { IconLabel } from './IconLabel';
import { useTheme } from './theme';

/** "Today's workout" from the current program (SPEC §3.2), with quick starts for other days. */
export function TodayCard({
  program,
  suggestion,
  onStartDay,
  starting,
  showOtherDays = true,
}: {
  program: Program;
  suggestion: TodaySuggestion;
  onStartDay: (day: ProgramDay) => void;
  starting: boolean;
  showOtherDays?: boolean;
}) {
  const { t } = useTranslation();
  const { language } = useAppLocale();
  const theme = useTheme();
  const openProgram = () => router.push({ pathname: '/program/[id]', params: { id: program.id } });

  if (suggestion.status === 'noTraining') {
    return (
      <Card>
        <IconLabel icon="programs" iconColor={program.color} bold>
          {program.name}
        </IconLabel>
        <AppText variant="muted">{t('workout.today.noTraining')}</AppText>
        <View style={styles.row}>
          <Button label={t('workout.today.openProgram')} variant="secondary" onPress={openProgram} />
        </View>
      </Card>
    );
  }

  const day = suggestion.day;
  const s = dayPlanStats(day);
  const others = program.days.filter((d) => !d.isRest && d.id !== day.id);
  const dateStatus = programDateStatus(program, todayIso());
  const dateOf = (iso: string) => formatMediumDate(isoToMs(iso), language);

  return (
    <Card accent={suggestion.status === 'train'}>
      <IconLabel icon="dumbbell" variant="small" iconColor={theme.primary} iconSize={16}>
        {t('workout.today.title')}
      </IconLabel>
      {/* Programme colours are for marks only: dark ones are unreadable as text on black. */}
      <IconLabel icon="programs" iconColor={program.color} bold>
        {program.name}
      </IconLabel>
      {dateStatus === 'notStarted' && program.startDate ? (
        <AppText style={{ color: theme.textMuted }}>{t('workout.today.notStarted', { date: dateOf(program.startDate) })}</AppText>
      ) : null}
      {dateStatus === 'ended' && program.endDate ? (
        <AppText style={{ color: theme.danger }}>{t('workout.today.ended', { date: dateOf(program.endDate) })}</AppText>
      ) : null}
      {suggestion.status === 'rest' ? (
        <>
          <AppText variant="heading">{t('workout.today.rest', { day: suggestion.restDay.name })}</AppText>
          <AppText variant="muted">{t('workout.today.restBody')}</AppText>
          <AppText>{t('workout.today.next', { day: day.name })}</AppText>
        </>
      ) : suggestion.status === 'doneToday' ? (
        <>
          <AppText style={{ color: theme.success, fontWeight: '700' }}>
            {t('workout.today.doneToday', { day: suggestion.lastDay.name })}
          </AppText>
          <AppText>{t('workout.today.next', { day: day.name })}</AppText>
        </>
      ) : (
        <AppText variant="titleLg">{day.name}</AppText>
      )}
      {s.exercises > 0 ? (
        <>
          <AppText variant="muted">{s.muscles.map((m) => t(`muscles.${m}`)).join(' · ')}</AppText>
          <AppText variant="muted">{t('workout.today.dayInfo', { exercises: s.exercises, sets: s.sets })}</AppText>
        </>
      ) : (
        <AppText variant="muted">{t('programs.days.noExercises')}</AppText>
      )}
      <View style={styles.row}>
        <Button
          label={starting ? t('workout.starting') : t('workout.today.startDay', { day: day.name })}
          variant={suggestion.status === 'train' ? 'primary' : 'secondary'}
          size={suggestion.status === 'train' ? 'lg' : 'md'}
          icon={
            starting ? undefined : (
              <Icon
                name="play"
                size={18}
                color={suggestion.status === 'train' ? theme.onPrimary : theme.text}
                fill={suggestion.status === 'train' ? theme.onPrimary : theme.text}
              />
            )
          }
          disabled={starting}
          onPress={() => onStartDay(day)}
        />
      </View>
      {showOtherDays && others.length > 0 ? (
        <>
          <AppText variant="muted">{t('workout.today.otherDays')}</AppText>
          <View style={styles.wrapRow}>
            {others.map((d) => (
              <Chip key={d.id} label={d.name} selected={false} onPress={() => !starting && onStartDay(d)} />
            ))}
          </View>
        </>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  row: { flexDirection: 'row' },
});
