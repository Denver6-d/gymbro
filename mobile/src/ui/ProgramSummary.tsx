import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { Program } from '@/data';
import { isoToMs, programCycle } from '@/domain/program';
import { formatMediumDate } from '@/i18n/format';
import { useAppLocale } from '@/i18n/LocaleContext';
import { AppText } from './AppText';

/** Cycle + date lines shared by the program list card and the program detail screen. */
export function ProgramSummary({ program: p }: { program: Program }) {
  const { t } = useTranslation();
  const { language } = useAppLocale();
  const c = programCycle(p);
  const d = (iso: string) => formatMediumDate(isoToMs(iso), language);
  const dates = p.startDate
    ? p.endDate
      ? t('programs.range', { start: d(p.startDate), end: d(p.endDate) })
      : t('programs.from', { start: d(p.startDate) })
    : null;
  return (
    <View style={{ gap: 2 }}>
      <AppText variant="muted">
        {c.cycleDays === 0
          ? t('programs.noDays')
          : t('programs.cycle', { days: c.cycleDays, training: c.trainingDays, rest: c.restDays })}
      </AppText>
      {dates ? <AppText variant="muted">{dates}</AppText> : null}
    </View>
  );
}
