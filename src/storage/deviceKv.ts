/**
 * The phone's key/value store: expo-sqlite's kv-store (a small SQLite table, saved to
 * disk on every write). Works in Expo Go and in our own builds. If it cannot open,
 * values are kept in memory for this run so the app still works.
 */
import { Storage } from 'expo-sqlite/kv-store';

import { createMemoryKv, type KeyValueStore } from './kv';

function open(): KeyValueStore {
  try {
    Storage.getItemSync('__probe__');
    return {
      getString: (key) => Storage.getItemSync(key) ?? undefined,
      setString: (key, value) => Storage.setItemSync(key, value),
      remove: (key) => void Storage.removeItemSync(key),
    };
  } catch (e) {
    console.error('[storage] Could not open settings storage; changes will not be kept.', e);
    return createMemoryKv();
  }
}

let instance: KeyValueStore | undefined;

export function deviceKv(): KeyValueStore {
  instance ??= open();
  return instance;
}
