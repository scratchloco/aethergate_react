/**
 * Text sizes that fit a seat, worked out once instead of letting text views shrink
 * themselves by measuring (slow, and not available everywhere). Estimates err on the wide
 * side so text never truncates; native `adjustsFontSizeToFit` stays on as a safety net.
 */

/** Average glyph width as a share of the font size (rounded font, mixed case, a little spare). */
export const GLYPH_WIDTH = { medium: 0.56, semibold: 0.58, heavy: 0.64 } as const;

export type FitOptions = {
  base: number;
  min: number;
  width: number;
  height: number;
  /** Glyph width ratio from GLYPH_WIDTH. */
  glyph: number;
  /** Space between words in points; default a space character (0.3 of the size). */
  wordGap?: number;
  lineHeight?: number;
  maxLines?: number;
};

/** Lines the words wrap into at `size` within `width`, or Infinity if one word is too wide. */
export function wrappedLineCount(
  words: string[],
  size: number,
  width: number,
  glyph: number,
  wordGap?: number,
): number {
  if (words.length === 0) return 0;
  const gap = wordGap ?? size * 0.3;
  let lines = 1;
  let used = 0;
  for (const w of words) {
    const ww = w.length * glyph * size;
    if (ww > width) return Infinity;
    if (used === 0) used = ww;
    else if (used + gap + ww <= width) used += gap + ww;
    else {
      lines += 1;
      used = ww;
    }
  }
  return lines;
}

export function splitWords(text: string): string[] {
  return text.split(/\s+/).filter((w) => w.length > 0);
}

/** Largest size from `base` down to `min` at which `text` wraps within width, height and maxLines. */
export function fitFontSize(text: string, o: FitOptions): number {
  if (o.width <= 0 || o.height <= 0) return o.base;
  const words = splitWords(text);
  const lh = o.lineHeight ?? 1.2;
  let size = o.base;
  while (size > o.min) {
    const lines = wrappedLineCount(words, size, o.width, o.glyph, o.wordGap);
    const fits = lines <= (o.maxLines ?? Infinity) && lines * size * lh <= o.height;
    if (fits) return size;
    size *= 0.94;
  }
  return o.min;
}
