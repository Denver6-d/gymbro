import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { WeightUnit } from '@/data';
import { RECORD_TYPES, type RecordEvent, type RecordsResult } from '@/domain/records';
import { formatWeightValue } from '@/domain/sets';
import { formatMediumDate, localeTag } from '@/i18n/format';
import { useAppLocale } from '@/i18n/LocaleContext';
import { AppText } from './AppText';
import { Button } from './Button';
import { Card } from './Card';
import { IconLabel } from './IconLabel';
import { recordImprovement, recordSet, recordValue } from './recordText';
import { useTheme } from './theme';

/** One record: value, the set that made it, date, previous value and improvement. */
export function RecordRow({ e, unit, title }: { e: RecordEvent; unit: WeightUnit; title?: string }) {
  const { t } = useTranslation();
  const { language } = useAppLocale();
  const theme = useTheme();
  const locale = localeTag(language);
  const imp = recordImprovement(e, unit, locale);
  const setText = recordSet(e, unit);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push({ pathname: '/history/[id]', params: { id: e.workoutId } })}
      style={({ pressed }) => [styles.row, { borderTopColor: theme.border, opacity: pressed ? 0.6 : 1 }]}
    >
      {title ? <AppText variant="muted" style={{ fontSize: 13 }}>{title}</AppText> : null}
      <AppText variant="heading">
        {recordValue(e, unit, locale)}
        {e.type !== 'weight' && e.type !== 'repsAtWeight' && setText ? (
          <AppText variant="muted">{`  (${setText})`}</AppText>
        ) : null}
        {e.type === 'weight' && e.reps !== null ? <AppText variant="muted">{`  × ${e.reps}`}</AppText> : null}
      </AppText>
      <AppText variant="muted" style={{ fontSize: 13 }}>
        {formatMediumDate(e.startedAt, language)} · {e.workoutName}
      </AppText>
      {imp ? (
        <AppText style={{ fontSize: 13, color: theme.success }}>
          {t('records.previous', { value: imp.previous })}
          {'  '}
          {imp.percent !== null ? t('records.improvement', { diff: imp.diff, percent: imp.percent }) : imp.diff}
        </AppText>
      ) : (
        <AppText variant="muted" style={{ fontSize: 13 }}>{t('records.firstRecord')}</AppText>
      )}
    </Pressable>
  );
}

export function RecordsCard({ records, unit, exerciseId }: { records: RecordsResult; unit: WeightUnit; exerciseId: string }) {
  const { t } = useTranslation();
  // Bodyweight-only exercises have no weight-based records, only "reps at a weight".
  const anyRecord = RECORD_TYPES.some((k) => records.current[k]) || records.repsAtWeight.length > 0;
  return (
    <Card>
      <IconLabel icon="trophy" variant="heading">
        {t('records.title')}
      </IconLabel>
      {!anyRecord ? (
        <AppText variant="muted">{t('records.none')}</AppText>
      ) : (
        <>
          {RECORD_TYPES.map((k) => {
            const e = records.current[k];
            return e ? <RecordRow key={k} e={e} unit={unit} title={t(`records.types.${k}`)} /> : null;
          })}
          {records.current.e1rm ? (
            <AppText variant="muted" style={{ fontSize: 12 }}>{t('records.estimatedNote')}</AppText>
          ) : null}
          {records.repsAtWeight.length > 0 ? (
            <View style={{ gap: 2 }}>
              <AppText variant="muted" style={{ fontSize: 13 }}>{t('records.types.repsAtWeight')}</AppText>
              {records.repsAtWeight.slice(0, 6).map((e) => (
                <AppText key={e.weightKg}>
                  {formatWeightValue(e.weightKg as number, unit)} {unit}: {t('records.repsLine', { reps: e.value })}
                </AppText>
              ))}
            </View>
          ) : null}
          <AppText variant="muted" style={{ fontSize: 12 }}>{t('records.rulesNote')}</AppText>
          <View style={styles.btnRow}>
            <Button
              label={t('records.showHistory')}
              variant="secondary"
              onPress={() => router.push({ pathname: '/exercise/records', params: { id: exerciseId } })}
            />
          </View>
        </>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { borderTopWidth: StyleSheet.hairlineWidth, paddingVertical: 8, gap: 2 },
  btnRow: { flexDirection: 'row' },
});
