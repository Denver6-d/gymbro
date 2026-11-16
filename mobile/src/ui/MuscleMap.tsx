import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import type { Muscle } from '@/domain/catalog';
import { HEAT_LEVELS } from '@/domain/muscles';
import { AppText } from './AppText';
import { useTheme } from './theme';

/**
 * A simple, original front/back body drawing (SPEC §11.2). Each muscle shape is filled by
 * training level; tapping a shape selects that muscle. Both halves of a muscle share one entry.
 */

const W = 200;
const H = 375;

type Shape =
  | { kind: 'ellipse'; cx: number; cy: number; rx: number; ry: number; rot?: number; mirror?: boolean }
  | { kind: 'circle'; cx: number; cy: number; r: number; mirror?: boolean }
  | { kind: 'rect'; x: number; y: number; w: number; h: number; r: number }
  | { kind: 'path'; d: string };

type Part = { muscle: Muscle | null; shape: Shape };

// Neutral silhouette shared by both views.
const BODY: Part[] = [
  { muscle: null, shape: { kind: 'circle', cx: 100, cy: 30, r: 20 } },
  { muscle: null, shape: { kind: 'rect', x: 92, y: 46, w: 16, h: 18, r: 4 } },
  { muscle: null, shape: { kind: 'path', d: 'M64 70 Q100 62 136 70 L141 112 L133 178 Q100 190 67 178 L59 112 Z' } },
  { muscle: null, shape: { kind: 'circle', cx: 37, cy: 202, r: 7, mirror: true } },
  { muscle: null, shape: { kind: 'circle', cx: 87, cy: 283, r: 8, mirror: true } },
  { muscle: null, shape: { kind: 'ellipse', cx: 86, cy: 360, rx: 11, ry: 6, mirror: true } },
];

const ARMS = (upper: Muscle): Part[] => [
  { muscle: 'shoulders', shape: { kind: 'ellipse', cx: 60, cy: 82, rx: 14, ry: 13, mirror: true } },
  { muscle: upper, shape: { kind: 'ellipse', cx: 51, cy: 122, rx: 9, ry: 21, rot: 10, mirror: true } },
  { muscle: 'forearms', shape: { kind: 'ellipse', cx: 43, cy: 168, rx: 8, ry: 23, rot: 12, mirror: true } },
];

const FRONT: Part[] = [
  ...BODY,
  ...ARMS('biceps'),
  { muscle: 'chest', shape: { kind: 'ellipse', cx: 82, cy: 100, rx: 18, ry: 14, mirror: true } },
  { muscle: 'abs', shape: { kind: 'rect', x: 86, y: 118, w: 28, h: 58, r: 8 } },
  { muscle: 'quads', shape: { kind: 'ellipse', cx: 85, cy: 236, rx: 14, ry: 38, rot: 4, mirror: true } },
  { muscle: 'calves', shape: { kind: 'ellipse', cx: 86, cy: 322, rx: 9, ry: 27, mirror: true } },
];

const BACK: Part[] = [
  ...BODY,
  ...ARMS('triceps'),
  { muscle: 'back', shape: { kind: 'path', d: 'M76 68 L124 68 L134 98 L121 160 L79 160 L66 98 Z' } },
  { muscle: 'glutes', shape: { kind: 'ellipse', cx: 87, cy: 190, rx: 14, ry: 15, mirror: true } },
  { muscle: 'hamstrings', shape: { kind: 'ellipse', cx: 86, cy: 242, rx: 13, ry: 34, mirror: true } },
  { muscle: 'calves', shape: { kind: 'ellipse', cx: 86, cy: 320, rx: 11, ry: 27, mirror: true } },
];

/**
 * Sequential single-hue ramp in the brand red: light → deep in light mode, dim → bright in
 * dark mode, so "more training" always reads as "more red". Level 4 is the brand primary.
 */
const RAMP_LIGHT = ['#FAD4D5', '#F4A3A6', '#EA6066', '#D0161E', '#8E0E13'];
const RAMP_DARK = ['#3A1416', '#6B1A1E', '#A51D23', '#E01E26', '#FF6B70'];
/** Neutral body and "not trained" greys matched to the theme surfaces. */
const BODY_FILL = { dark: '#232328', light: '#E9E9EC' };
const UNTRAINED = { dark: '#34343B', light: '#CDCDD3' };

