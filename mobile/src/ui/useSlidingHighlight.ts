import { useCallback, useEffect, useState } from 'react';
import type { LayoutChangeEvent } from 'react-native';
import { Easing, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { highlightBox, SLIDE_MS, type ItemBox } from './slidingModel';

const timing = { duration: SLIDE_MS, easing: Easing.out(Easing.cubic), reduceMotion: ReduceMotion.System } as const;

/**
 * Shared engine for sliding highlights. Give each item `onItemLayout(key)`; put `style` on an
 * absolutely positioned view with `left: 0` inside an LTR layer that covers the row.
 * The first placement snaps (no slide in from nowhere); later changes slide; deselecting fades out.
 */
export function useSlidingHighlight(selected: string | null) {
  const [layouts, setLayouts] = useState<Record<string, ItemBox>>({});
  const x = useSharedValue(0);
  const width = useSharedValue(0);
  const opacity = useSharedValue(0);

  const onItemLayout = useCallback(
    (key: string) => (e: LayoutChangeEvent) => {
      const { x: ix, width: iw } = e.nativeEvent.layout;
      setLayouts((l) => (l[key]?.x === ix && l[key]?.width === iw ? l : { ...l, [key]: { x: ix, width: iw } }));
    },
    [],
  );

  useEffect(() => {
    const box = highlightBox(layouts, selected);
    if (!box) {
      opacity.value = withTiming(0, timing);
      return;
    }
    if (width.value === 0) {
      x.value = box.x;
      width.value = box.width;
    } else {
      x.value = withTiming(box.x, timing);
      width.value = withTiming(box.width, timing);
    }
    opacity.value = withTiming(1, timing);
  }, [layouts, selected, x, width, opacity]);

  const style = useAnimatedStyle(() => ({ width: width.value, opacity: opacity.value, transform: [{ translateX: x.value }] }));
  return { onItemLayout, style };
}
