# 06. Design system in React Native

Port of `Theme.swift` and the design-system skill from PR #4. The rules do not change; only the syntax does.

## Plain-language summary

- **One orange** (#FF9F0A, which is 255,159,10) on **pure black**, everywhere. Dark mode only.
- Orange is used at only a few strengths: text at 100%, 75%, 55% or 40%; lines at 100%, 45% or 35%; faint fills at 8%.
- Corners are 8, 12 or 16. Spacing is 4, 8, 12, 16, 24, 32 (plus 20 for page sides and popup insides).
- One **solid orange button** for the main action on a screen; every other button is an **orange outline**.
- Popups: black panel, 16 corners, full orange 1.5 pt outline, soft orange glow, over a 55% black dim.
- White text only on full-screen dim overlays (timer, slow-play nudge).
- A lint rule stops raw colors, opacities, corners, spacing or animation numbers in screen files.

## `src/ui/theme/tokens.ts`

```ts
const ACCENT = '#FF9F0A'
const alpha = (hex: string, a: number) =>
  hex + Math.round(a * 255).toString(16).padStart(2, '0')

export const opacity = {
  primary: 1, secondary: 0.75, tertiary: 0.55, disabled: 0.4,   // text
  lineStrong: 1, lineStandard: 0.45, lineSubtle: 0.35,          // lines
  fillFaint: 0.08,                                              // fill
  pressed: 0.78,                                                // interaction
  overlayHint: 0.7,                                             // white hint on overlays
} as const

export const color = {
  accent: ACCENT,
  field: '#000000',
  danger: '#FF453A',            // Apple system red, dark variant (one red in the app)
  overlayText: '#FFFFFF',       // full-screen overlays only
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
} as const

export const space = { xxs: 2, xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 32, page: 20 } as const
export const radius = { small: 8, medium: 12, large: 16 } as const
export const stroke = { hairline: 1, standard: 1.5, selected: 2, highlight: 3, highlightHeavy: 4 } as const
export const tap = { minimum: 44, iconButton: 48 } as const

export const glow = {
  popup: { color: alpha(ACCENT, 0.15), radius: 16, y: 6 },
  celebration: { color: alpha(ACCENT, 0.45), radius: 16, y: 4 },
} as const

// Reanimated configs. SwiftUI spring(response, damping) is converted once in motion.ts.
export const motion = {
  quick:    { type: 'spring', response: 0.28, damping: 0.86 },  // taps, toggles
  standard: { type: 'spring', response: 0.35, damping: 0.82 },  // panels, sheets, layout
  playful:  { type: 'spring', response: 0.45, damping: 0.72 },  // dice, victory, roulette
  fade:     { type: 'timing', duration: 220, easing: 'easeInOut' },
  fadeSlow: { type: 'timing', duration: 400, easing: 'easeInOut' },
  press:    { type: 'timing', duration: 120, easing: 'easeOut' },
} as const
```

Notes:

- **Seat colors** come from each player (default = accent). On a seat, "text at 75%" means the seat's own text color at 75%, using the same `opacity` values.
- **Springs:** SwiftUI describes springs by response and damping; Reanimated uses mass, stiffness and damping. `motion.ts` converts (stiffness = (2 pi / response)^2, damping = 2 x dampingFraction x sqrt(stiffness), mass 1) so the feel matches.
- **Glow:** iOS uses `shadowColor/Radius/Offset`. Android has no colored shadow on plain views; we use `boxShadow` (supported in the new architecture, RN 0.76+) and check it on a real Android phone. Fallback: no glow on Android.
- **Large screens:** `breakpoint` (600 / 840, shorter side 600 for a large screen) and `screenClass.ts` sort the current window into compact (phone), medium and expanded. Layouts follow the window, never the device type, so a tablet in a narrow split screen gets the phone layout. Compact is always today's phone layout.
- **Corners:** SwiftUI `.continuous` corners are slightly smoother than RN's plain rounded corners. On iOS we set `borderCurve: 'continuous'`; Android draws normal rounded corners. Close enough; noted, not a blocker.

## Typography

Apple text styles become named roles. Sizes are Apple's defaults; RN scales them with the system text size (`allowFontScaling`, capped by `maxFontSizeMultiplier` per role so layouts do not break).

| Role | Size / weight | Swift style |
|---|---|---|
| `screenTitle` | 22 semibold | `.title2.semibold` |
| `cardTitle` | 17 semibold (hero: bold) | `.headline` |
| `rowTitle`, `button` | 15 semibold | `.subheadline.semibold` |
| `body` | 15 regular | `.subheadline` |
| `caption` | 12 regular | `.caption` |
| `badge` | 11 bold, letter spacing 0.4, often uppercase | `.caption2.bold` |
| Changing numbers | add `fontVariant: ['tabular-nums']` | `.monospacedDigit()` |

**Play table and overlays** use the rounded font, sized from the seat (life about 70, name about 29, death line about 30, side glyphs 30, burst chip 20) or fixed for overlays (countdown 56, victory 38, pace 32, d20 number 27). iOS: SF Rounded via `fontFamily: 'ui-rounded'`. Android: a bundled open-license rounded font (decision 4). Shrink-to-fit uses `adjustsFontSizeToFit` with `numberOfLines`.

## Components (`src/ui/components/`)

| Component | Recipe |
|---|---|
| `PrimaryButton` | accent fill, black label (`button` role), 16 vertical padding, min height 44, radius 12, full width or label width. One per screen |
| `SecondaryButton` | no fill, `line.standard` hairline, `text.primary` label, same sizes |
| Button states | pressed 78% opacity with `press` motion; disabled 40%; light haptic on press |
| `IconButton` | 48 x 48 hit area, 44 minimum |
| `Row` | 12 padding, min height 52, radius 12, `line.standard` hairline, title, optional caption subtitle at 75%, chevron at 55% |
| `Card` | 16 padding, radius 16, `fillFaint` for sections or clear for action cards, `line.standard` hairline (`line.strong` for the hero) |
| `SettingsSection` | title above, card body with `fillFaint` fill and `line.subtle` 1.5 pt outline, optional footer at 55% |
| `Chip` | radius 12, `line.standard` hairline; selected: `line.strong` at 2 |
| `Segmented` | row of chips, min height 48 |
| `Badge` | `badge` text, 8 by 4 padding, pill, `line.standard` hairline |
| `Popup` | `field` fill, radius 16, `line.strong` 1.5 outline, popup glow, 20 padding, max width 340 to 420, over `scrim`, tap scrim to close |
| `FullScreenOverlay` | `scrim`, white text, hint at 70% white |
| `Toggle` | RN `Switch` tinted accent (track on = accent) |
| `Stepper` | our own: minus / value / plus as chips (RN has none) |
| `Menu` | zeego native menu |
| `Sheet` | expo-router modal; black background; bold 20 pt title (`sheetTitle`); back chevron at 100% in a 44 pt circle with a full-strength hairline, top-left; action (Done, Save, Start, +) top-right as a filled accent pill with black text; bar inset 16 pt from the sheet edges (step 13) |
| Lists | black rows, `line.subtle` separators |
| `Icon` | one name list mapped to SF Symbols (iOS) and Material Symbols (Android); filled by default; tinted like the text next to it; chevrons at 55%. Our own SVGs (assets/icons, e.g. the poison drop from step 13) are tinted the same way on both platforms |
| `LogoLoader` | base logo with four dots lighting in sequence (inline: random order, 225 ms per frame, 28 pt; standard: ordered, 450 ms, 48 pt; launch hero 550 ms, 96 pt) |

## Review checklist (same as Swift, enforced in PR review and by lint)

- No raw hex, `rgba(...)`, `'white'` (outside overlays) or opacity numbers in UI files.
- Corners 8, 12 or 16 (seats excepted).
- Gaps and padding on the 4/8/12/16/24/32 scale, 20 for page sides.
- At most one primary button per screen.
- Everything tappable at least 44 pt.
- Animations use a `motion` token (long decorative loops get a named constant).
- Text uses a role; changing numbers use tabular digits.
