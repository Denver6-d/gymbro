import { useState } from 'react';
import { Pressable, StyleSheet, View, type GestureResponderEvent } from 'react-native';
import Svg, { Line, Rect, Text as SvgText } from 'react-native-svg';
import { AppText } from './AppText';
import { useTheme } from './theme';

export type Bar = { value: number; /** Drawn faded: a period that is not finished yet. */ partial?: boolean };

const HEIGHT = 170;
const GUTTER = 48;
const PAD_TOP = 10;
const PAD_END = 8;
const GAP = 4;

/**
 * Bars over time, oldest on the left in both languages; zero-based y axis (bars must start at 0).
 * Tapping selects a bar.
 */
export function BarChart({
  bars,
  formatY,
  firstLabel,
  lastLabel,
  selected,
  onSelect,
}: {
  bars: Bar[];
  formatY: (v: number) => string;
  firstLabel: string;
  lastLabel: string;
  selected: number;
  onSelect: (i: number) => void;
}) {
  const theme = useTheme();
  const [width, setWidth] = useState(0);
  const plotW = Math.max(1, width - GUTTER - PAD_END);
  const plotH = HEIGHT - PAD_TOP;
  const realMax = Math.max(...bars.map((b) => b.value), 0);
  const max = realMax || 1;
  const slot = plotW / Math.max(1, bars.length);
  const barW = Math.max(2, slot - GAP);
  const y = (v: number) => PAD_TOP + (1 - v / max) * plotH;
  // All zero → only the baseline is labelled (no made-up "1" at the top).
  const ticks = realMax > 0 ? [max, max / 2, 0] : [0];

  const onPress = (e: GestureResponderEvent) => {
    const i = Math.floor((e.nativeEvent.locationX - GUTTER) / slot);
    if (i >= 0 && i < bars.length) onSelect(i);
  };

  return (
    <View style={styles.ltr}>
      <Pressable onLayout={(e) => setWidth(e.nativeEvent.layout.width)} onPress={onPress} style={{ height: HEIGHT }} accessibilityRole="image">
        {width > 0 ? (
          <Svg width={width} height={HEIGHT}>
            {ticks.map((v, i) => (
              <Line key={`g${i}`} x1={GUTTER} x2={width - PAD_END} y1={y(v)} y2={y(v)} stroke={theme.border} strokeWidth={1} />
            ))}
            {ticks.map((v, i) => (
              <SvgText key={`l${i}`} x={GUTTER - 6} y={y(v) + 4} fontSize={11} fill={theme.textMuted} textAnchor="end">
                {formatY(v)}
              </SvgText>
            ))}
            {selected >= 0 && selected < bars.length && bars[selected].value <= 0 ? (
              // An empty selected period: a short marker on the baseline so the selection is visible.
              <Line
                x1={GUTTER + selected * slot + GAP / 2}
                x2={GUTTER + selected * slot + GAP / 2 + barW}
                y1={HEIGHT - 1}
                y2={HEIGHT - 1}
                stroke={theme.text}
                strokeWidth={2}
              />
            ) : null}
            {bars.map((b, i) => {
              if (b.value <= 0) return null;
              const top = y(b.value);
              const isSel = i === selected;
              // The unfinished period stays faded even when selected; selection is an outline.
              return (
                <Rect
                  key={i}
                  x={GUTTER + i * slot + GAP / 2}
                  y={top}
                  width={barW}
                  height={HEIGHT - top}
                  rx={Math.min(4, barW / 2)}
                  fill={theme.primary}
                  fillOpacity={b.partial ? 0.35 : 0.75}
                  stroke={isSel ? theme.text : 'none'}
                  strokeWidth={isSel ? 2 : 0}
                />
              );
            })}
          </Svg>
        ) : null}
      </Pressable>
      <View style={[styles.xAxis, { paddingLeft: GUTTER, paddingRight: PAD_END }]}>
        <AppText variant="muted" style={styles.xLabel}>{firstLabel}</AppText>
        <AppText variant="muted" style={styles.xLabel}>{lastLabel}</AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  ltr: { direction: 'ltr' },
  xAxis: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: 4 },
  xLabel: { fontSize: 12 },
});
