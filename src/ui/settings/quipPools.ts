import type { QuipPoolKind } from '../../rules';

/** Titles and footers for each quip editor (Swift `SettingsQuipsView` sheets). */
export const QUIP_POOL_INFO: Record<QuipPoolKind, { title: string; footer: string }> = {
  defeat: { title: 'Defeat quips', footer: 'Shown when a player is eliminated.' },
  pace: {
    title: 'Pace quips',
    footer:
      'Shown full-screen after no life, commander, or poison damage for the configured idle time.',
  },
  startingPlayer: {
    title: 'Go-last quips',
    footer: 'Shown on seats eliminated during the go-first roulette.',
  },
  victory: {
    title: 'Victory quips',
    footer: 'A random line appears under the winner’s name on the victory screen.',
  },
  launchLogo: {
    title: 'Secret quips',
    footer: 'Active lines appear in this order when you long-press the launch logo.',
  },
};

const KINDS = Object.keys(QUIP_POOL_INFO) as QuipPoolKind[];

/** Reads the `pool` route parameter; anything unknown is the defeat list. */
export function poolFromParam(value: string | string[] | undefined): QuipPoolKind {
  const v = Array.isArray(value) ? value[0] : value;
  return KINDS.find((k) => k === v) ?? 'defeat';
}
