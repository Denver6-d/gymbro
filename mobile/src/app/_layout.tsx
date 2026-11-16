import '@/i18n';
import { useEffect } from 'react';
import { LocaleProvider, Stack } from 'expo-router';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppLocaleProvider, useAppLocale } from '@/i18n/LocaleContext';
import { ActiveWorkoutProvider } from '@/state/ActiveWorkoutContext';
import { ReminderSync } from '@/state/ReminderSync';
import { SettingsProvider } from '@/state/SettingsContext';
import { fontFamily, FONT_SOURCES, setCustomFontsEnabled } from '@/ui/fonts';
import { KeepAwakeDuringWorkout } from '@/ui/KeepAwakeDuringWorkout';
import { GreetingControlProvider } from '@/ui/onboarding/greetingControl';
import { OnboardingGate } from '@/ui/onboarding/OnboardingGate';
import { TourProvider } from '@/ui/tour/Tour';
import { ErrorState, LoadingState } from '@/ui/StatusViews';
import { useTheme } from '@/ui/theme';

// Keep the splash screen up until the app font is ready (no flash of the system font).
void SplashScreen.preventAutoHideAsync().catch(() => {});

function RootNavigator() {
  const { direction } = useAppLocale();
  const theme = useTheme();
  // Edge to edge on Android: every stack screen ends above the system navigation bar, so
  // bottom buttons (finish workout, add exercises, save forms) and the end of scrolling lists
  // are never hidden behind it. The tabs group is excluded: its tab bar already pads itself.
  const insets = useSafeAreaInsets();
  const titleFont = fontFamily('700');
  return (
    <LocaleProvider direction={direction}>
      {/* Mounted before the onboarding layer, whose own (light) status bar must win while it shows. */}
      <StatusBar style={theme.dark ? 'light' : 'dark'} />
      {/* `direction` flips flex rows and start/end spacing for all app content. */}
      <View style={{ flex: 1, direction, backgroundColor: theme.bg }}>
        <TourProvider>
          <GreetingControlProvider>
            <Stack
              screenOptions={{
                contentStyle: { backgroundColor: theme.bg, paddingBottom: insets.bottom },
                headerStyle: { backgroundColor: theme.bg },
                headerShadowVisible: false,
                // Back arrow in brand red; the title keeps the text colour.
                headerTintColor: theme.primary,
                headerTitleStyle: titleFont ? { color: theme.text, fontFamily: titleFont } : { color: theme.text, fontWeight: '700' },
              }}
            >
              <Stack.Screen name="(tabs)" options={{ headerShown: false, contentStyle: { backgroundColor: theme.bg } }} />
              <Stack.Screen name="exercise/[id]" />
              <Stack.Screen name="exercise/form" />
              <Stack.Screen name="exercise/records" />
              <Stack.Screen name="session/add-exercises" options={{ presentation: 'modal' }} />
              <Stack.Screen name="session/finish" />
              <Stack.Screen name="history/[id]" />
              <Stack.Screen name="program/[id]" />
              <Stack.Screen name="program/form" />
              <Stack.Screen name="program/day" />
              <Stack.Screen name="settings" />
              <Stack.Screen name="profile" />
              <Stack.Screen name="data" />
              <Stack.Screen name="notifications" />
              <Stack.Screen name="nutrition" />
              <Stack.Screen name="analytics" />
              <Stack.Screen name="muscles" />
              <Stack.Screen name="muscle/[id]" />
            </Stack>
            {/* Above every screen: first-launch welcome/profile, daily welcome; the tour draws over both. */}
            <OnboardingGate />
          </GreetingControlProvider>
        </TourProvider>
      </View>
      <KeepAwakeDuringWorkout />
      <ReminderSync />
    </LocaleProvider>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(FONT_SOURCES);
  const fontsSettled = fontsLoaded || fontError !== null;
  // Decided before anything renders text: Cairo when loaded, the system font if loading failed.
  if (fontsSettled) setCustomFontsEnabled(fontsLoaded && fontError === null);

  useEffect(() => {
    if (fontsSettled) void SplashScreen.hideAsync().catch(() => {});
  }, [fontsSettled]);

  if (!fontsSettled) return null; // the splash screen is still showing

  return (
    // Required by react-native-gesture-handler (drag gestures, e.g. the bottom sheet). Full-size, no layout change.
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SettingsProvider
        renderLoading={() => <LoadingState />}
        renderError={(retry) => <ErrorState onRetry={retry} />}
      >
        <AppLocaleProvider>
          <ActiveWorkoutProvider>
            <RootNavigator />
          </ActiveWorkoutProvider>
        </AppLocaleProvider>
      </SettingsProvider>
    </GestureHandlerRootView>
  );
}
