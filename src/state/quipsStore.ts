/**
 * The editable quip lists (Settings > Quips), saved on every change under the Swift keys.
 * The table picks its lines from here.
 */
import { useStore } from 'zustand';
import { createStore } from 'zustand/vanilla';

import {
  builtInQuips,
  decodeQuipPool,
  hydrateQuipPool,
  quipsForVoice,
  resetQuipPool,
  type QuipPoolKind,
  type StoredQuip,
  type Voice,
} from '../rules';
import { KEYS } from '../storage/keys';
import { readJson, writeJson } from '../storage/kv';
import { services } from './services';

/**
 * NSFW quips are left out for now (Casper, step 9): no Allow NSFW switch, no NSFW tag in the
 * editors, and no NSFW lines ship (removed before the store release, two voices milestone).
 * The tags stay in the data so the option can come back later as its own decision.
 */
export const NSFW_QUIPS_SUPPORTED = false;

export const QUIP_POOL_KINDS: readonly QuipPoolKind[] = [
  'defeat',
  'pace',
  'startingPlayer',
  'victory',
  'launchLogo',
];

const POOL_KEYS: Record<QuipPoolKind, string> = {
  defeat: KEYS.defeatQuips,
  pace: KEYS.paceNudgeQuips,
  startingPlayer: KEYS.startingPlayerLoserQuips,
  victory: KEYS.victoryQuips,
  launchLogo: KEYS.launchLogoSecretQuips,
};

type Pools = Record<QuipPoolKind, StoredQuip[]>;

function shippedPools(): Pools {
  return {
    defeat: builtInQuips('defeat'),
    pace: builtInQuips('pace'),
    startingPlayer: builtInQuips('startingPlayer'),
    victory: builtInQuips('victory'),
    launchLogo: builtInQuips('launchLogo'),
  };
}

type QuipsStore = {
  pools: Pools;
  load: () => void;
  setPool: (kind: QuipPoolKind, lines: StoredQuip[]) => void;
  reset: (kind: QuipPoolKind) => void;
};

export const quipsStore = createStore<QuipsStore>()((set, get) => ({
  pools: shippedPools(),
  load: () => {
    const { kv, newId } = services();
    const pools = shippedPools();
    for (const kind of QUIP_POOL_KINDS) {
      pools[kind] = decodeQuipPool(kind, readJson(kv, POOL_KEYS[kind]), newId);
    }
    set({ pools });
  },
  setPool: (kind, lines) => {
    const next = hydrateQuipPool(kind, lines);
    writeJson(services().kv, POOL_KEYS[kind], next);
    set({ pools: { ...get().pools, [kind]: next } });
  },
  reset: (kind) => get().setPool(kind, resetQuipPool(kind, get().pools[kind])),
}));

export function useQuipPool(kind: QuipPoolKind): StoredQuip[] {
  return useStore(quipsStore, (s) => s.pools[kind]);
}

/**
 * Lines the editors list: the current voice's shipped lines plus custom lines. NSFW lines are
 * hidden while NSFW support is off.
 */
export function visibleQuips(lines: readonly StoredQuip[], voice: Voice): StoredQuip[] {
  const voiced = quipsForVoice(lines, voice);
  return NSFW_QUIPS_SUPPORTED ? voiced : voiced.filter((l) => !l.isNSFW);
}
