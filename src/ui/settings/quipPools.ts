import type { QuipPoolKind, VoiceText } from '../../rules';

/** Titles and footers for each quip editor (Swift `SettingsQuipsView` sheets). Footers follow the voice. */
export const QUIP_POOL_INFO: Record<
  QuipPoolKind,
  { title: string; footer: (t: VoiceText) => string }
> = {
  defeat: { title: 'Defeat quips', footer: (t) => t.defeatPoolFooter },
  pace: { title: 'Pace quips', footer: (t) => t.pacePoolFooter },
  startingPlayer: { title: 'Go-last quips', footer: (t) => t.goLastPoolFooter },
  victory: { title: 'Victory quips', footer: (t) => t.victoryPoolFooter },
  launchLogo: {
    title: 'Secret quips',
    footer: () => 'Active lines appear in this order when you long-press the launch logo.',
  },
};

const KINDS = Object.keys(QUIP_POOL_INFO) as QuipPoolKind[];

/** Reads the `pool` route parameter; anything unknown is the defeat list. */
export function poolFromParam(value: string | string[] | undefined): QuipPoolKind {
  const v = Array.isArray(value) ? value[0] : value;
  return KINDS.find((k) => k === v) ?? 'defeat';
}