function render(part: Part, key: string, fill: string, stroke: string, onPress?: () => void) {
  const s = part.shape;
  const common = { fill, stroke, strokeWidth: 1.5, onPress };
  const out = [];
  if (s.kind === 'ellipse') {
    const one = (cx: number, rot: number, k: string) => (
      <Ellipse key={k} cx={cx} cy={s.cy} rx={s.rx} ry={s.ry} transform={rot ? `rotate(${rot} ${cx} ${s.cy})` : undefined} {...common} />
    );
    out.push(one(s.cx, s.rot ?? 0, `${key}a`));
    if (s.mirror) out.push(one(W - s.cx, -(s.rot ?? 0), `${key}b`));
  } else if (s.kind === 'circle') {
    out.push(<Circle key={`${key}a`} cx={s.cx} cy={s.cy} r={s.r} {...common} />);
    if (s.mirror) out.push(<Circle key={`${key}b`} cx={W - s.cx} cy={s.cy} r={s.r} {...common} />);
  } else if (s.kind === 'rect') {
    out.push(<Rect key={key} x={s.x} y={s.y} width={s.w} height={s.h} rx={s.r} {...common} />);
  } else {
    out.push(<Path key={key} d={s.d} strokeLinejoin="round" {...common} />);
  }
  return out;
}

export function MuscleMap({
  levels,
  selected,
  onSelect,
}: {
  /** 0 = not trained, 1…HEAT_LEVELS = more training. */
  levels: Partial<Record<Muscle, number>>;
  selected: Muscle | null;
  onSelect: (m: Muscle) => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const ramp = theme.dark ? RAMP_DARK : RAMP_LIGHT;
  const body = theme.dark ? BODY_FILL.dark : BODY_FILL.light;
  const untrained = theme.dark ? UNTRAINED.dark : UNTRAINED.light;
  // Both figures share one column width (flex: 1 each).
  const [width, setWidth] = useState(0);

  const figure = (parts: Part[], label: string) => (
    <View style={styles.figure} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <AppText variant="muted" style={styles.caption}>{label}</AppText>
      <Svg width={width} height={(width * H) / W} viewBox={`0 0 ${W} ${H}`}>
        <G>
          {parts.flatMap((p, i) => {
            if (!p.muscle) return render(p, `n${i}`, body, body);
            const m = p.muscle;
            const level = levels[m] ?? 0;
            const fill = level > 0 ? ramp[level - 1] : untrained;
            const stroke = m === selected ? theme.text : theme.surface;
            return render(p, `m${i}`, fill, stroke, () => onSelect(m));
          })}
        </G>
      </Svg>
    </View>
  );

  return (
    <View style={styles.wrap}>
      {/* Body drawings are not mirrored for RTL: front/back order follows the reading direction. */}
      <View style={styles.row}>
        {figure(FRONT, t('muscleStats.front'))}
        {figure(BACK, t('muscleStats.back'))}
      </View>
      <View style={styles.legend}>
        <View style={[styles.swatch, { backgroundColor: untrained }]} />
        <AppText variant="muted" style={styles.small}>{t('muscleStats.legendNone')}</AppText>
        <AppText variant="muted" style={[styles.small, styles.gapStart]}>{t('muscleStats.legendLess')}</AppText>
        {Array.from({ length: HEAT_LEVELS }, (_, i) => (
          <View key={i} style={[styles.swatch, { backgroundColor: ramp[i] }]} />
        ))}
        <AppText variant="muted" style={styles.small}>{t('muscleStats.legendMore')}</AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  row: { flexDirection: 'row', gap: 8 },
  figure: { flex: 1, alignItems: 'center', gap: 4 },
  caption: { fontSize: 13, fontWeight: '600' },
  legend: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 4, justifyContent: 'center' },
  swatch: { width: 16, height: 12, borderRadius: 3 },
  small: { fontSize: 12 },
  gapStart: { marginStart: 10 },
});
