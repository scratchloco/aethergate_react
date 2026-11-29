/** A seat's own colors, as hex strings the views can use with the theme's `alpha`. */
import type { Player, RGB } from '../../rules';

function channel(v: number): string {
  const n = Math.round(Math.min(1, Math.max(0, v)) * 255);
  return n.toString(16).padStart(2, '0').toUpperCase();
}

/** {r: 1, g: 0.62, b: 0.04} -> "#FF9E0A". */
export function rgbToHex(c: RGB): string {
  return `#${channel(c.r)}${channel(c.g)}${channel(c.b)}`;
}

export function seatStrokeHex(p: Player): string {
  return rgbToHex(p.seatStroke);
}

/** Text uses the outline color unless the player picked a separate one. */
export function seatTextHex(p: Player): string {
  return rgbToHex(p.seatTextMatchesStroke ? p.seatStroke : p.seatText);
}

/** "#FF9E0A" -> {r: 1, g: 0.62, b: 0.04}. */
export function hexToRgb(hex: string): RGB {
  const n = parseInt(hex.replace('#', '').slice(0, 6), 16);
  return { r: ((n >> 16) & 255) / 255, g: ((n >> 8) & 255) / 255, b: (n & 255) / 255 };
}

/** Same color once both are rounded to 8-bit channels (Swift: isApproximatelyEqual). */
export function sameColor(a: RGB, b: RGB): boolean {
  return rgbToHex(a) === rgbToHex(b);
}
