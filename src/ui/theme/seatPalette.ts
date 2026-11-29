/**
 * Seat colors to pick from on the seat color sheet. Apple's dark-mode system colors, so they
 * read well on black; orange (the default seat color) first. Seat colors are the one place
 * other colors appear (06-design-system.md, "Seat colors come from each player").
 *
 * The Swift app uses the iOS color wheel. React Native has none built in, so the rebuild
 * offers this palette instead.
 */
export const SEAT_PALETTE = [
  { name: 'Orange', hex: '#FF9F0A' },
  { name: 'Yellow', hex: '#FFD60A' },
  { name: 'Green', hex: '#30D158' },
  { name: 'Mint', hex: '#66D4CF' },
  { name: 'Teal', hex: '#40C8E0' },
  { name: 'Cyan', hex: '#64D2FF' },
  { name: 'Blue', hex: '#0A84FF' },
  { name: 'Indigo', hex: '#5E5CE6' },
  { name: 'Purple', hex: '#BF5AF2' },
  { name: 'Pink', hex: '#FF375F' },
  { name: 'Red', hex: '#FF453A' },
  { name: 'Brown', hex: '#AC8E68' },
  { name: 'Gray', hex: '#98989D' },
  { name: 'White', hex: '#FFFFFF' },
] as const;
