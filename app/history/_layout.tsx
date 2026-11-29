import { Stack } from 'expo-router';

import { color } from '../../src/ui/theme';

/** Game History opens as one modal; a game's details push inside it. */
export default function HistoryLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.field } }} />
  );
}
