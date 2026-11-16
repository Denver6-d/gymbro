import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Line, Polyline, Text as SvgText } from 'react-native-svg';
import Reanimated, { Easing, ReduceMotion, useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated';
import { axisBounds, nearestIndex } from '@/domain/exerciseProgress';
import { polylineLength } from '@/domain/heatmap';
import { AppText } from './AppText';
import { useTheme } from './theme';

export type ChartPoint = { startedAt: number; value: number };

const HEIGHT = 180;
const GUTTER = 48; // y-axis labels
const PAD_TOP = 10;
const PAD_BOTTOM = 10;
const PAD_END = 12;
const MARKER = 4; // radius → 8 px marker
/** The line draws itself in from the first session to the last (always left → right). */
const DRAW_MS = 450;

const AnimatedPolyline = Reanimated.createAnimatedComponent(Polyline);

/**
 * One-series time chart. Time runs left → right in both languages (the usual chart convention);
 * the y axis shows min / middle / max in display units. Tapping selects the nearest session.
 */
export function LineChart({
  points,
  formatY,
  formatX,
  selected,
  onSelect,
}: {
  points: ChartPoint[];
  /** Axis label for a value (already in display units). */
  formatY: (v: number) => string;
  formatX: (ms: number) => string;
  selected: number;
  onSelect: (index: number) => void;
}) {
  const theme = useTheme();
  const [width, setWidth] = useState(0);
  const plotW = Math.max(1, width - GUTTER - PAD_END);
  const plotH = HEIGHT - PAD_TOP - PAD_BOTTOM;
  const { min, max } = axisBounds(points.map((p) => p.value));
  const t0 = points.length ? points[0].startedAt : 0;
  const t1 = points.length ? points[points.length - 1].startedAt : 1;
  const span = t1 - t0;

  const x = (t: number) => GUTTER + (span > 0 ? ((t - t0) / span) * plotW : plotW / 2);
  const y = (v: number) => PAD_TOP + (1 - (v - min) / (max - min)) * plotH;
  const ticks = [max, (max + min) / 2, min];

  const onPress = (e: GestureResponderEvent) => {
    if (!points.length) return;
    const lx = e.nativeEvent.locationX;
    const t = span > 0 ? t0 + ((lx - GUTTER) / plotW) * span : t0;
    const i = nearestIndex(points, t);
    if (i >= 0) onSelect(i);
  };

  const sel = points[selected];

  // Draw-in: dash the line by its own length and slide the dash in when the data or size changes.
  // Keyed by the VALUES (callers often pass a fresh array each render, e.g. when a point is
  // tapped): selecting a session must not wipe and redraw the line.
  const signature = points.map((p) => `${p.startedAt}:${p.value}`).join('|');
  const xy = useMemo(
    () => points.map((p) => ({ x: x(p.startedAt), y: y(p.value) })),
    // x/y depend only on the values, the width and the axis bounds
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [signature, width, min, max],
  );
  const length = polylineLength(xy);
  const drawn = useSharedValue(0);
  useEffect(() => {
    drawn.value = 0;
    drawn.value = withTiming(1, { duration: DRAW_MS, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.System });
  }, [xy, drawn]);
  const lineProps = useAnimatedProps(() => ({ strokeDashoffset: length * (1 - drawn.value) }));

  return (
    <View style={styles.ltr}>
      <Pressable
        onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
        onPress={onPress}
        style={{ height: HEIGHT }}
        accessibilityRole="image"
      >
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
            {sel ? (
              <Line x1={x(sel.startedAt)} x2={x(sel.startedAt)} y1={PAD_TOP} y2={HEIGHT - PAD_BOTTOM} stroke={theme.textMuted} strokeWidth={1} strokeDasharray="3,3" />
            ) : null}
            {points.length > 1 ? (
              <AnimatedPolyline
                points={xy.map((p) => `${p.x},${p.y}`).join(' ')}
                strokeDasharray={`${length} ${length}`}
                animatedProps={lineProps}
                fill="none"
                stroke={theme.primary}
                strokeWidth={2}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            ) : null}
            {points.map((p, i) => (
              <Circle
                key={i}
                cx={x(p.startedAt)}
                cy={y(p.value)}
                r={i === selected ? MARKER + 2 : MARKER}
                fill={i === selected ? theme.primary : theme.surface}
                stroke={theme.primary}
                strokeWidth={2}
              />
            ))}
          </Svg>
        ) : null}
      </Pressable>
      {points.length ? (
        <View style={[styles.xAxis, { paddingLeft: GUTTER, paddingRight: PAD_END }]}>
          <AppText variant="muted" style={styles.xLabel}>{formatX(t0)}</AppText>
          {span > 0 ? <AppText variant="muted" style={styles.xLabel}>{formatX(t1)}</AppText> : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  ltr: { direction: 'ltr' },
  xAxis: { flexDirection: 'row', justifyContent: 'space-between' },
  xLabel: { fontSize: 12 },
});
