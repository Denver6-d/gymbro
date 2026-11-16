import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { WeightUnit } from '@/data';
import type { Dashboard, ExerciseRecord } from '@/domain/dashboard';
import { exerciseName } from '@/domain/exerciseSearch';
import { formatVolume } from '@/domain/units';
import { formatLongDate, formatShortDate, localeTag } from '@/i18n/format';
import { useAppLocale } from '@/i18n/LocaleContext';
import { useActiveWorkout } from '@/state/ActiveWorkoutContext';
import { useSettings } from '@/state/SettingsContext';
import { useDashboard } from '@/state/useDashboard';
import { useTodayPlan } from '@/state/useTodayPlan';
import { useNutrition } from '@/state/useNutrition';
import { displayMacros } from '@/domain/nutrition';
import { ActiveWorkoutBanner } from '@/ui/ActiveWorkoutBanner';
import { AppText } from '@/ui/AppText';
import { Avatar } from '@/ui/Avatar';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { HistoryCard } from '@/ui/HistoryCard';
import { Icon } from '@/ui/Icon';
import { IconLabel } from '@/ui/IconLabel';
import type { IconName } from '@/ui/icons';
import { StatNumber } from '@/ui/StatNumber';
import { recordImprovement, recordValue } from '@/ui/recordText';
import { ErrorState } from '@/ui/StatusViews';
import { HomeSkeleton } from '@/ui/Skeleton';
import { AnimatedNumber } from '@/ui/AnimatedNumber';
import { MacroBars } from '@/ui/MacroBars';
import { Appear } from '@/ui/motion';
import { haptics } from '@/ui/haptics';
import { TodayCard } from '@/ui/TodayCard';
import { useTheme } from '@/ui/theme';
import { WeekChart } from '@/ui/WeekChart';
import { useTourActive, useTourPress, useTourTarget } from '@/ui/tour/Tour';

type T = ReturnType<typeof useTranslation>['t'];

/** "3 h 20 min" / "45 min". */
function hoursMinutes(ms: number, t: T): string {
  const totalMin = Math.round(ms / 60_000);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return h > 0 ? t('dashboard.hoursMinutes', { h, m }) : t('dashboard.minutes', { m });
}

function greetingKey(hour: number) {
  if (hour >= 5 && hour < 12) return 'dashboard.greetMorning';
  if (hour >= 12 && hour < 18) return 'dashboard.greetAfternoon';
  return 'dashboard.greetEvening';
}

function Welcome({ dashboard, programName }: { dashboard: Dashboard | null; programName: string | null }) {
  const { t } = useTranslation();
  const { language } = useAppLocale();
  const theme = useTheme();
  const { name, photoFile } = useSettings().settings.profile;
  const now = Date.now();
  let lastLine: string | null = null;
  if (dashboard?.last) {
    const d = dashboard.daysSinceLast ?? 0;
    const when =
      d <= 0 ? t('dashboard.today') : d === 1 ? t('dashboard.yesterday') : formatShortDate(dashboard.last.startedAt, language);
    lastLine = t('dashboard.lastWorkout', { name: dashboard.last.name, when });
  } else if (dashboard) {
    lastLine = t('dashboard.noWorkoutsYet');
  }
  return (
    <View style={styles.welcome}>
      <View style={styles.greetRow}>
        {photoFile || name ? <Avatar photoFile={photoFile} name={name} size={44} /> : null}
        <AppText variant="titleLg" style={styles.flex}>
          {name ? t(`${greetingKey(new Date(now).getHours())}Name`, { name }) : t(greetingKey(new Date(now).getHours()))}
        </AppText>
      </View>
      <AppText variant="muted">{formatLongDate(now, language)}</AppText>
      {programName ? (
        <IconLabel icon="programs" color={theme.primaryText} bold>
          {programName}
        </IconLabel>
      ) : null}
      {lastLine ? <AppText>{lastLine}</AppText> : null}
    </View>
  );
}

function SectionError({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <Card>
      <AppText variant="muted">{t('workout.today.title')}</AppText>
      <AppText>{t('dashboard.todayError')}</AppText>
      <View style={styles.buttons}>
        <Button label={t('common.retry')} variant="secondary" onPress={onRetry} />
      </View>
    </Card>
  );
}

