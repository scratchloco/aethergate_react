import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useKeepAwake } from 'expo-keep-awake';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { bootstrapApp } from '../src/state';
import { prepareFeedback } from '../src/ui/feedback';
import { color } from '../src/ui/theme';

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
      <StatusBar hidden style="light" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: color.field },
          animation: 'fade',
        }}
      />
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.field },
});
