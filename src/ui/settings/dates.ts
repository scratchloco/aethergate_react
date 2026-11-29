/** "Nov 29, 2026, 9:42 PM" (list) and "November 29, 2026, 9:42 PM" (detail), in the phone's locale. */
export function formatMatchDate(ms: number, style: 'short' | 'long' = 'short'): string {
  return new Date(ms).toLocaleString(undefined, {
    year: 'numeric',
    month: style === 'long' ? 'long' : 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

/** "9:42 PM" for the life log. */
export function formatClockTime(ms: number): string {
  return new Date(ms).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}
