import { router, useLocalSearchParams } from 'expo-router';

import { startFromPod, startFromSetup } from '../src/state';
import { NewGameSetup } from '../src/ui/setup/NewGameSetup';

/**
 * New Game Setup sheet. From the launch screen it goes on to the table; from the table's
 * Menu (`from=table`, with the current player count) it closes back onto the new game.
 * Quickstart from Pod (inside the sheet) does the same with a saved pod.
 */
export default function NewGameScreen() {
  const { from, players } = useLocalSearchParams<{ from?: string; players?: string }>();
  const fromTable = from === 'table';
  const toTable = () => {
    if (fromTable) router.back();
    else router.replace('/play');
  };
  return (
    <NewGameSetup
      initialPlayerCount={players ? Number(players) : undefined}
      onClose={() => router.back()}
      onStart={(setup) => {
        startFromSetup(setup, fromTable ? 'table' : 'launch');
        toTable();
      }}
      onQuickstart={(pod) => {
        const problem = startFromPod(pod.id, undefined, fromTable ? 'table' : 'launch');
        if (!problem) toTable();
        return problem;
      }}
    />
  );
}
