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

/** Shown full screen when the table has been idle too long, or from the Pace shortcut. */
export const PACE_QUIPS: readonly QuipLine[] = [
  line('Somebody better make a move before I power down.'),
  line('The table is getting cold — throw hands or pass the turn.'),
  line("Clock's ticking. Shuffle less, smash more."),
  line("If nobody takes damage soon, we're calling a judge named Boredom."),
  line('This game has entered geological time. Do something.'),
  line("I've seen glaciers advance faster than this table."),
  line("Someone take a point of damage so we know you're alive."),
  line("We're not playing Solitaire"),
  line('Untap, upkeep, draw — then actually do something.'),
  line('The stack is empty and so is my patience.'),
  line("The board is full and nobody's swinging. Cowards."),
  line('Less foreplay, more combat step.', true),
  line('Stop blue-balling the pod and pass combat.', true),
  line('Fuck the slow roll — swing your board.', true),
  line("Shit's getting stale. Make a play.", true),
  line("Damn, y'all — somebody attack somebody.", true),
  line('What the fuck are we waiting for — permission to think?', true),
  line("This table's slower than hell. Move.", true),
  line('Quit stroking off your mana and spend it.', true),
  line('The only thing taking beats is my will to live.', true),
];

export const FALLBACK_PACE_QUIP = 'Do something already.';

/** Go-first roulette: shown on each seat that has to go after the others. */
export const GO_LAST_QUIPS: readonly QuipLine[] = [
  line('The wheel said fuck you, specifically.', true),
  line('Go last. Skill issue.', true),
  line('The dice bent you over. No lube.', true),
  line('Turn order screwed you. Again.', true),
  line('Not first. Shit luck, buddy.', true),
  line("You go last. Foreplay's over.", true),
  line('The dice said no. Deal with it.', true),
  line('Everyone else goes first. Cry.', true),
  line('Fuck going first. You wait.', true),
  line("The pod came. You didn't.", true),
  line('The dice hate your guts. Sit down.', true),
  line("You're the encore nobody asked for.", true),
  line('Turn order sends its regrets.'),
  line('The table has spoken. You wait.'),
  line("Go last. Maybe you'll learn something."),
  line('Last pick. Shuffle harder next time.'),
  line("You're not going first. Cope."),
  line('First is for someone else. You wait.'),
  line('Last means everyone else untaps first.'),
  line("The pod picked an order. You're at the end."),
  line("Go last. Watch how it's done."),
  line('Turn order said no. So did we.'),
  line('The dice rolled cold. You wait.'),
  line('The wheel passed you by. Again.'),
  line('The dice said no. Your turn waits.'),
  line('Bad roll. You go last.'),
  line("The dice weren't feeling you today."),
  line('Go last. Tough break.'),
  line('Not first. Rough luck, buddy.'),
  line('You wanted first? Cute.'),
  line('Last seat. Warm the bench.'),
  line("You're the encore. Take a seat."),
];

export const FALLBACK_GO_LAST_QUIP = 'You go last.';

/**
 * Hidden lines on the launch screen: long-press the logo to show them one at a time, in
 * order, then hide them again. Editing this list (order, on/off) arrives with the Quips
 * settings page.
 */
export const LAUNCH_LOGO_QUIPS: readonly QuipLine[] = [
  line("Perhaps today is the day that Matt kills Bryson's Dragons!!!"),
  line("Or Robbie's goblins kill us all before he gets the chance."),
];

/** The launch logo lines to reveal, in order. Without NSFW allowed, NSFW lines are left out. */
export function launchLogoLines(lines: readonly QuipLine[], allowNSFW: boolean): string[] {
  const pool = allowNSFW ? lines : lines.filter((l) => !l.isNSFW);
  const safe = pool.length > 0 ? pool : LAUNCH_LOGO_QUIPS.filter((l) => !l.isNSFW);
  return safe.map((l) => l.text);
}

/**
 * Long-pressing the launch logo: hidden, then line 1, line 2, ..., then hidden again.
 * `undefined` means hidden.
 */
export function nextLaunchLogoLine(current: number | undefined, count: number): number | undefined {
  if (count <= 0) return undefined;
  if (current === undefined) return 0;
  return current + 1 < count ? current + 1 : undefined;
}
