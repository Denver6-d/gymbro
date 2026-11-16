import { StyleSheet, View } from 'react-native';
import { Stack, router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  ACTIVITY_LEVELS,
  displayMacros,
  NUTRITION_GOALS,
  PROTEIN_RANGE_G_PER_KG,
  roundCalories,
  roundGrams,
  waterLiters,
  type MissingField,
  type NutritionPrefs,
} from '@/domain/nutrition';
import { formatWeightValue } from '@/domain/sets';
import { KG_PER_LB } from '@/domain/units';
import { localeTag } from '@/i18n/format';
import { useAppLocale } from '@/i18n/LocaleContext';
import { useSettings } from '@/state/SettingsContext';
import { useNutrition } from '@/state/useNutrition';
import { AppText } from '@/ui/AppText';
import { ErrorText } from '@/ui/ErrorText';
import { Button } from '@/ui/Button';
import { Card } from '@/ui/Card';
import { Chip } from '@/ui/Chip';
import { IconLabel } from '@/ui/IconLabel';
import { Screen } from '@/ui/Screen';
import { useTheme } from '@/ui/theme';

function Row({ label, value, note }: { label: string; value: string; note?: string }) {
  const theme = useTheme();
  return (
    <View style={[styles.row, { borderColor: theme.border }]}>
      <View style={styles.flex}>
        <AppText>{label}</AppText>
        {note ? <AppText variant="muted" style={styles.small}>{note}</AppText> : null}
      </View>
      <AppText variant="title" style={styles.value}>{value}</AppText>
    </View>
  );
}