function TodaySection({ today, reloadToday }: { today: ReturnType<typeof useTodayPlan>['state']; reloadToday: () => void }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { state: active, startFromDay, reload: reloadActive } = useActiveWorkout();
  const [starting, setStarting] = useState(false);
  const [failed, setFailed] = useState(false);
  const freeRef = useTourTarget('home-free-workout', { whileFocused: true });
  const notifyTour = useTourPress('home-free-workout');

  // Never offer "start" before we know whether a workout is already in progress.
  if (active.status === 'loading' || today.status === 'loading') return null;
  if (active.status === 'error') return <Appear index={1}><SectionError onRetry={reloadActive} /></Appear>;
  if (active.workout) {
    return (
      <Appear index={1}>
      <Card accent>
        <IconLabel icon="dumbbell" variant="small" iconSize={16}>
          {t('workout.today.title')}
        </IconLabel>
        <AppText variant="title">{t('dashboard.inProgress', { name: active.workout.name })}</AppText>
        <ActiveWorkoutBanner inset={false} />
      </Card>
      </Appear>
    );
  }
  if (today.status === 'error') return <Appear index={1}><SectionError onRetry={reloadToday} /></Appear>;

  if (!today.program || !today.suggestion) {
    return (
      <Appear index={1}>
      <Card>
        <IconLabel icon="programs" variant="heading">{t('workout.today.noProgram')}</IconLabel>
        <AppText variant="muted">{t('workout.today.noProgramBody')}</AppText>
        <View style={styles.buttons}>
          <Button
            label={t('workout.today.openPrograms')}
            variant="secondary"
            icon={<Icon name="programs" size={18} color={theme.text} />}
            onPress={() => router.navigate('/programs')}
          />
          <View ref={freeRef} collapsable={false} style={styles.grow}>
            <Button
              label={t('dashboard.freeWorkout')}
              variant="secondary"
              onPress={() => {
                if (notifyTour()) return; // during the tour: only advance it
                router.navigate('/workout');
              }}
            />
          </View>
        </View>
      </Card>
      </Appear>
    );
  }

  const program = today.program;
  return (
    <Appear index={1} style={styles.stack}>
      <TodayCard
        program={program}
        suggestion={today.suggestion}
        starting={starting}
        showOtherDays={false}
        onStartDay={async (day) => {
          if (starting) return;
          setStarting(true);
          setFailed(false);
          const ok = await startFromDay(program, day);
          setStarting(false);
          if (ok) router.navigate('/workout');
          else setFailed(true);
        }}
      />
      {failed ? <AppText style={{ color: theme.danger, textAlign: 'center' }}>{t('workout.startFailed')}</AppText> : null}
    </Appear>
  );
}

/** Compact daily-needs summary; the full breakdown is on the nutrition screen. */
function NutritionCard() {
  const { t } = useTranslation();
  const { language } = useAppLocale();
  const theme = useTheme();
  const { result } = useNutrition();
  const shown = result.ok ? displayMacros(result.value) : null; // same numbers as the nutrition screen
  const num = (v: number) => new Intl.NumberFormat(localeTag(language)).format(v);
  const open = () => router.push('/nutrition');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        shown
          ? `${t('nutrition.cardTitle')}: ${t('nutrition.cardKcal', { kcal: num(shown.calories) })}. ` +
            t('nutrition.cardMacros', { p: num(shown.protein), c: num(shown.carbs), f: num(shown.fat) })
          : undefined
      }
      onPress={() => {
        haptics.tap();
        open();
      }}
      style={({ pressed }) => [styles.nutrition, { backgroundColor: theme.surface, borderColor: theme.border, opacity: pressed ? 0.7 : 1 }]}
    >
      <IconLabel icon="food" variant="heading">
        {t('nutrition.cardTitle')}
      </IconLabel>
      {shown ? (
        <>
          <AnimatedNumber
            value={shown.calories}
            render={(v) => (
              <AppText variant="title" style={{ color: theme.primaryText }}>
                {t('nutrition.cardKcal', { kcal: num(Math.round(v)) })}
              </AppText>
            )}
          />
          <MacroBars protein={shown.protein} carbs={shown.carbs} fat={shown.fat} />
        </>
      ) : (
        <AppText variant="muted">{'reason' in result ? t('nutrition.under18') : t('nutrition.cardSetup')}</AppText>
      )}
    </Pressable>
  );
}

function WeekSection({ dashboard }: { dashboard: Dashboard }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const goal = useSettings().settings.notifications.weeklyGoal;
  const w = dashboard.week;
  return (
    <Card>
      <SectionTitle icon="calendar">{t('dashboard.weekTitle')}</SectionTitle>
      {goal !== null ? (
        <IconLabel
          icon={w.workouts >= goal ? 'check' : 'target'}
          iconColor={w.workouts >= goal ? theme.success : theme.primary}
          color={w.workouts >= goal ? theme.success : theme.text}
          bold
        >
          {t('dashboard.goalProgress', { done: Math.min(w.workouts, goal), goal })}
        </IconLabel>
      ) : null}
      <WeekChart days={w.days} />
      {w.workouts > 0 ? (
        <>
          <AppText>
            {t('dashboard.weekLine', { workouts: w.workouts, time: hoursMinutes(w.durationMs, t) })}
          </AppText>
          <AppText variant="muted">{t('dashboard.weekDetail', { exercises: w.exercises, sets: w.completedSets })}</AppText>
        </>
      ) : (
        <AppText variant="muted">{t('dashboard.weekEmpty')}</AppText>
      )}
      <AppText variant="muted">{t('dashboard.weekDays', { training: w.trainingDays, rest: w.restDays })}</AppText>
    </Card>
  );
}

