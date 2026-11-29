/**
 * Small key/value store for settings and the game in progress.
 * On the phone it is `deviceKv.ts`; tests use `createMemoryKv`.
 */
export type KeyValueStore = {
  getString: (key: string) => string | undefined;
  setString: (key: string, value: string) => void;
  remove: (key: string) => void;
};

export function createMemoryKv(initial: Record<string, string> = {}): KeyValueStore & {
  dump: () => Record<string, string>;
} {
  const data = new Map(Object.entries(initial));
  return {
    getString: (key) => data.get(key),
    setString: (key, value) => void data.set(key, value),
    remove: (key) => void data.delete(key),
    dump: () => Object.fromEntries(data),
  };
}

export function readJson(kv: KeyValueStore, key: string): unknown {
  const raw = kv.getString(key);
  if (raw === undefined) return undefined;
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}

export function writeJson(kv: KeyValueStore, key: string, value: unknown): void {
  if (value === undefined) kv.remove(key);
  else kv.setString(key, JSON.stringify(value));
}
