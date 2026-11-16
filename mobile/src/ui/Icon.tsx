import type { ColorValue } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { useAppLocale } from '@/i18n/LocaleContext';
import { DIRECTIONAL, ICONS, type IconName, type IconShape } from './icons';

type Props = {
  name: IconName;
  size?: number;
  color: ColorValue;
  strokeWidth?: number;
  /** Fill colour for solid variants (e.g. a filled star); outline by default. */
  fill?: ColorValue;
};

/** Uniform line icon. Directional icons (chevrons, arrows) mirror themselves in RTL. */
export function Icon({ name, size = 24, color, strokeWidth = 2, fill }: Props) {
  const { isRTL } = useAppLocale();
  const flip = isRTL && DIRECTIONAL.has(name);
  const shapes: readonly IconShape[] = ICONS[name];
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={fill ?? 'none'}
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={flip ? { transform: [{ scaleX: -1 }] } : undefined}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {shapes.map((s, i) => {
        if ('d' in s) return <Path key={i} d={s.d} />;
        if ('circle' in s) return <Circle key={i} cx={s.circle[0]} cy={s.circle[1]} r={s.circle[2]} />;
        const [x, y, width, height, rx] = s.rect;
        return <Rect key={i} x={x} y={y} width={width} height={height} rx={rx} />;
      })}
    </Svg>
  );
}
