# 07. Hard parts and how we handle them

Ranked from riskiest to least. Each one says what is hard, the plan, and how we know it works.

## 1. Seat gestures (highest risk)

**What is hard:** one seat has, at the same time: two tap halves, hold-to-repeat on each half, a pan that can go four ways with a live "options slide up" reveal, a reorder handle with long-press-then-drag, buttons that appear on death, and VoiceOver actions. SwiftUI resolves these with `simultaneousGesture` and `highPriorityGesture`. React Native needs the same rules set up explicitly, and a mistake feels laggy or "eats" taps.

**Plan:**
- Use react-native-gesture-handler v2 with `Gesture.Exclusive` / `Simultaneous` / `Race` to copy the Swift priorities: reorder handle wins over seat pan; seat pan (28 pt minimum) runs alongside the tap halves; hold repeat cancels when the finger lifts or moves into a pan.
- The reveal follows the finger on the UI thread with a Reanimated shared value; only the final open or close calls into the game store.
- Hold repeat runs on a JS timer with the exact schedule from `rules/holdRepeat.ts` (tested).
- Build this first as its own PR (PR 4) and try it on a real iPhone and a mid-range Android phone before anything else is built on top.

**Done when:** a 6-player table can be tapped, held, swiped every direction and reordered on both phones with no missed taps and no accidental swipes.

## 2. The sideways table and per-seat rotation

**What is hard:** the whole table is rotated 90 degrees inside a portrait screen, and far-side seats are turned another 180. Swipe directions must be relative to the player looking at their seat ("swipe up" means away from them). Gesture translations in rotated views are not consistent across iOS and Android.

**Plan:** do not trust the platform. Each seat knows its total rotation (90 or 270 degrees). We rotate the raw finger movement back into the seat's own frame with a tiny rotation formula before checking thresholds. Same code on both platforms. Safe-area insets get the same remap as Swift (top/left/bottom/right shifted one step). The hub point is computed from measured seat frames, as today.

**Done when:** on both phones, every seat's "up" opens options from that player's point of view, at 2, 3, 4, 5 and 6 players and every layout style.

## 3. Instant tap feedback (haptic + click)

**What is hard:** every life change plays a light haptic and the iOS keyboard click (system sound 1104), up to 25 times a second during speed count. Swift found that custom audio caused tap lag, so it uses the system click. Expo cannot play iOS system sounds directly, and Android haptics vary a lot by phone.

**Plan:** preload a very short click file with expo-audio once and replay it; fire the haptic and sound before the state update. Measure on a real device. Fallback 1: a tiny Expo native module that calls `AudioServicesPlaySystemSound(1104)` on iOS and `performHapticFeedback(KEYBOARD_TAP)` on Android (both are a few lines). Fallback 2: haptic only on Android.

**Done when:** holding a half at full speed feels as snappy as the Swift app on the same iPhone.

## 4. Fonts and icons on Android

**What is hard:** SF Rounded and SF Symbols are Apple-only.

**Plan:** decision 4. One `<Icon>` component with a name table mapping each of the ~40 icons used today to an SF Symbol (iOS) and a Material Symbol (Android). One rounded font choice for Android numbers. The resign skull and logo are our own images and work everywhere.

## 5. Controls React Native does not have

**What is hard:** SwiftUI gives `ColorPicker`, `Stepper`, `Menu`, menu-style `Picker`, `Form`, `Toggle`, `ContentUnavailableView`, sheets with detents, numeric text transitions.

**Plan:** themed components in `ui/components/` (see design system): our own Stepper and Segmented; zeego for native menus; reanimated-color-picker inside a sheet for seat colors; expo-router modals for sheets; Reanimated for the number roll and the word-by-word quip. These are small and get built once, before the settings screens.

## 6. Firebase on Android and App Check

**What is hard:** native Firebase does not run in Expo Go; Android needs its own registration, signing certificate fingerprint and Play Integrity for App Check. Feedback writes fail if App Check is not set up right.

**Plan:** development builds from the start. A dedicated PR (PR 11) with the console checklist. App Check debug tokens for dev builds on both platforms. Test sending feedback from a release-signed Android build on Play internal testing before launch.

## 7. Android closes apps in the background

**What is hard:** on Android, switching to another app mid-game can quietly end the app. Today the game in progress lives only in memory, so the table would be lost.

**Plan:** decision 3, save the game in progress (small).

## 8. Shake detection on Android

**What is hard:** iOS reports shakes; Android does not.

**Plan:** `useShake` reads the accelerometer at about 50 Hz while the play screen is focused and the setting is on, and fires when acceleration goes above about 2.5 g a few times within half a second; plus the same 1.2 s cool-down as Swift. Tune on real phones. Sensor stops when leaving the table to save battery.

## 9. Bringing over existing iPhone data (only if you want it)

**What is hard:** SwiftData stores players, pods and games in an Apple database file with its own internal table names. Reading it from React Native needs a small iOS-only module and a one-time conversion.

**Plan:** recommended to skip (decision 1). If you want it later: an Expo module that opens `default.store` with Core Data on first launch, copies rows into the new database, then marks itself done. Settings in UserDefaults are easy to read with the same module since we kept the key names.

## 10. Smaller items to watch

- **Text size scaling:** Swift seats use `@ScaledMetric`. We multiply seat font sizes by `PixelRatio.getFontScale()` with a cap, and use shrink-to-fit so big life totals still fit.
- **Underline color for 6 and 9:** `textDecorationColor` is iOS-only; on Android the underline uses the text color, which is the same color anyway.
- **Colored glow on Android:** see design system; fallback is no glow.
- **Keeping the screen on:** `expo-keep-awake` only while the play table is on screen (step 11). Any sheet over it, or any other screen, sleeps as normal.
- **Performance at 6 seats:** each seat subscribes only to its own slice of the store (Zustand selectors), so a tap on one seat does not redraw the other five.
- **Victory sparkles and breathing glow:** Reanimated loops; turned off with Reduce Motion.
- **iPad and Android tablets:** layout already scales; check once on an iPad and a tablet emulator.
