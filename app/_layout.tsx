import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useKeepAwake } from 'expo-keep-awake';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';

import { color } from '../src/ui/theme';

/** Root: black everywhere, status bar hidden, screen stays awake (same as the Swift app). */
export default function RootLayout() {
  useKeepAwake();

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(color.field).catch(() => {});
  }, []);

  return (
    <>
      <StatusBar hidden style="light" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: color.field },
          animation: 'fade',
        }}
      />
    </>
  );
}
