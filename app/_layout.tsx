import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { bootstrapApp } from '../src/state';
import { sheetScreenOptions } from '../src/ui/components';
import { NATIVE_SPLASH_FADE_MS, SplashHandoff } from '../src/ui/launch/SplashHandoff';
import { useOrientationPolicy } from '../src/ui/orientation';
import { color } from '../src/ui/theme';

/**
 * Without a theme, navigation paints its own layers light gray (#F2F2F2). Under a black sheet
 * that gray showed as a faint edge at the sheet's rounded top corners.
 */
const NAV_THEME = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: color.field, card: color.field },
};

/** Every sheet from the root: Settings, Game History, New Game, seat Profile and Color. */
const MODAL_OPTIONS = sheetScreenOptions;

// Keep the native splash up until SplashHandoff has drawn its copy of it (see that file).
SplashScreen.preventAutoHideAsync().catch(() => {});
SplashScreen.setOptions({ duration: NATIVE_SPLASH_FADE_MS, fade: false });

// Open saved data before the first screen draws (all synchronous, a few milliseconds).
bootstrapApp();

/** Root: gestures, black everywhere, status bar hidden. Saved data opens above. The screen stays awake only on the play table (app/play.tsx). */
export default function RootLayout() {
  // Tablets and unfolded foldables turn freely; phones stay upright.
  useOrientationPolicy();
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(color.field).catch(() => {});
  }, []);

  return (
    <GestureHandlerRootView style={styles.root}>
      <ThemeProvider value={NAV_THEME}>
        <StatusBar hidden style="light" />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: color.field },
            animation: 'fade',
          }}
        >
          {/* No swipe back from the table: the fade makes iOS treat the whole screen as a back
            swipe, which fights the seat swipes. Leave through the hub menu. */}
          <Stack.Screen
            name="play"
            options={{ gestureEnabled: false, fullScreenGestureEnabled: false }}
          />
          <Stack.Screen name="settings" options={MODAL_OPTIONS} />
          <Stack.Screen name="history" options={MODAL_OPTIONS} />
          <Stack.Screen name="new-game" options={MODAL_OPTIONS} />
          <Stack.Screen name="seat-profile" options={MODAL_OPTIONS} />
          <Stack.Screen name="seat-color" options={MODAL_OPTIONS} />
        </Stack>
        <SplashHandoff />
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.field },
});
