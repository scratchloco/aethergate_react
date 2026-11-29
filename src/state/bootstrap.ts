/**
 * Start-up: open the database and settings storage, make sure "Me" exists, load
 * settings, and save the table whenever the app goes to the background.
 */
import { AppState } from 'react-native';

import { openAppDatabase } from '../storage/database';
import { deviceKv } from '../storage/deviceKv';
import { ensureCorePlayer } from '../storage/profiles';
import { flushSavedGame } from './gameStore';
import { configureServices, hasServices } from './services';
import { quipsStore } from './quipsStore';
import { settingsStore } from './settingsStore';

export type BootstrapResult = {
  /** True when the database could not be opened and nothing will be kept this run. */
  databaseInMemory: boolean;
};

let result: BootstrapResult | undefined;

export function bootstrapApp(): BootstrapResult {
  if (result && hasServices()) return result;
  const { db, inMemory } = openAppDatabase();
  configureServices({ db, kv: deviceKv() });
  ensureCorePlayer(db);
  settingsStore.getState().load();
  quipsStore.getState().load();
  AppState.addEventListener('change', (state) => {
    if (state !== 'active') flushSavedGame();
  });
  result = { databaseInMemory: inMemory };
  return result;
}
