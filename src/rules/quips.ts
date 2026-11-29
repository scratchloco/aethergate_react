/**
 * Built-in quips and how one is picked. Ported from `QuipCatalog+GameState.swift` and the
 * picking rules in `AppSettings.swift`.
 *
 * Editing quips (custom lines, Reset to defaults) arrives with the Settings step; until then
 * the shipped lines are used.
 */

export type QuipLine = { text: string; isNSFW: boolean };

const line = (text: string, isNSFW = false): QuipLine => ({ text, isNSFW });

/** Shown on a seat that has been knocked out. */
export const DEFEAT_QUIPS: readonly QuipLine[] = [
  line('Damn, you died', true),
  line('WTH, why did you play that card'),
  line('Next time, play better'),
  line('Oof, that was rough'),
  line("Don't be salty, you played terrible"),
  line('Better lick next time'),
  line('Make better decisions'),
  line('Not your best day'),
  line('Never forget who killed you'),
  line('Fuck around, find out — you found out.', true),
  line('Holy fuck, how did you lose like that?', true),
  line('Rest in shit, buddy.', true),
  line('Dead as hell and twice as ugly on the stack.', true),
  line("Well, shit — you're dead.", true),
  line('Zero life, zero dignity.', true),
  line('Got bent over by the meta — no lube.', true),
  line('That loss left you sore. Stay down.', true),
];

/** Under "Victory" on the win screen. */
export const VICTORY_QUIPS: readonly QuipLine[] = [
  line("That's how you close a game."),
  line('Absolute table dominance.'),
  line('The stack resolved — and you won.'),
  line('Nobody does it like that seat.'),
  line('GG — go find your next victim.'),
  line("Fucking beautiful. That's a W.", true),
  line('Shit, that was dirty — in a good way.', true),
];

export const FALLBACK_VICTORY_QUIP = 'Victory!';

/** With Allow NSFW on, an NSFW line is this many times more likely to be picked. */
export const NSFW_QUIP_WEIGHT = 4;

/** Lines that may be picked: trimmed, empty ones dropped, NSFW ones only when allowed. */
export function quipPool(lines: readonly QuipLine[], allowNSFW: boolean): QuipLine[] {
  const trimmed = lines
    .map((l) => ({ ...l, text: l.text.trim() }))
    .filter((l) => l.text.length > 0);
  return allowNSFW ? trimmed : trimmed.filter((l) => !l.isNSFW);
}

/**
 * Picks one quip. `random` returns a number in [0, 1) (Math.random in the app).
 * NSFW lines count NSFW_QUIP_WEIGHT times when allowed. Empty pool gives `fallback`.
 */
export function pickQuip(
  lines: readonly QuipLine[],
  allowNSFW: boolean,
  fallback: string,
  random: () => number = Math.random,
): string {
  const pool = quipPool(lines, allowNSFW);
  if (pool.length === 0) return fallback;
  const weightOf = (l: QuipLine) => (allowNSFW && l.isNSFW ? NSFW_QUIP_WEIGHT : 1);
  const total = pool.reduce((sum, l) => sum + weightOf(l), 0);
  let ticket = Math.min(total - 1e-9, Math.max(0, random() * total));
  for (const l of pool) {
    ticket -= weightOf(l);
    if (ticket < 0) return l.text;
  }
  return pool[pool.length - 1].text;
}
