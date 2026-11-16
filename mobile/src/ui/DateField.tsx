import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from './FontText';
import { useTranslation } from 'react-i18next';
import { addDays, addMonths, isoToMs, todayIso } from '@/domain/program';
import { formatLongDate } from '@/i18n/format';
import { useAppLocale } from '@/i18n/LocaleContext';
import { AppText } from './AppText';
import { useTheme } from './theme';

/**
 * Calendar-date picker built from buttons (no native date-picker package needed).
 * Value is a local "YYYY-MM-DD" date.
 */
export function DateField({ label, value, onChange }: { label: string; value: string; onChange: (iso: string) => void }) {
  const { t } = useTranslation();
  const { language } = useAppLocale();
  const theme = useTheme();

  const btn = (text: string, next: string, a11y: string) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y}
      onPress={() => onChange(next)}
      style={({ pressed }) => [styles.btn, { borderColor: theme.border, backgroundColor: theme.surface, opacity: pressed ? 0.6 : 1 }]}
    >
      <Text style={{ color: theme.text, fontWeight: '600', fontSize: 14 }}>{text}</Text>
    </Pressable>
  );

  return (
    <View style={styles.wrap}>
      <AppText variant="muted">{label}</AppText>
      <View style={[styles.value, { borderColor: theme.border, backgroundColor: theme.surface }]}>
        <AppText variant="heading">{formatLongDate(isoToMs(value), language)}</AppText>
      </View>
      <View style={styles.row}>
        {btn(t('programs.form.monthMinus'), addMonths(value, -1), t('programs.form.monthMinus'))}
        {btn(t('programs.form.dayMinus'), addDays(value, -1), t('programs.form.dayMinus'))}
        {btn(t('programs.form.today'), todayIso(), t('programs.form.today'))}
        {btn(t('programs.form.dayPlus'), addDays(value, 1), t('programs.form.dayPlus'))}
        {btn(t('programs.form.monthPlus'), addMonths(value, 1), t('programs.form.monthPlus'))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  value: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, minHeight: 48, justifyContent: 'center' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  btn: { minHeight: 44, minWidth: 56, paddingHorizontal: 10, borderRadius: 10, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