function StatTile({ label, value, note, accent }: { label: string; value: string; note?: string; accent?: boolean }) {
  const theme = useTheme();
  return (
    <View style={[styles.tile, { backgroundColor: theme.surfaceRaised, borderColor: theme.border }]}>
      <StatNumber size="md" label={label} value={value} accent={accent} />
      {note ? <AppText variant="muted" style={{ fontSize: 12 }}>{note}</AppText> : null}
    </View>
  );
}

/** Section heading with a red icon, used for every block on the dashboard. */
function SectionTitle({ icon, children }: { icon: IconName; children: string }) {
  return (
    <IconLabel icon={icon} variant="heading">
      {children}
    </IconLabel>
  );
}

function StatsSection({ dashboard, unit }: { dashboard: Dashboard; unit: WeightUnit }) {
  const { t } = useTranslation();
  const { language } = useAppLocale();
  const theme = useTheme();
  const s = dashboard.stats;
  const locale = localeTag(language);
  return (
    <Card>
      <SectionTitle icon="chart">{t('dashboard.statsTitle')}</SectionTitle>
      <View style={styles.grid}>
        <StatTile label={t('dashboard.stats.workouts')} value={new Intl.NumberFormat(locale).format(s.workouts)} accent />
        <StatTile
          label={t('dashboard.stats.streak')}
          value={new Intl.NumberFormat(locale).format(s.streakWeeks)}
          note={t('dashboard.stats.streakNote')}
          accent
        />
        <StatTile label={t('dashboard.stats.volume')} value={formatVolume(s.volumeKg, unit, locale)} />
        <StatTile label={t('dashboard.stats.time')} value={hoursMinutes(s.durationMs, t)} />
        <StatTile label={t('dashboard.stats.records')} value={new Intl.NumberFormat(locale).format(s.records)} />
        <StatTile
          label={t('dashboard.stats.topMuscle')}
          value={s.topMuscle ? t(`muscles.${s.topMuscle.muscle}`) : '—'}
          note={s.topMuscle ? t('dashboard.stats.topMuscleNote', { sets: s.topMuscle.sets }) : undefined}
        />
      </View>
      <View style={styles.buttons}>
        <Button
          label={t('dashboard.openAnalytics')}
          variant="secondary"
          icon={<Icon name="chart" size={20} color={theme.primary} />}
          onPress={() => router.push('/analytics')}
        />
      </View>
      <View style={styles.buttons}>
        <Button
          label={t('dashboard.openMuscles')}
          variant="secondary"
          icon={<Icon name="body" size={20} color={theme.primary} />}
          onPress={() => router.push('/muscles')}
        />
      </View>
    </Card>
  );
}

function RecordHighlight({ r, unit }: { r: ExerciseRecord; unit: WeightUnit }) {
  const { t } = useTranslation();
  const { language } = useAppLocale();
  const theme = useTheme();
  const locale = localeTag(language);
  const imp = recordImprovement(r.event, unit, locale);
  const value = recordValue(r.event, unit, locale) + (r.event.type === 'repsAtWeight' ? ` ${t('records.repsUnit')}` : '');
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: r.exerciseId } })}
      style={({ pressed }) => [
        styles.highlight,
        { backgroundColor: pressed ? theme.border : theme.surfaceRaised, borderColor: theme.border },
      ]}
    >
      <IconLabel icon="trophy" bold>
        {exerciseName(r, language)}
      </IconLabel>
      <AppText variant="muted">
        {t(`records.types.${r.event.type}`)}: {value}
        {imp ? `  ${t('records.improvement', { diff: imp.diff, percent: imp.percent ?? 0 })}` : ''}
      </AppText>
    </Pressable>
  );
}

const MAX_RECORD_HIGHLIGHTS = 3;

