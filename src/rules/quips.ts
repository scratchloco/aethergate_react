/**
 * Built-in quips and how one is picked. Ported from `QuipCatalog+GameState.swift` and the
 * picking rules in `AppSettings.swift`.
 * Players edit the lists in Settings > Quips (see "Editable pools" below).
 */

import { DEFAULT_VOICE, type Voice } from './voice';

/**
 * `voice` says which voice a shipped line belongs to; a line without one (custom lines, the
 * launch logo lines) shows in both. NSFW lines were removed before the store release (Casper);
 * the `isNSFW` tag stays so the option can come back later as its own decision.
 */
export type QuipLine = { text: string; isNSFW: boolean; voice?: Voice };

const clean = (text: string): QuipLine => ({ text, isNSFW: false, voice: 'clean' });
const spicy = (text: string): QuipLine => ({ text, isNSFW: false, voice: 'spicy' });
const line = (text: string, isNSFW = false): QuipLine => ({ text, isNSFW });

/** Shown on a seat that has been knocked out. */
export const DEFEAT_QUIPS: readonly QuipLine[] = [
  clean('Good game.'),
  clean('Out of the game. Grab a snack.'),
  clean("That's a knockout."),
  clean("You'll get them next time."),
  clean('Down, but not forgotten.'),
  spicy('You died. Statistically, it was your fault.'),
  spicy('Zero life. Zero excuses.'),
  spicy("Your deck had potential. You didn't."),
  spicy('WTH, why did you play that card'),
  spicy('Next time, play better'),
  spicy('Oof, that was rough'),
  spicy("Don't be salty, you played terrible"),
  spicy('Better luck next time'),
  spicy('Make better decisions'),
  spicy('Not your best day'),
  spicy('Never forget who killed you'),
];

/** Under "Victory" on the win screen. */
export const VICTORY_QUIPS: readonly QuipLine[] = [
  clean('Well played.'),
  clean("That's the game."),
  clean('Nicely done.'),
  clean('GG.'),
  spicy("You won. Don't make it your whole personality."),
  spicy("Enjoy it. It won't happen again soon."),
  spicy('Winning is easy when everyone else misplays.'),
  spicy("That's how you close a game."),
  spicy('Absolute table dominance.'),
  spicy('The stack resolved, and you won.'),
  spicy('Nobody does it like that seat.'),
  spicy('GG, go find your next victim.'),
];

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
  clean('Your move, table.'),
  clean("Let's keep it moving."),
  clean('Somebody take a turn.'),
  clean('The table is waiting.'),
  spicy('Any day now.'),
  spicy('This turn has lasted longer than your last win.'),
  spicy("Thinking harder won't make your hand better."),
  spicy('Somebody better make a move before I power down.'),
  spicy('The table is getting cold. Throw hands or pass the turn.'),
  spicy("Clock's ticking. Shuffle less, smash more."),
  spicy("If nobody takes damage soon, we're calling a judge named Boredom."),
  spicy('This game has entered geological time. Do something.'),
  spicy("I've seen glaciers advance faster than this table."),
  spicy("Someone take a point of damage so we know you're alive."),
  spicy("We're not playing Solitaire"),
  spicy('Untap, upkeep, draw, then actually do something.'),
  spicy('The stack is empty and so is my patience.'),
  spicy("The board is full and nobody's swinging. Cowards."),
];

/** Go-first roulette: shown on each seat that has to go after the others. */
export const GO_LAST_QUIPS: readonly QuipLine[] = [
  clean('You go last.'),
  clean('Last in turn order.'),
  clean('Everyone else goes first this time.'),
  clean('The wheel picked you to go last.'),
  clean('Last up. Good luck.'),
  spicy('Turn order sends its regrets.'),
  spicy('The table has spoken. You wait.'),
  spicy("Go last. Maybe you'll learn something."),
  spicy('Last pick. Shuffle harder next time.'),
  spicy("You're not going first. Cope."),
  spicy('First is for someone else. You wait.'),
  spicy('Last means everyone else untaps first.'),
  spicy("The pod picked an order. You're at the end."),
  spicy("Go last. Watch how it's done."),
  spicy('Turn order said no. So did we.'),
  spicy('The dice rolled cold. You wait.'),
  spicy('The wheel passed you by. Again.'),
  spicy('The dice said no. Your turn waits.'),
  spicy('Bad roll. You go last.'),
  spicy("The dice weren't feeling you today."),
  spicy('Go last. Tough break.'),
  spicy('Not first. Rough luck, buddy.'),
  spicy('You wanted first? Cute.'),
  spicy('Last seat. Warm the bench.'),
  spicy("You're the encore. Take a seat."),
];

/** Shown when a pool has nothing to pick, per voice. */
export const FALLBACK_QUIPS: Readonly<
  Record<'defeat' | 'victory' | 'pace' | 'startingPlayer', Readonly<Record<Voice, string>>>