export default function NutritionScreen() {
  const { t } = useTranslation();
  const { language } = useAppLocale();
  const theme = useTheme();
  const { settings, update, saveStatus } = useSettings();
  const { input, result } = useNutrition();
  const unit = settings.weightUnit;
  const prefs = settings.nutrition;
  const num = (v: number) => new Intl.NumberFormat(localeTag(language)).format(v);
  const save = (patch: Partial<NutritionPrefs>) => update('nutrition', (cur) => ({ ...cur, ...patch }));
  const missing: MissingField[] = !result.ok && 'missing' in result ? result.missing : [];
  const dash = '—';

  /** Grams per kg of body weight — per lb when the user works in lb (display only, one unit per line). */
  const perBody = (gPerKg: number) =>
    unit === 'kg'
      ? t('nutrition.perKg', { value: gPerKg.toFixed(1) })
      : t('nutrition.perLb', { value: (gPerKg * KG_PER_LB).toFixed(2) });
  const [lo, hi] = PROTEIN_RANGE_G_PER_KG;
  const proteinRangeText =
    unit === 'kg'
      ? t('nutrition.rangePerKg', { min: lo.toFixed(1), max: hi.toFixed(1) })
      : t('nutrition.rangePerLb', { min: (lo * KG_PER_LB).toFixed(2), max: (hi * KG_PER_LB).toFixed(2) });
  const shown = result.ok ? displayMacros(result.value) : null;

  return (
    <>
      <Stack.Screen options={{ title: t('nutrition.title') }} />
      <Screen scroll>
        <Card>
          <IconLabel icon="user" variant="heading">{t('nutrition.yourData')}</IconLabel>
          <Row
            label={t('nutrition.weight')}
            value={input.weightKg === null ? dash : `${formatWeightValue(input.weightKg, unit)} ${unit}`}
          />
          <Row label={t('nutrition.height')} value={input.heightCm === null ? dash : t('profile.heightValue', { cm: input.heightCm })} />
          <Row label={t('nutrition.age')} value={input.age === null ? dash : num(input.age)} />
          <Row label={t('nutrition.sex')} value={input.sex === null ? dash : t(`profile.sexes.${input.sex}`)} />
          {missing.some((m) => m === 'weight' || m === 'height' || m === 'age' || m === 'sex') ? (
            <ErrorText>{t('nutrition.completeProfile')}</ErrorText>
          ) : null}
          <View style={styles.buttons}>
            <Button label={t('profile.edit')} variant="secondary" onPress={() => router.push('/profile')} />
          </View>
        </Card>

        <Card>
          <IconLabel icon="flame" variant="heading">{t('nutrition.activityTitle')}</IconLabel>
          {ACTIVITY_LEVELS.map((a) => (
            <View key={a} style={styles.choice}>
              <Chip label={t(`nutrition.activity.${a}`)} selected={prefs.activity === a} onPress={() => save({ activity: a })} />
              <AppText variant="muted" style={[styles.small, styles.flex]}>{t(`nutrition.activityHint.${a}`)}</AppText>
            </View>
          ))}
        </Card>

        {saveStatus === 'error' ? <ErrorText>{t('common.saveError')}</ErrorText> : null}

        <Card>
          <IconLabel icon="target" variant="heading">{t('nutrition.goalTitle')}</IconLabel>
          <View style={styles.wrap}>
            {NUTRITION_GOALS.map((g) => (
              <Chip key={g} label={t(`nutrition.goals.${g}`)} selected={prefs.goal === g} onPress={() => save({ goal: g })} />
            ))}
          </View>
          {prefs.goal ? <AppText variant="muted" style={styles.small}>{t(`nutrition.goalHint.${prefs.goal}`)}</AppText> : null}
        </Card>

        <Card>
          <IconLabel icon="food" variant="heading">{t('nutrition.resultTitle')}</IconLabel>
          {result.ok && shown ? (
            <>
              <View style={styles.hero}>
                <AppText style={[styles.kcal, { color: theme.primaryText }]}>{num(shown.calories)}</AppText>
                <AppText variant="muted">{t('nutrition.kcalPerDay')}</AppText>
              </View>
              {result.value.clampedToMinimum ? (
                <IconLabel icon="info" iconColor={theme.warning} iconSize={18}>
                  {t('nutrition.clamped', { min: num(roundCalories(result.value.minimumCalories)) })}
                </IconLabel>
              ) : null}
              {result.value.macrosAdjusted ? (
                <ErrorText>{t('nutrition.macrosAdjusted')}</ErrorText>
              ) : null}
              <Row
                label={t('nutrition.protein')}
                value={t('nutrition.grams', { g: num(shown.protein) })}
                note={t('nutrition.proteinRange', {
                  min: num(roundGrams(result.value.protein.min)),
                  max: num(roundGrams(result.value.protein.max)),
                  range: proteinRangeText,
                  per: perBody(result.value.protein.target / (input.weightKg as number)),
                })}
              />
              <Row label={t('nutrition.carbs')} value={t('nutrition.grams', { g: num(shown.carbs) })} note={t('nutrition.carbsNote')} />
              <Row label={t('nutrition.fat')} value={t('nutrition.grams', { g: num(shown.fat) })} note={t('nutrition.fatNote')} />
              <Row label={t('nutrition.fiber')} value={t('nutrition.grams', { g: num(roundGrams(result.value.fiber)) })} />
              <Row label={t('nutrition.water')} value={t('nutrition.liters', { l: waterLiters(result.value.waterMl) })} note={t('nutrition.waterNote')} />
              <AppText variant="muted" style={styles.small}>
                {t('nutrition.explain', {
                  bmr: num(roundCalories(result.value.bmr)),
                  tdee: num(roundCalories(result.value.tdee)),
                })}
              </AppText>
            </>
          ) : 'reason' in result ? (
            <ErrorText>{t('nutrition.under18')}</ErrorText>
          ) : (
            <AppText variant="muted">
              {t('nutrition.needs', { fields: missing.map((m) => t(`nutrition.fields.${m}`)).join(language === 'ar' ? '، ' : ', ') })}
            </AppText>
          )}
        </Card>

        <View style={[styles.disclaimer, { borderColor: theme.border, backgroundColor: theme.surface }]}>
          <IconLabel icon="info" variant="muted" iconColor={theme.warning} iconSize={18}>
            {t('nutrition.disclaimer')}
          </IconLabel>
        </View>
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 8 },
  flex: { flex: 1 },
  value: { fontWeight: '800', fontVariant: ['tabular-nums'] },
  small: { fontSize: 13 },
  buttons: { flexDirection: 'row' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  hero: { alignItems: 'center', gap: 0, paddingVertical: 8 },
  kcal: { fontSize: 52, lineHeight: 66, fontWeight: '800', fontVariant: ['tabular-nums'], textAlign: 'center' },
  disclaimer: { borderWidth: 1, borderRadius: 12, padding: 12 },
});
