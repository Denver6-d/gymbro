import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import Reanimated, { ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withTiming, Easing } from 'react-native-reanimated';
import { macroShares } from '@/domain/nutrition';
import { localeTag } from '@/i18n/format';
import { useAppLocale } from '@/i18n/LocaleContext';
import { AppText } from './AppText';
import { radius, space, useTheme } from './theme';
import { STAGGER_MS } from './motion';

const GROW_MS = 450;

/** One bar that grows from the start edge (right in Arabic) to its share of the track. */
function Bar({ share, color, index }: { share: number; color: string; index: number }) {
  const theme = useTheme();
  const [trackW, setTrackW] = useState(0);
  const width = useSharedValue(0);
  useEffect(() => {
    if (trackW === 0) return;
    width.value = withDelay(
      index * STAGGER_MS,
      withTiming(share * trackW, { duration: GROW_MS, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.System }),
    );
  }, [share, trackW, index, width]);
  const fill = useAnimatedStyle(() => ({ width: width.value }));
  return (
    // A row track: its first child sits at the start edge, so the fill grows in reading direction.
    <View onLayout={(e) => setTrackW(e.nativeEvent.layout.width)} style={[styles.track, { backgroundColor: theme.surfaceRaised }]}>
      <Reanimated.View style={[styles.fill, { backgroundColor: color }, fill]} />
    </View>
  );
}

/** Protein / carbs / fat in grams, each with a bar showing its share of the day's calories. */
export function MacroBars({ protein, carbs, fat }: { protein: number; carbs: number; fat: number }) {
  const { t } = useTranslation();
  const { language } = useAppLocale();
  const theme = useTheme();
  const shares = macroShares({ protein, carbs, fat });
  const num = (v: number) => new Intl.NumberFormat(localeTag(language)).format(v);
  const rows = [
    { key: 'protein', label: t('nutrition.protein'), grams: protein, share: shares.protein, color: theme.primary },
    { key: 'carbs', label: t('nutrition.carbs'), grams: carbs, share: shares.carbs, color: theme.primaryText },
    { key: 'fat', label: t('nutrition.fat'), grams: fat, share: shares.fat, color: theme.textMuted },
  ];
  return (
    <View style={styles.wrap}>
      {rows.map((r, i) => (
        // Read out as part of the card around it (its accessibilityLabel lists the grams).
        <View key={r.key} style={styles.row}>
          <View style={styles.labels}>
            <AppText variant="small" style={styles.flex}>{r.label}</AppText>
            <AppText variant="label">{t('nutrition.grams', { g: num(r.grams) })}</AppText>
          </View>
          <Bar share={r.share} color={r.color} index={i} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.sm },
  row: { gap: space.xs },
  labels: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  flex: { flex: 1 },
  track: { height: 8, borderRadius: radius.pill, overflow: 'hidden', flexDirection: 'row' },
  fill: { height: 8, borderRadius: radius.pill },
});
