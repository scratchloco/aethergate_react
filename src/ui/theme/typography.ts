import { Platform, type TextStyle } from 'react-native';

/**
 * Text roles (Apple text style sizes). Every Text in the app uses one of these.
 * Changing numbers (life, counts, timers) add `numbers` for tabular digits.
 */

/** iOS: SF Rounded. Android: system font until the bundled rounded font arrives (decision 4). */
export const roundedFamily = Platform.select({ ios: 'ui-rounded', default: undefined });

export const type = {
  screenTitle: { fontSize: 22, fontWeight: '600' },
  cardTitle: { fontSize: 17, fontWeight: '600' },
  /** Sheet and settings page titles in the top bar (step 13: bigger and bolder than cardTitle). */
  sheetTitle: { fontSize: 20, fontWeight: '700' },
  heroTitle: { fontSize: 17, fontWeight: '700' },
  rowTitle: { fontSize: 15, fontWeight: '600' },
  button: { fontSize: 15, fontWeight: '600' },
  body: { fontSize: 15, fontWeight: '400' },
  caption: { fontSize: 12, fontWeight: '400' },
  badge: { fontSize: 11, fontWeight: '700', letterSpacing: 0.4, textTransform: 'uppercase' },
  /** "AetherGate" on the launch screen (Swift: largeTitle, bold). */
  largeTitle: { fontSize: 34, fontWeight: '700' },
  /** Big rounded numbers (style guide). */
  display: { fontSize: 38, fontWeight: '800', fontFamily: roundedFamily },
} as const satisfies Record<string, TextStyle>;

export const numbers: TextStyle = { fontVariant: ['tabular-nums'] };

/** Caps how far system text size can grow per role, so layouts do not break. */
export const maxFontScale = 1.6;
