import { Stack } from 'expo-router';
import { useEffect } from 'react';

import { syncUserPropertiesNow } from '../../src/state';

import { sheetScreenOptions } from '../../src/ui/components';
import { color } from '../../src/ui/theme';

/**
 * Settings opens as one modal. Going deeper (General, People and Pods, Game History, Help, ...)
 * pushes from the right with Back. A separate task with Cancel and Save or Send (player and pod
 * editors, quip line editor, Bug / Feedback) opens as its own sheet from the bottom, like the
 * Swift `.sheet`s.
 */
export default function SettingsLayout() {
  // Closing Settings (Done or a swipe down) refreshes the analytics user properties.
  useEffect(() => () => syncUserPropertiesNow(), []);
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.field } }}>
      <Stack.Screen name="player" options={sheetScreenOptions} />
      <Stack.Screen name="pod" options={sheetScreenOptions} />
      <Stack.Screen name="quip-line" options={sheetScreenOptions} />
      <Stack.Screen name="feedback" options={sheetScreenOptions} />
    </Stack>
  );
}
