/**
 * Where the stores keep things. Set once at start (`bootstrap.ts`), or by tests
 * with an in-memory database and key/value store.
 */
import { randomId } from '../rules';
import type { AppDb } from '../storage/db';
import type { KeyValueStore } from '../storage/kv';

export type Services = {
  db: AppDb;
  kv: KeyValueStore;
  now: () => number;
  newId: () => string;
};

let current: Services | undefined;

export function configureServices(
  s: Omit<Services, 'now' | 'newId'> & Partial<Services>,
): Services {
  current = { now: () => Date.now(), newId: randomId, ...s };
  return current;
}

export function services(): Services {
  if (!current) throw new Error('Storage is not ready yet: call bootstrapApp() first.');
  return current;
}

export function hasServices(): boolean {
  return current !== undefined;
}
