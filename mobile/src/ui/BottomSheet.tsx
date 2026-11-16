import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Keyboard, Modal, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Reanimated, { ReduceMotion, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useAppLocale } from '@/i18n/LocaleContext';
import { AppText } from './AppText';
import { haptics } from './haptics';
import { Icon } from './Icon';
import { backdropFor, dragOffset, SHEET_CLOSE_MS, SHEET_OPEN_MS, shouldCloseSheet } from './sheetModel';
import { radius, space, TOUCH, useTheme } from './theme';

/** Share of the screen height the sheet takes. */
const SHEET_RATIO = 0.9;
const OPEN_SPRING = { duration: SHEET_OPEN_MS, dampingRatio: 0.9, reduceMotion: ReduceMotion.System } as const;

/**
 * Bottom sheet: springs up from the bottom over a dimmed backdrop. Closes by dragging the
 * handle/header down, tapping the backdrop, the close button, or Android back.
 * Only the header area is draggable, so the content (lists) scrolls normally.
 * "Reduce motion" on: it appears and disappears without sliding.
 */
export function BottomSheet({
  visible,
  onClose,
  title,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { direction } = useAppLocale();
  const insets = useSafeAreaInsets();
  const { height: windowH } = useWindowDimensions();
  const sheetH = Math.round(windowH * SHEET_RATIO);
  // Stays mounted while the closing slide plays, then unmounts.
  const [mounted, setMounted] = useState(visible);
  // New content on every opening (no leftover selection/search or "adding…" state).
  const [openCount, setOpenCount] = useState(0);
  const offset = useSharedValue(sheetH);
  /** UI-thread copy of `visible`: gestures ignore touches once a close was requested. */
  const isOpen = useSharedValue(visible);
  const visibleRef = useRef(visible);
  visibleRef.current = visible;
  const wasMounted = useRef(false);

  useEffect(() => {
    isOpen.value = visible;
    if (visible) {
      setMounted(true);
      setOpenCount((n) => n + 1);
    }
  }, [visible, isOpen]);

  /** End of the closing slide: unmount, unless it was asked to open again meanwhile. */
  const closeFinished = useCallback(() => {
    if (!visibleRef.current) setMounted(false);
  }, []);

  const slideClosed = useCallback(() => {
    offset.value = withTiming(sheetH, { duration: SHEET_CLOSE_MS, reduceMotion: ReduceMotion.System }, (done) => {
      if (done) scheduleOnRN(closeFinished);
    });
  }, [offset, sheetH, closeFinished]);

  useEffect(() => {
    if (!mounted) {
      wasMounted.current = false;
      return;
    }
    if (visible) {
      // A fresh mount always starts fully below the screen (the height may have changed since).
      if (!wasMounted.current) offset.value = sheetH;
      wasMounted.current = true;
      offset.value = withSpring(0, OPEN_SPRING); // also takes over a closing slide in progress
    } else {
      slideClosed();
    }
  }, [visible, mounted, sheetH, offset, slideClosed]);

  // Keep the bottom of the sheet (e.g. a confirm button) above the keyboard.
  const [keyboard, setKeyboard] = useState(0);
  useEffect(() => {
    if (!mounted) return;
    const show = Keyboard.addListener('keyboardDidShow', (e) => setKeyboard(e.endCoordinates.height));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboard(0));
    return () => {
      show.remove();
      hide.remove();
      setKeyboard(0);
    };
  }, [mounted]);

  // Dragging works only while open. A drag that was in progress when a close was requested
  // (e.g. the picker finished adding) must not cancel the closing slide or spring it back open.
  const drag = Gesture.Pan()
    .enabled(visible)
    .onUpdate((e) => {
      if (!isOpen.value) return;
      offset.value = dragOffset(e.translationY);
    })
    .onEnd((e) => {
      if (!isOpen.value) {
        scheduleOnRN(slideClosed);
        return;
      }
      if (shouldCloseSheet(e.translationY, e.velocityY, sheetH)) scheduleOnRN(onClose);
      else offset.value = withSpring(0, OPEN_SPRING);
    });

  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: offset.value }] }));
  const backdropStyle = useAnimatedStyle(() => ({ opacity: backdropFor(offset.value, sheetH) }));

  if (!mounted) return null;
  return (
    <Modal visible transparent animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      {/* A Modal is its own native window: it needs its own gesture root and the app's direction. */}
      <GestureHandlerRootView style={[styles.fill, { direction }]}>
        <Reanimated.View style={[StyleSheet.absoluteFill, styles.backdrop, backdropStyle]}>
          <Pressable style={styles.fill} onPress={onClose} accessibilityRole="button" accessibilityLabel={t('common.close')} />
        </Reanimated.View>
        <Reanimated.View
          accessibilityViewIsModal
          style={[
            styles.sheet,
            { height: sheetH, backgroundColor: theme.bg, borderColor: theme.border, paddingBottom: Math.max(insets.bottom, keyboard) },
            sheetStyle,
          ]}
        >
          <GestureDetector gesture={drag}>
            <View style={styles.header} collapsable={false}>
              <View style={[styles.handle, { backgroundColor: theme.border }]} />
              <View style={styles.titleRow}>
                <AppText variant="heading" accessibilityRole="header" style={styles.flex}>
                  {title}
                </AppText>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('common.close')}
                  hitSlop={8}
                  onPress={() => {
                    haptics.tap();
                    onClose();
                  }}
                  style={({ pressed }) => [styles.close, { backgroundColor: pressed ? theme.border : theme.surfaceRaised }]}
                >
                  <Icon name="close" size={20} color={theme.text} />
                </Pressable>
              </View>
            </View>
          </GestureDetector>
          <View key={openCount} style={styles.fill}>
            {children}
          </View>
        </Reanimated.View>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  flex: { flex: 1 },
  backdrop: { backgroundColor: '#000' },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: radius.lg + 4,
    borderTopRightRadius: radius.lg + 4,
    borderWidth: 1,
    borderBottomWidth: 0,
    overflow: 'hidden',
  },
  header: { paddingTop: space.sm, paddingHorizontal: space.lg, paddingBottom: space.sm, gap: space.sm },
  handle: { alignSelf: 'center', width: 44, height: 5, borderRadius: radius.pill },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  close: { width: TOUCH - 8, height: TOUCH - 8, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
});