function HighlightsSection({ dashboard, unit }: { dashboard: Dashboard; unit: WeightUnit }) {
  const { t } = useTranslation();
  const { language } = useAppLocale();
  const theme = useTheme();
  const locale = localeTag(language);
  const records = dashboard.recentRecords.slice(0, MAX_RECORD_HIGHLIGHTS);
  const trend = dashboard.volumeTrend;
  const streak = dashboard.stats.streakWeeks;
  const any = records.length > 0 || trend !== null || streak >= 2;
  return (
    <Card>
      <SectionTitle icon="star">{t('dashboard.highlightsTitle')}</SectionTitle>
      {records.map((r) => (
        <RecordHighlight key={`${r.exerciseId}-${r.event.workoutId}`} r={r} unit={unit} />
      ))}
      {dashboard.recentRecords.length > MAX_RECORD_HIGHLIGHTS ? (
        <AppText variant="muted">
          {t('dashboard.moreRecords', { count: dashboard.recentRecords.length - MAX_RECORD_HIGHLIGHTS })}
        </AppText>
      ) : null}
      {trend ? (
        <View style={[styles.highlight, { backgroundColor: theme.surfaceRaised, borderColor: theme.border }]}>
          <IconLabel icon="trendingUp" iconColor={theme.success} bold>
            {t('dashboard.volumeUp', { percent: trend.percent })}
          </IconLabel>
          <AppText variant="muted">
            {t('dashboard.volumeUpDetail', {
              current: formatVolume(trend.currentKg, unit, locale),
              previous: formatVolume(trend.previousKg, unit, locale),
            })}
          </AppText>
        </View>
      ) : null}
      {streak >= 2 ? (
        <View style={[styles.highlight, { backgroundColor: theme.surfaceRaised, borderColor: theme.border }]}>
          <IconLabel icon="flame" bold>
            {t('dashboard.streakHighlight', { count: streak })}
          </IconLabel>
        </View>
      ) : null}
      {!any ? <AppText variant="muted">{t('dashboard.noHighlights')}</AppText> : null}
    </Card>
  );
}

export default function DashboardScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const { settings } = useSettings();
  const { state, reload } = useDashboard();
  const { state: today, reload: reloadToday } = useTodayPlan();
  const programName = today.status === 'ready' ? today.program?.name ?? null : null;
  // Tour: start from the top and keep still, so the highlighted button is never under the header.
  const tourActive = useTourActive();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  useEffect(() => {
    if (tourActive) scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [tourActive]);

  if (state.status === 'loading') return <HomeSkeleton />;
  if (state.status === 'error') return <ErrorState onRetry={reload} />;
  const { dashboard, recent, total } = state;

  return (
    <ScrollView ref={scrollRef} scrollEnabled={!tourActive} style={{ backgroundColor: theme.bg }} contentContainerStyle={styles.content}>
      <Appear index={0}>
        <Welcome dashboard={dashboard} programName={programName} />
      </Appear>
      <TodaySection today={today} reloadToday={reloadToday} />
      <Appear index={2}>
        <NutritionCard />
      </Appear>
      {total === 0 ? (
        <Appear index={3}>
          <Card>
            <SectionTitle icon="dumbbell">{t('dashboard.firstTitle')}</SectionTitle>
            <AppText variant="muted">{t('dashboard.firstBody')}</AppText>
          </Card>
        </Appear>
      ) : (
        <>
          <Appear index={3}>
            <WeekSection dashboard={dashboard} />
          </Appear>
          <Appear index={4}>
            <HighlightsSection dashboard={dashboard} unit={settings.weightUnit} />
          </Appear>
          <Appear index={5}>
            <StatsSection dashboard={dashboard} unit={settings.weightUnit} />
          </Appear>
          <View style={styles.sectionHead}>
            <SectionTitle icon="history">{t('dashboard.recentTitle')}</SectionTitle>
          </View>
          {recent.map((item) => (
            <HistoryCard key={item.workout.id} item={item} unit={settings.weightUnit} />
          ))}
          {total > recent.length ? (
            <View style={styles.buttons}>
              <Button label={t('dashboard.allHistory', { count: total })} variant="secondary" onPress={() => router.navigate('/history')} />
            </View>
          ) : null}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 12, gap: 12, paddingBottom: 32 },
  welcome: { paddingHorizontal: 4, paddingTop: 4, gap: 2 },
  greetRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  nutrition: { borderWidth: 1, borderRadius: 16, padding: 16, gap: 6 },
  flex: { flex: 1 },
  buttons: { flexDirection: 'row', gap: 8 },
  grow: { flexGrow: 1, flexDirection: 'row' },
  stack: { gap: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: { flexBasis: '47%', flexGrow: 1, borderWidth: 1, borderRadius: 12, padding: 12, gap: 2 },
  highlight: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 4 },
  sectionHead: { paddingHorizontal: 4, paddingTop: 8 },
});
