import { Redirect, router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { closeSeatOptions, settleTransientModes } from '../src/rules';
import { applyGame, leaveTable, randomVictoryQuip, useGame } from '../src/state';
import { Popup, SecondaryButton } from '../src/ui/components';
import { successFeedback } from '../src/ui/feedback';
import { PlayTable } from '../src/ui/play/PlayTable';
import type { ComingSoon } from '../src/ui/play/Seat';
import { VictoryOverlay } from '../src/ui/play/VictoryOverlay';
import { color, maxFontScale, type } from '../src/ui/theme';

const COMING_SOON: Record<ComingSoon, { title: string; body: string }> = {
  profile: {
    title: 'Profile',
    body: 'Linking a seat to a saved player arrives with the players and pods step.',
  },
  color: { title: 'Seat color', body: 'The seat color picker arrives with the settings step.' },
  commander: {
    title: 'Commander',
    body: 'Commander search and favorites arrive with the Scryfall step.',
  },
};

/**
 * The play table. The full Menu (restart, new game, history, settings) arrives with the
 * hub step; for now the hub opens a small menu that goes back home.
 */
export default function PlayScreen() {
  const hasGame = useGame((g) => g !== undefined);
  const victory = useGame((g) => g?.victory);
  const [menuOpen, setMenuOpen] = useState(false);
  const [comingSoon, setComingSoon] = useState<ComingSoon | undefined>(undefined);
  const [celebration, setCelebration] = useState<{ name: string; quip: string } | undefined>();

  // A new winner (or a different one after a revive) gets the victory screen once.
  const [seenWinner, setSeenWinner] = useState(victory?.playerId);
  if (victory?.playerId !== seenWinner) {
    setSeenWinner(victory?.playerId);
    if (victory) {
      setMenuOpen(false);
      setComingSoon(undefined);
      setCelebration({ name: victory.playerName, quip: randomVictoryQuip() });
    } else {
      setCelebration(undefined);
    }
  }
  const celebrating = celebration !== undefined;
  useEffect(() => {
    if (!celebrating) return;
    successFeedback();
    applyGame((g) => closeSeatOptions(g));
  }, [celebrating]);

  const openMenu = useCallback(() => {
    // Opening an overlay applies any open edit and closes seat options first.
    applyGame((g, env) => settleTransientModes(g, env));
    setMenuOpen(true);
  }, []);
  const closeCelebration = useCallback(() => setCelebration(undefined), []);

  if (!hasGame) return <Redirect href="/" />;

  const soon = comingSoon ? COMING_SOON[comingSoon] : undefined;

  return (
    <>
      <PlayTable onOpenMenu={openMenu} onComingSoon={setComingSoon} />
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
      <Popup visible={soon !== undefined} onClose={() => setComingSoon(undefined)}>
        <Text maxFontSizeMultiplier={maxFontScale} style={[type.cardTitle, styles.title]}>
          {soon?.title}
        </Text>
        <Text maxFontSizeMultiplier={maxFontScale} style={[type.body, styles.subtitle]}>
          {soon?.body}
        </Text>
        <SecondaryButton label="OK" onPress={() => setComingSoon(undefined)} />
      </Popup>
      {celebration ? (
        <VictoryOverlay
          winnerName={celebration.name}
          quip={celebration.quip}
          onClose={closeCelebration}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  title: { color: color.text.primary },
  subtitle: { color: color.text.secondary },
});
