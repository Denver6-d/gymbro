import { Pressable, type ColorValue, type PressableProps } from 'react-native';
import { TAB_TOUR_KEYS, type TourTargetKey } from '@/ui/tour/steps';
import { useTourPress, useTourTarget } from '@/ui/tour/Tour';
import { router, Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fontFamily, withFont } from '@/ui/fonts';
import { haptics } from '@/ui/haptics';
import { Icon } from '@/ui/Icon';
import type { IconName } from '@/ui/icons';
import { TOUCH, useTheme } from '@/ui/theme';

/** Height of the tab bar's own content (icons + labels), without the system navigation bar. */
const TAB_BAR_HEIGHT = 64;

function tabIcon(name: IconName) {
  return ({ color, focused }: { color: ColorValue; focused: boolean }) => (
    <Icon name={name} color={color} size={24} strokeWidth={focused ? 2.4 : 1.8} />
  );
}

type TabButtonProps = PressableProps & { href?: string; pressOpacity?: number; hoverEffect?: unknown };

/**
 * The tab bar's own button, plus a tour target. Same props as the default button; the two
 * web-only extras are dropped so they never reach the native view.
 *
 * Registered WITHOUT a focus condition: every tab item sits in its own route's navigation
 * context, so "while focused" would register only the open tab (that was why the tour used to
 * skip the Workout/Library/Programs/History steps). All five register on every screen.
 */
function TourTabButton({ tourId, href: _href, pressOpacity: _po, hoverEffect: _he, onPress, ...rest }: TabButtonProps & { tourId: TourTargetKey }) {
  const ref = useTourTarget(tourId);
  const notifyTour = useTourPress(tourId);
  return (
    <Pressable
      {...rest}
      ref={ref}
      collapsable={false}
      onPress={(e) => {
        // During the tour a tap only advances it: no tab switch.
        haptics.select();
        if (notifyTour()) return;
        onPress?.(e);
      }}
    />
  );
}

/** Tour key derived from the tab's route name. */
const tabButton = (route: keyof typeof TAB_TOUR_KEYS) => (props: TabButtonProps) => (
  <TourTabButton tourId={TAB_TOUR_KEYS[route]} {...props} />
);


/** Five tabs fit a phone; settings is a regular screen opened from Home's header. */
function SettingsButton() {
  const { t } = useTranslation();
  const theme = useTheme();
  const ref = useTourTarget('settings-button', { whileFocused: true });
  const notifyTour = useTourPress('settings-button');
  return (
    <Pressable
      ref={ref}
      collapsable={false}
      accessibilityRole="button"
      accessibilityLabel={t('tabs.settings')}
      hitSlop={8}
      onPress={() => {
        if (notifyTour()) return; // during the tour: only advance it
        router.push('/settings');
      }}
      style={({ pressed }) => ({ width: TOUCH, height: TOUCH, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.5 : 1 })}
    >
      <Icon name="settings" color={theme.text} size={24} />
    </Pressable>
  );
}

export default function TabLayout() {
  const { t } = useTranslation();
  const theme = useTheme();
  // Android draws edge to edge (SDK 58): the bar pads itself by the system navigation bar's
  // height, so a fixed height must include it or icons and labels get squeezed.
  const insets = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: theme.primary,
        tabBarInactiveTintColor: theme.textMuted,
        tabBarStyle: { backgroundColor: theme.surface, borderTopColor: theme.border, height: TAB_BAR_HEIGHT + insets.bottom },
        tabBarLabelStyle: withFont({ fontSize: 12, fontWeight: '700' }),
        headerStyle: { backgroundColor: theme.bg },
        headerShadowVisible: false,
        headerTintColor: theme.text,
        headerTitleStyle: { fontSize: 22, ...(fontFamily('800') ? { fontFamily: fontFamily('800') } : { fontWeight: '800' }) },
        sceneStyle: { backgroundColor: theme.bg },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t('tabs.home'),
          tabBarIcon: tabIcon('home'),
          tabBarButton: tabButton('index'),
          headerRight: () => <SettingsButton />,
        }}
      />
      <Tabs.Screen
        name="library"
        options={{ title: t('tabs.library'), tabBarIcon: tabIcon('library'), tabBarButton: tabButton('library') }}
      />
      <Tabs.Screen
        name="programs"
        options={{ title: t('tabs.programs'), tabBarIcon: tabIcon('programs'), tabBarButton: tabButton('programs') }}
      />
      <Tabs.Screen
        name="workout"
        options={{ title: t('tabs.workout'), tabBarIcon: tabIcon('dumbbell'), tabBarButton: tabButton('workout') }}
      />
      <Tabs.Screen
        name="history"
        options={{ title: t('tabs.history'), tabBarIcon: tabIcon('calendar'), tabBarButton: tabButton('history') }}
      />
    </Tabs>
  );
}