> = {
  defeat: { clean: 'Good game.', spicy: 'You died. Statistically, it was your fault.' },
  victory: { clean: 'Victory!', spicy: "You won. Don't make it your whole personality." },
  pace: { clean: 'Your move, table.', spicy: 'Any day now.' },
  startingPlayer: { clean: 'You go last.', spicy: 'You go last.' },
};

/**
 * Hidden lines on the launch screen: long-press the logo to show them one at a time, in
 * order, then hide them again. The order and on/off per line are edited in the secret
 * editor (tap the Quips title 10 times).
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

// ---- Editable pools (Settings > Quips) ----
// Ported from `QuipLine.swift` (QuipCatalog) and the quip parts of `AppSettings.swift`.

/** The five quip lists a player can edit. */
export type QuipPoolKind = 'defeat' | 'pace' | 'startingPlayer' | 'victory' | 'launchLogo';

/**
 * A saved quip line. `builtInKey` (like "defeat.3") marks a line that ships with the app;
 * without one it is the player's own. `isEnabled` only matters for the launch logo lines.
 */
export type StoredQuip = QuipLine & {
  id: string;
  isEnabled: boolean;
  builtInKey?: string;
};

const POOL_TEMPLATES: Record<QuipPoolKind, readonly QuipLine[]> = {
  defeat: DEFEAT_QUIPS,
  pace: PACE_QUIPS,
  startingPlayer: GO_LAST_QUIPS,
  victory: VICTORY_QUIPS,
  launchLogo: LAUNCH_LOGO_QUIPS,
};

/** The launch logo list keeps the player's order (it is the reveal order); the others do not. */
export function isOrderedPool(kind: QuipPoolKind): boolean {
  return kind === 'launchLogo';
}

/**
 * The shipped lines with their keys. The key doubles as the id: "defeat.spicy.0",
 * "defeat.clean.0", ... (numbered within each voice), or "launchLogo.0" for lines without a voice.
 * Saved lines under the old voiceless keys ("defeat.3") no longer match and are replaced by
 * the shipped lines on load; custom lines are kept.
 */
export function builtInQuips(kind: QuipPoolKind): StoredQuip[] {
  const counts: Partial<Record<Voice, number>> = {};
  return POOL_TEMPLATES[kind].map((t, i) => {
    let key = `${kind}.${i}`;
    if (t.voice) {
      const n = counts[t.voice] ?? 0;
      counts[t.voice] = n + 1;
      key = `${kind}.${t.voice}.${n}`;
    }
    const out: StoredQuip = {
      id: key,
      text: t.text,
      isNSFW: t.isNSFW,
      isEnabled: true,
      builtInKey: key,
    };
    if (t.voice) out.voice = t.voice;
    return out;
  });
}

/** Lines for one voice: that voice's shipped lines plus lines without a voice (custom ones). */
export function quipsForVoice<T extends QuipLine>(lines: readonly T[], voice: Voice): T[] {
  return lines.filter((l) => l.voice === undefined || l.voice === voice);
}

/** A saved line whose text matches a shipped line gets that line's key and tag back. */
function inferBuiltInKeys(lines: readonly StoredQuip[], catalog: readonly StoredQuip[]) {
  return lines.map((l) => {
    if (l.builtInKey !== undefined) return l;
    const shipped = catalog.find((c) => c.text === l.text);
    return shipped
      ? withVoiceOf({ ...l, builtInKey: shipped.builtInKey, isNSFW: shipped.isNSFW }, shipped)
      : l;
  });
}

/** A saved shipped line always takes its voice from the shipped catalog. */
function withVoiceOf(l: StoredQuip, shipped: StoredQuip): StoredQuip {
  const { voice: _old, ...rest } = l;
  return shipped.voice ? { ...rest, voice: shipped.voice } : rest;
}

/**
 * Every shipped line in shipped order, then the custom lines. A shipped line the player edited
 * keeps the edit (Swift put the shipped text back on the next load, so edits to included quips
 * were lost; fixed here). A missing shipped line comes back.
 */
function mergeCatalog(stored: readonly StoredQuip[], catalog: readonly StoredQuip[]) {
  const byKey = new Map(stored.flatMap((l) => (l.builtInKey ? [[l.builtInKey, l]] : [])));
  const shipped = catalog.map((c) => {
    const saved = byKey.get(c.builtInKey!);
    return saved ? withVoiceOf({ ...saved, text: saved.text || c.text }, c) : c;
  });
  return [...shipped, ...stored.filter((l) => l.builtInKey === undefined)];
}

/** Launch logo: keeps the saved order and edits, adds new shipped lines at the end. */
function mergeCatalogKeepingOrder(stored: readonly StoredQuip[], catalog: readonly StoredQuip[]) {
  const byKey = new Map(catalog.map((c) => [c.builtInKey!, c]));
  const seen = new Set<string>();
  const out: StoredQuip[] = [];
  for (const l of stored) {
    const shipped = l.builtInKey ? byKey.get(l.builtInKey) : undefined;
    if (shipped) {
      seen.add(shipped.builtInKey!);
      out.push(l.text ? l : { ...l, text: shipped.text });
    } else if (l.builtInKey === undefined) {
      out.push(l);
    }
  }
  for (const c of catalog) if (!seen.has(c.builtInKey!)) out.push(c);
  return out;
}

