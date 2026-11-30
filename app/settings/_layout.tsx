import { Stack } from 'expo-router';
import { useEffect } from 'react';

import { syncUserPropertiesNow } from '../../src/state';

import { color } from '../../src/ui/theme';

/** Settings opens as one modal; its pages push inside it (Swift: a NavigationStack in a sheet). */
export default function SettingsLayout() {
  // Closing Settings (Done or a swipe down) refreshes the analytics user properties.
  useEffect(() => () => syncUserPropertiesNow(), []);
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.field } }} />
  );
}
