/** Seats keep their pick when the count changes; new seats start empty (Guest). */
export function resizeSeats(
  seats: readonly (string | undefined)[],
  count: number,
): (string | undefined)[] {
  return Array.from({ length: count }, (_, i) => seats[i]);
}

/** The starting life presets; any other number shows as a custom value. */
export const LIFE_PRESETS = [20, 30, 40, 60] as const;

export function isLifePreset(life: number): boolean {
  return (LIFE_PRESETS as readonly number[]).includes(life);
}
