import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { leaveTable, useGame } from '../src/state';
import { Popup, SecondaryButton } from '../src/ui/components';
import { PlayTable } from '../src/ui/play/PlayTable';
import { color, maxFontScale, type } from '../src/ui/theme';

/**
 * The play table. The full Menu (restart, new game, history, settings) arrives with the
 * hub step; for now the hub opens a small menu that goes back home.
 */
export default function PlayScreen() {
  const hasGame = useGame((g) => g !== undefined);
  const [menuOpen, setMenuOpen] = useState(false);

  if (!hasGame) return <Redirect href="/" />;

  return (
    <>
      <PlayTable onOpenMenu={() => setMenuOpen(true)} />
      <Popup visible={menuOpen} onClose={() => setMenuOpen(false)}>
        <Text maxFontSizeMultiplier={maxFontScale} style={[type.cardTitle, styles.title]}>
          Menu
        </Text>
        <Text maxFontSizeMultiplier={maxFontScale} style={[type.body, styles.subtitle]}>
          Restart, New Game, Game History and Settings arrive in a later step. The game stays saved,
          so you can pick it up again from the home screen.
        </Text>
        <SecondaryButton
          label="Return Home"
          onPress={() => {
            setMenuOpen(false);
            leaveTable();
            router.replace('/');
          }}
        />
      </Popup>
    </>
  );
}

const styles = StyleSheet.create({
  title: { color: color.text.primary },
  subtitle: { color: color.text.secondary },
});
