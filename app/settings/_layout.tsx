import { Stack } from 'expo-router';

import { color } from '../../src/ui/theme';

/** Settings opens as one modal; its pages push inside it (Swift: a NavigationStack in a sheet). */
export default function SettingsLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.field } }} />
  );
}
