import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useKeepAwake } from 'expo-keep-awake';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { bootstrapApp } from '../src/state';
import { prepareFeedback } from '../src/ui/feedback';
import { color } from '../src/ui/theme';

/**
 * Without a theme, navigation paints its own layers light gray (#F2F2F2). Under a black sheet
 * that gray showed as a faint edge at the sheet's rounded top corners.
 */
const NAV_THEME = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: color.field, card: color.field },
};

/**
 * Every sheet (Settings, Game History, New Game, Select Pod, seat Profile and Color). The
 * sheet's own native view is see-through unless given a color, so iOS drew a lighter edge at
 * the rounded corners. An opaque black view matches the Swift sheets.
 * (`style` replaces the default, so it keeps the default full-screen fill.)
 */
const MODAL_OPTIONS = {
  presentation: 'modal',
  animation: 'default',
  unstable_nativeProps: { style: [StyleSheet.absoluteFill, { backgroundColor: color.field }] },
} as const;

// Open saved data before the first screen draws (all synchronous, a few milliseconds).
bootstrapApp();

/** Root: gestures, black everywhere, status bar hidden, screen stays awake (same as the Swift app). Saved data opens above. */
export default function RootLayout() {
  useKeepAwake();

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(color.field).catch(() => {});
    // Load the tap click once so the first tap at the table is not late.
    prepareFeedback();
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
          <Stack.Screen name="select-pod" options={MODAL_OPTIONS} />
          <Stack.Screen name="seat-profile" options={MODAL_OPTIONS} />
          <Stack.Screen name="seat-color" options={MODAL_OPTIONS} />
        </Stack>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.field },
});
