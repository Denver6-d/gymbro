import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { WeightUnit } from '@/data';
import type { RecordEvent } from '@/domain/records';
import { localeTag } from '@/i18n/format';
import { useAppLocale } from '@/i18n/LocaleContext';
import { AppText } from '../AppText';
import { IconLabel } from '../IconLabel';
import { recordImprovement, recordSet, recordValue } from '../recordText';
import { useTheme } from '../theme';

export type NamedRecords = { name: string; events: RecordEvent[] }[];

/** "New personal records" block for the workout summary (SPEC §7.8). Renders nothing if none. */
export function NewRecordsList({ records, unit }: { records: NamedRecords; unit: WeightUnit }) {
  const { t } = useTranslation();
  const { language } = useAppLocale();
  const theme = useTheme();
  if (records.length === 0) return null;
  const locale = localeTag(language);
  return (
    <View style={styles.wrap}>
      <IconLabel icon="trophy" variant="heading">
        {t('records.inWorkoutTitle')}
      </IconLabel>
      {records.map((r) => (
        <View key={r.name} style={[styles.exercise, { backgroundColor: theme.surfaceRaised, borderColor: theme.border }]}>
          <AppText variant="label">{r.name}</AppText>
          {r.events.map((e) => {
            const imp = recordImprovement(e, unit, locale);
            const set = e.type === 'weight' || e.type === 'sessionVolume' ? null : recordSet(e, unit);
            return (
              <View key={e.type} style={styles.event}>
                <AppText variant="small">{t(`records.types.${e.type}`)}</AppText>
                <AppText variant="heading" style={{ color: theme.primaryText }}>
                  {recordValue(e, unit, locale)}
                  {e.type === 'repsAtWeight' ? ` ${t('records.repsUnit')}` : ''}
                  {set ? <AppText variant="muted">{`  (${set})`}</AppText> : null}
                </AppText>
                {imp ? (
                  <AppText style={{ color: theme.success, fontSize: 13 }}>{t('records.previous', { value: imp.previous })}</AppText>
                ) : null}
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  exercise: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 8 },
  event: { gap: 0 },
});
