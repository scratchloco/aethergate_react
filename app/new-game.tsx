import { router, useLocalSearchParams } from 'expo-router';

import { startFromSetup } from '../src/state';
import { NewGameSetup } from '../src/ui/setup/NewGameSetup';

/**
 * New Game Setup sheet. From the launch screen it goes on to the table; from the table's
 * Menu (`from=table`, with the current player count) it closes back onto the new game.
 */
export default function NewGameScreen() {
  const { from, players } = useLocalSearchParams<{ from?: string; players?: string }>();
  const fromTable = from === 'table';
  return (
    <NewGameSetup
      initialPlayerCount={players ? Number(players) : undefined}
      onClose={() => router.back()}
      onStart={(setup) => {
        startFromSetup(setup);
        if (fromTable) router.back();
        else router.replace('/play');
      }}
    />
  );
}
