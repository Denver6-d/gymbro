import { useCallback, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Reanimated, {
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useTranslation } from 'react-i18next';
import type { ProgramDay } from '@/data';
import { useAppLocale } from '@/i18n/LocaleContext';
import {
  deleteSwipeAmount,
  dragTargetIndex,
  LONG_PRESS_MS,
  moveItem,
  SETTLE_MS,
  shiftFor,
  shouldDeleteOnRelease,
  slotOffset,
} from '../dragModel';
import { haptics } from '../haptics';
import { Icon } from '../Icon';
import { radius, useTheme } from '../theme';

/** Vertical space between rows (must match the layout below). */
const GAP = 10;
const settle = { duration: SETTLE_MS, reduceMotion: ReduceMotion.System } as const;
const springBack = { duration: SETTLE_MS + 80, dampingRatio: 0.9, reduceMotion: ReduceMotion.System } as const;

// Plain functions so worklets can hand them back to the JS thread.
const hapticSelect = () => haptics.select();
const hapticLift = () => haptics.tap();

type Shared = {
  heights: SharedValue<number[]>;
  active: SharedValue<number>;
  target: SharedValue<number>;
  dragY: SharedValue<number>;
};

function DayRow({
  day,
  index,
  shared,
  onHeight,
  onLift,
  onDrop,
  onDelete,
  children,
}: {
  day: ProgramDay;
  index: number;
  shared: Shared;
  onHeight: (index: number, h: number) => void;
  onLift: () => void;
  onDrop: (from: number, to: number) => void;
  onDelete: (day: ProgramDay) => void;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const { isRTL } = useAppLocale();
  const theme = useTheme();
  const { heights, active, target, dragY } = shared;
  const swipeX = useSharedValue(0);
  const [width, setWidth] = useState(0);
  const deleteThis = useCallback(() => onDelete(day), [onDelete, day]);

  // Long press, then drag up/down: the row lifts and the others make room.
  // `mine` = this gesture owns the drag (a second finger lifting another row while one is
  // still settling is ignored instead of hijacking the shared drag state).
  const mine = useSharedValue(false);
  const lift = Gesture.Pan()
    .activateAfterLongPress(LONG_PRESS_MS)
    .onStart(() => {
      if (active.value >= 0) {
        mine.value = false;
        return;
      }
      mine.value = true;
      active.value = index;
      target.value = index;
      dragY.value = 0;
      scheduleOnRN(hapticLift);
      scheduleOnRN(onLift);
    })
    .onUpdate((e) => {
      if (!mine.value) return;
      dragY.value = e.translationY;
      const to = dragTargetIndex(heights.value, index, e.translationY, GAP);
      if (to !== target.value) {
        target.value = to;
        scheduleOnRN(hapticSelect);
      }
    })
    .onEnd(() => {
      if (!mine.value) return;
      mine.value = false;
      const to = target.value;
      // Glide into the new slot, then save the order (only if the glide wasn't interrupted).
      dragY.value = withTiming(slotOffset(heights.value, index, to, GAP), settle, (finished) => {
        if (finished && active.value === index) scheduleOnRN(onDrop, index, to);
      });
    });

  // Swipe toward the START (left in LTR, right in RTL) to reveal delete at the end.
  const swipe = Gesture.Pan()
    .activeOffsetX([-16, 16])
    .failOffsetY([-12, 12])
    .onUpdate((e) => {
      const amount = deleteSwipeAmount(e.translationX, isRTL);
      swipeX.value = amount > 0 ? e.translationX : e.translationX * 0.15; // the wrong way barely moves
    })
    .onEnd((e) => {
      const amount = deleteSwipeAmount(e.translationX, isRTL);
      const velocity = deleteSwipeAmount(e.velocityX, isRTL);
      if (shouldDeleteOnRelease(amount, velocity, width)) {
        swipeX.value = withTiming(isRTL ? width : -width, settle, (finished) => {
          if (finished) scheduleOnRN(deleteThis);
        });
      } else {
        swipeX.value = withSpring(0, springBack);
      }
    });

  const gesture = Gesture.Race(lift, swipe);

  const rowStyle = useAnimatedStyle(() => {
    const a = active.value;
    if (a < 0) return { zIndex: 0, transform: [{ translateY: 0 }, { scale: 1 }] };
    if (a === index) return { zIndex: 10, transform: [{ translateY: dragY.value }, { scale: 1.03 }] };
    const shift = shiftFor(index, a, target.value, heights.value[a] ?? 0, GAP);
    return { zIndex: 0, transform: [{ translateY: withTiming(shift, settle) }, { scale: 1 }] };
  });
  const cardStyle = useAnimatedStyle(() => ({ transform: [{ translateX: swipeX.value }] }));
  const deleteLayerStyle = useAnimatedStyle(() => {
    const amount = isRTL ? swipeX.value : -swipeX.value;
    return { opacity: amount > 4 ? 1 : 0 };
  });

  return (
    <Reanimated.View
      style={rowStyle}
      onLayout={(e: LayoutChangeEvent) => {
        onHeight(index, e.nativeEvent.layout.height);
        setWidth(e.nativeEvent.layout.width);
      }}
      accessibilityActions={[{ name: 'delete', label: t('programs.days.swipeDelete') }]}
      onAccessibilityAction={(e) => {
        if (e.nativeEvent.actionName === 'delete') onDelete(day);
      }}
    >
      {/* Revealed behind the card while swiping: trash at the END edge (left in Arabic). */}
      <Reanimated.View style={[StyleSheet.absoluteFill, styles.deleteLayer, { backgroundColor: theme.danger }, deleteLayerStyle]}>
        <Icon name="trash" size={22} color="#FFFFFF" />
      </Reanimated.View>
      <GestureDetector gesture={gesture}>
        <Reanimated.View style={cardStyle} collapsable={false}>
          {children}
        </Reanimated.View>
      </GestureDetector>
    </Reanimated.View>
  );
}

/**
 * Program days with long-press drag to reorder and swipe to delete. The arrow buttons inside
 * each card stay as the accessible alternative. `renderCard(day, index)` draws the card.
 */
export function ReorderableDays({
  days,
  onReorder,
  onDelete,
  onDragChange,
  renderCard,
}: {
  days: ProgramDay[];
  onReorder: (order: string[]) => void;
  onDelete: (day: ProgramDay) => void;
  /** True while a row is lifted (disable the screen's scrolling meanwhile). */
  onDragChange: (dragging: boolean) => void;
  renderCard: (day: ProgramDay, index: number) => ReactNode;
}) {
  const heights = useSharedValue<number[]>([]);
  const active = useSharedValue(-1);
  const target = useSharedValue(-1);
  const dragY = useSharedValue(0);
  const shared: Shared = { heights, active, target, dragY };
  const sizes = useRef<number[]>([]);
  const resetAfterRender = useRef(false);

  const onHeight = useCallback(
    (i: number, h: number) => {
      sizes.current[i] = h;
      heights.value = sizes.current.slice(0, days.length);
    },
    [heights, days.length],
  );

  const reset = useCallback(() => {
    active.value = -1;
    target.value = -1;
    dragY.value = 0;
  }, [active, target, dragY]);

  // A removed LAST row fires no onLayout, so trim the heights to the rows that exist: otherwise
  // a drag could aim at a slot past the end and bounce back.
  useLayoutEffect(() => {
    if (sizes.current.length > days.length) {
      sizes.current.length = days.length;
      heights.value = sizes.current.slice();
    }
  }, [days.length, heights]);

  // After the new order has rendered, drop the drag offsets in the same frame (no jump back).
  useLayoutEffect(() => {
    if (resetAfterRender.current) {
      resetAfterRender.current = false;
      reset();
    }
  }, [days, reset]);

  const onLift = useCallback(() => onDragChange(true), [onDragChange]);
  const onDrop = useCallback(
    (from: number, to: number) => {
      onDragChange(false);
      if (from === to) {
        reset();
        return;
      }
      haptics.success();
      resetAfterRender.current = true;
      onReorder(moveItem(days.map((d) => d.id), from, to));
    },
    [days, onReorder, onDragChange, reset],
  );

  return (
    <View style={styles.list}>
      {days.map((d, i) => (
        <DayRow key={d.id} day={d} index={i} shared={shared} onHeight={onHeight} onLift={onLift} onDrop={onDrop} onDelete={onDelete}>
          {renderCard(d, i)}
        </DayRow>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: GAP },
  deleteLayer: { borderRadius: radius.md, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', paddingHorizontal: 22 },
});
