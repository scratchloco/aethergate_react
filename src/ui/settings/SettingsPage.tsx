/**
 * A screen inside Settings or Game History: black, safe-area padded, title bar with a back
 * chevron (or none on the first screen) and an optional action. Same look as the sheets.
 */
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SheetPage, type SheetAction } from '../components';
import { color } from '../theme';

type Props = {
  title: string;
  /** false on the first screen of a modal (it closes with its action instead). */
  back?: boolean | { label: string; onPress: () => void };
  action?: SheetAction;
  onTitlePress?: () => void;
  footer?: ReactNode;
  scroll?: boolean;
  children: ReactNode;
};

export function SettingsPage({ title, back = true, children, ...rest }: Props) {
  const backButton =
    back === true ? { label: 'Back', onPress: () => router.back() } : back || undefined;
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom', 'left', 'right']}>
      <SheetPage title={title} back={backButton} {...rest}>
        {children}
      </SheetPage>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: color.field },
});
