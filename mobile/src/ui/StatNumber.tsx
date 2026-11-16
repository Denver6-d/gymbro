import { StyleSheet, View } from 'react-native';
import { AppText } from './AppText';
import { space, useTheme } from './theme';

type Props = {
  /** Already formatted (Latin digits), e.g. "82.5" or "1:30". */
  value: string;
  unit?: string;
  label?: string;
  /** `md` for tiles that sit several to a row. */
  size?: 'md' | 'lg';
  /** Paint the number in the brand red. */
  accent?: boolean;
};

/** Big glanceable number with a small unit and a caption — for mid-workout reading. */
export function StatNumber({ value, unit, label, size = 'lg', accent = false }: Props) {
  const theme = useTheme();
  const big = size === 'lg';
  return (
    <View style={styles.wrap}>
      {label ? (
        // md tiles sit side by side: reserve two label lines so their numbers line up.
        <AppText variant="small" numberOfLines={2} style={!big && styles.mdLabel}>
          {label}
        </AppText>
      ) : null}
      <View style={styles.row}>
        <AppText
          variant={big ? 'display' : 'title'}
          // Long values (e.g. "12,450 kg") shrink to fit a narrow tile instead of wrapping.
          numberOfLines={1}
          adjustsFontSizeToFit
          style={[styles.number, { color: accent ? theme.primaryText : theme.text }, !big && styles.mdNumber]}
        >
          {value}
        </AppText>
        {unit ? (
          <AppText variant="label" style={{ color: theme.textMuted }}>
            {unit}
          </AppText>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 2 },
  row: { flexDirection: 'row', alignItems: 'baseline', gap: space.xs + 2 },
  number: { flexShrink: 1 },
  mdLabel: { minHeight: 40 },
  mdNumber: { fontVariant: ['tabular-nums'], fontWeight: '800' },
});