/** Fills in shipped lines the saved list is missing (Swift `hydrateStoredPool`). */
export function hydrateQuipPool(kind: QuipPoolKind, stored: readonly StoredQuip[]): StoredQuip[] {
  const catalog = builtInQuips(kind);
  const keyed = inferBuiltInKeys(stored, catalog);
  return isOrderedPool(kind)
    ? mergeCatalogKeepingOrder(keyed, catalog)
    : mergeCatalog(keyed, catalog);
}

function readStoredQuip(v: unknown, newId: () => string): StoredQuip | undefined {
  if (typeof v === 'string') return { id: newId(), text: v, isNSFW: false, isEnabled: true };
  if (!v || typeof v !== 'object') return undefined;
  const o = v as Record<string, unknown>;
  if (typeof o.text !== 'string') return undefined;
  return {
    id: typeof o.id === 'string' && o.id ? o.id : newId(),
    text: o.text,
    isNSFW: o.isNSFW === true,
    isEnabled: o.isEnabled !== false,
    builtInKey: typeof o.builtInKey === 'string' ? o.builtInKey : undefined,
    ...(o.voice === 'clean' || o.voice === 'spicy' ? { voice: o.voice } : {}),
  };
}

/**
 * Reads a saved pool: a list of lines, or (unordered pools) an old plain list of strings whose
 * NSFW tag is taken from the shipped line with the same text. Missing or empty: the shipped list.
 */
export function decodeQuipPool(
  kind: QuipPoolKind,
  raw: unknown,
  newId: () => string,
): StoredQuip[] {
  if (!Array.isArray(raw) || raw.length === 0) return builtInQuips(kind);
  if (isOrderedPool(kind) && raw.some((v) => typeof v === 'string')) return builtInQuips(kind);
  const lines = raw.flatMap((v) => readStoredQuip(v, newId) ?? []);
  return lines.length > 0 ? hydrateQuipPool(kind, lines) : builtInQuips(kind);
}

/** Reset to defaults: every shipped line back (shipped text and tag, same id), custom lines kept. Launch logo lines turn back on. */
export function resetQuipPool(kind: QuipPoolKind, stored: readonly StoredQuip[]): StoredQuip[] {
  const idByKey = new Map(stored.flatMap((l) => (l.builtInKey ? [[l.builtInKey, l.id]] : [])));
  const shipped = builtInQuips(kind).map((c) => ({ ...c, id: idByKey.get(c.builtInKey!) ?? c.id }));
  return [...shipped, ...stored.filter((l) => l.builtInKey === undefined)];
}

/**
 * The lines a pool picks from in one voice: that voice's lines and custom lines, trimmed, empty
 * dropped (all empty: that voice's shipped list), launch logo lines that are off dropped.
 * NSFW filtering happens in `pickQuip` / `launchLogoLines`.
 */
export function usableQuips(
  kind: QuipPoolKind,
  lines: readonly StoredQuip[],
  voice: Voice = DEFAULT_VOICE,
): QuipLine[] {
  const trimmed = quipsForVoice(lines, voice)
    .filter((l) => !isOrderedPool(kind) || l.isEnabled)
    .map((l) => ({ text: l.text.trim(), isNSFW: l.isNSFW }))
    .filter((l) => l.text.length > 0);
  if (trimmed.length > 0 || isOrderedPool(kind)) return trimmed;
  return quipsForVoice(POOL_TEMPLATES[kind], voice);
}

/** Saves an edited or new line: replaces the line with the same id (or key), else adds it. */
export function upsertQuip(lines: readonly StoredQuip[], line: StoredQuip): StoredQuip[] {
  const i = lines.findIndex(
    (l) => l.id === line.id || (line.builtInKey !== undefined && l.builtInKey === line.builtInKey),
  );
  if (i < 0) return [...lines, line];
  return lines.map((l, j) => (j === i ? line : l));
}

/** Deletes a custom line. Shipped lines cannot be deleted (Reset brings them back anyway). */
export function removeCustomQuip(lines: readonly StoredQuip[], id: string): StoredQuip[] {
  return lines.filter((l) => l.id !== id || l.builtInKey !== undefined);
}

/** Moves a line up (-1) or down (+1) in the launch logo order. */
export function moveQuip(lines: readonly StoredQuip[], id: string, delta: -1 | 1): StoredQuip[] {
  const from = lines.findIndex((l) => l.id === id);
  const to = from + delta;
  if (from < 0 || to < 0 || to >= lines.length) return lines.slice();
  const out = lines.slice();
  [out[from], out[to]] = [out[to], out[from]];
  return out;
}
