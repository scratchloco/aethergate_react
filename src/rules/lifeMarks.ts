/**
 * Life totals are read from across the table, so exactly 6 or 9 gets a small underline
 * (like playing cards) to tell them apart upside down. Ported from `PlayerSeat.swift`.
 */
export function needsLifeMark(life: number): boolean {
  return life === 6 || life === 9;
}
