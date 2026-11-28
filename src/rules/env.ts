import type { RulesEnv } from './types';

/** Random v4-style id. Uses `crypto.randomUUID` when the runtime has it. */
export function randomId(): string {
  const c = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  if (c?.randomUUID) return c.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const r = (Math.random() * 16) | 0;
    const v = ch === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/** Last-resort taunt, same as the Swift app's safe fallback. */
export const FALLBACK_DEATH_QUIP = 'Next time, play better';

/** Builds a rules environment. Anything not given uses the real clock, random ids and Auto-death on. */
export function createEnv(overrides: Partial<RulesEnv> = {}): RulesEnv {
  return {
    autoDeath: true,
    randomDeathQuip: () => FALLBACK_DEATH_QUIP,
    now: () => Date.now(),
    newId: randomId,
    ...overrides,
  };
}
