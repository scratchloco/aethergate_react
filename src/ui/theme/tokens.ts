/**
 * AetherGate design tokens: one accent color on pure black.
 *
 * Screens and components use these values instead of typing raw colors, opacities,
 * corner radii, spacing or animation numbers. Port of Theme.swift; see
 * docs/blueprint/06-design-system.md for the rules.
 */

const ACCENT = '#FF9F0A';

/** Adds an alpha channel to a 6-digit hex color: alpha('#FF9F0A', 0.5) -> '#FF9F0A80'. */
export const alpha = (hex: string, a: number): string =>
  hex +
  Math.round(a * 255)
    .toString(16)
    .padStart(2, '0')
    .toUpperCase();

/** The only allowed strengths for the accent (and for a seat's own color). */
export const opacity = {
  // Text
  primary: 1,
  secondary: 0.75,
  tertiary: 0.55,
  disabled: 0.4,
  // Lines
  lineStrong: 1,
  lineStandard: 0.45,
  lineSubtle: 0.35,
  // Fill
  fillFaint: 0.08,
  // Interaction
  pressed: 0.78,
  /** Hint text on a full-screen overlay (white at this strength). */
  overlayHint: 0.7,
} as const;

export const color = {
  /** The one brand color: Apple system orange, dark variant. */
  accent: ACCENT,
  /** Every background, sheet and list. */
  field: '#000000',
  /** Errors and destructive actions. The only red in the app. */
  danger: '#FF453A',
  /** Text on full-screen dimmed overlays only. */
  overlayText: '#FFFFFF',
  /** Dim layer behind full-screen overlays and popups. */
  scrim: 'rgba(0,0,0,0.55)',
  text: {
    primary: ACCENT,
    secondary: alpha(ACCENT, opacity.secondary),
    tertiary: alpha(ACCENT, opacity.tertiary),
    disabled: alpha(ACCENT, opacity.disabled),
  },
  line: {
    strong: ACCENT,
    standard: alpha(ACCENT, opacity.lineStandard),
    subtle: alpha(ACCENT, opacity.lineSubtle),
  },
  fillFaint: alpha(ACCENT, opacity.fillFaint),
} as const;

export const space = {
  none: 0,
  xxs: 2,
  xs: 4,
  s: 8,
  m: 12,
  l: 16,
  xl: 24,
  xxl: 32,
  page: 20,
} as const;
export const radius = { small: 8, medium: 12, large: 16 } as const;
export const stroke = {
  hairline: 1,
  standard: 1.5,
  selected: 2,
  highlight: 3,
  highlightHeavy: 4,
} as const;
export const tap = { minimum: 44, iconButton: 48, row: 52 } as const;

/** Floating things glow orange instead of casting gray shadows. */
export const glow = {
  popup: { color: alpha(ACCENT, 0.15), radius: 16, y: 6 },
  celebration: { color: alpha(ACCENT, 0.45), radius: 16, y: 4 },
} as const;

/** Animation curves. Springs use SwiftUI terms and are converted in motion.ts when needed. */
export const motion = {
  quick: { type: 'spring', response: 0.28, damping: 0.86 },
  standard: { type: 'spring', response: 0.35, damping: 0.82 },
  playful: { type: 'spring', response: 0.45, damping: 0.72 },
  fade: { type: 'timing', duration: 220, easing: 'easeInOut' },
  fadeSlow: { type: 'timing', duration: 400, easing: 'easeInOut' },
  press: { type: 'timing', duration: 120, easing: 'easeOut' },
} as const;

/**
 * Fixed sizes: page content width (tablets), popup width, launch logo height (Swift: 96),
 * splash logo width (same as `imageWidth` of expo-splash-screen in app.config.ts).
 */
export const layout = {
  contentMaxWidth: 420,
  popupMaxWidth: 380,
  logoHero: 96,
  splashLogo: 200,
} as const;

/**
 * Window widths (points on iOS, dp on Android) where layouts change, from Google's window
 * size classes. Below `medium` is the phone layout. `largeScreen` is tested against the
 * window's shorter side: tablets and unfolded foldables, never a phone in any orientation.
 */
export const breakpoint = { medium: 600, expanded: 840, largeScreen: 600 } as const;
