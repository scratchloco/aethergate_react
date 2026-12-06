# 01. Architecture

## Plain-language summary

The Swift app is one big piece: rules, screens and storage are mixed into the same files in places. In the rebuild we split it into layers so each can be checked on its own:

1. **Rules** (`src/rules/`): plain TypeScript functions. "Here is the table, a player took 3 commander damage, what is the table now?" No screens, no phone needed. Tested with Jest on every PR.
2. **Stores** (`src/state/`): hold the current game and the settings, call the rules, and tell the screens to redraw.
3. **Storage** (`src/storage/`): saves settings, players, pods, games and stats on the phone.
4. **Services** (`src/services/`): talk to the internet (Scryfall, Firebase).
5. **Screens and components** (`app/`, `src/ui/`): what you see and touch.

## Tool choices

| Need | Choice | Why |
|---|---|---|
| App framework | **Expo** (latest stable SDK at scaffold time), React Native new architecture | One codebase for iOS and Android; Expo handles builds, icons, splash, permissions and store uploads |
| Language | **TypeScript**, strict mode | Catches mistakes before running |
| Navigation | **expo-router** (file-based), modal routes for sheets | Matches the SwiftUI sheet and push style |
| Game and settings state | **Zustand** stores with **Immer** | Small, simple; immutable snapshots make Revive (restore a saved table) cheap and safe |
| Gestures | **react-native-gesture-handler** v2 | Native gesture recognizers; supports tap, long press, pan and running them together like SwiftUI does |
| Animation | **react-native-reanimated** | Runs on the UI thread so swipes and reveals stay smooth |
| Saved data (players, pods, games, stats) | **expo-sqlite** + **Drizzle ORM** | Real database with transactions, so recording a game and updating stats happen together or not at all |
| Settings and small values | **expo-sqlite kv-store** (was react-native-mmkv; changed in the storage step) | Synchronous key/value store, the UserDefaults equivalent. Unlike MMKV it runs in Expo Go, so every step stays testable on a phone without our own build, and it is the store Expo recommends |
| Haptics | **expo-haptics** | Light, medium, heavy and success feedback on both platforms |
| Tap click sound | **expo-audio** with a short bundled click, preloaded | iOS system sound 1104 is not reachable from Expo; see 07-hard-parts.md |
| Keep screen awake during play | **expo-keep-awake** | Same as `isIdleTimerDisabled` |
| Hide status bar, Android nav bar | **expo-status-bar**, **expo-navigation-bar** | Full-screen table |
| Shake to roll | **expo-sensors** (Accelerometer) | Android has no shake event; we detect it ourselves |
| Firebase | **@react-native-firebase** (app, analytics, firestore, app-check) | Official native SDKs; needs an Expo development build (not Expo Go) |
| Native menus (commander favorites) | **zeego** (wraps native iOS/Android menus) | SwiftUI `Menu` equivalent |
| Color picker | **reanimated-color-picker** in our own sheet | RN has no built-in color picker |
| Icons | **expo-symbols** (SF Symbols) on iOS, **Material Symbols** on Android, behind one `<Icon name>` component | See decision 4 in the README |
| Images (commander art, dice, logo) | **expo-image** | Caching and fast decode |
| Tests | **Jest** + **@testing-library/react-native**; **Maestro** for a few on-device flows later | Rules tests run in CI on every PR |
| Builds and releases | **EAS Build** and **EAS Submit** | Built in the cloud, no Xcode needed. Dev ids during development, real ids only at launch (see "App ids and builds" in the README) |
| Lint and format | ESLint (expo config) + Prettier, plus a custom lint rule that blocks raw colors and numbers in UI files | Same "tokens only" guard as `check-design-token-drift.py` |

## Folder layout

```
app/                         expo-router screens
  _layout.tsx                root: theme, fonts, stores, Firebase init
  index.tsx                  launch screen (SessionLaunchView)
  play.tsx                   play table (RootView + ContentView + PlayView)
  setup.tsx                  New Game Setup (modal)
  pods/select.tsx            Select Pod (modal)
  settings/…                 Settings hub and detail screens (modal stack)
  help/…                     Help hub and topics
  history/…                  Game History list and detail
src/
  rules/                     pure game logic + tests (no React)
    game.ts                  GameState type + all actions
    commanderDamage.ts
    elimination.ts
    recording.ts             match recording + career stats math
    holdRepeat.ts            speed count timing
    lifeMarks.ts             6/9 underline rule
    clock.ts                 game clock format
    quips.ts                 pools, NSFW filter, weighting, catalog merge
    layout.ts                table layouts for 2 to 6 players
    roulette.ts              go-first roulette order and spin math
    __tests__/
  state/                     Zustand stores (gameStore, settingsStore, uiStore)
  storage/                   sqlite schema (Drizzle), key/value keys, repositories
  services/                  scryfall.ts, telemetry.ts, feedback.ts, firebase.ts
  ui/
    theme/                   tokens.ts (see 06-design-system.md)
    components/              Button, Row, Card, Chip, Popup, Toggle, Segmented, Stepper, Icon…
    play/                    Seat, TapHalf, SeatOptionsGrid, HubButton, overlays…
  content/                   quip catalogs, help text
assets/                      logo, dice faces, skull, click sound, fonts, app icons
```

## Swift to React Native map

| Swift file(s) | What it does | Rebuild |
|---|---|---|
| `GameState.swift`, `Player.swift` | Table state, life, poison, commander damage, death, revive, resets | `src/rules/game.ts` (pure) + `state/gameStore.ts` |
| `RecordedMatchModels.swift` | Saved games, seats, commander stats, recording and retracting | `rules/recording.ts` (math) + `storage/matches.ts` (sqlite) |
| `PlayerProfileModels.swift` | Players, pods, pod seats, session prefs, "Me" bootstrap, seat-from-profile | `storage/profiles.ts`, `storage/pods.ts`, `storage/sessionPrefs.ts` |
| `AppSettings.swift`, `QuipLine.swift`, `QuipCatalog+GameState.swift` | All settings, quip pools and catalogs | `state/settingsStore.ts` (kv-store) + `rules/quips.ts` + `content/quips.ts` |
| `PlayTableLayout.swift`, `TableLayoutPickerSheet.swift` | Seat layouts for 2 to 6 players, 5 styles | `rules/layout.ts` + `ui/play/TableGrid.tsx` + `app/settings/layout.tsx` |
| `PlayView.swift`, `ContentView.swift`, `RootView.swift` | Table, hub, overlay stack, observers (victory, pace, shake, recording) | `app/play.tsx` + `ui/play/*` + `state/uiStore.ts` |
| `PlayerSeat*.swift`, `SeatTapHalfViews.swift`, `SeatOptionsGridPanel.swift` | A seat: tap halves, hold repeat, swipes, modes, death, options grid | `ui/play/Seat/*` (split by mode) |
| `SeatReorderController.swift` | Long-press drag to swap seats | `ui/play/useSeatReorder.ts` |
| `SeatSwipeHintCoordinator.swift` | First-time bounce hint | `ui/play/useSwipeHint.ts` |
| `HubActionWheelOverlay.swift` | Shortcut wheel, game clock, countdown overlay | `ui/play/ShortcutWheel.tsx`, `CountdownOverlay.tsx` |
| `StartingPlayerRouletteCoordinator.swift`, `QuipWordStaggerView.swift` | Go-first roulette | `rules/roulette.ts` + `ui/play/useRoulette.ts` + `WordStagger.tsx` |
| `DiceRollOverlay.swift`, `DiceShakeModifier.swift`, `GraphicDieViews.swift`, `ShakeDetector.swift` | Dice popup, shake | `ui/play/DicePopup.tsx` + `useShake.ts` |
| `VictoryCelebrationOverlay.swift`, `PaceNudgeOverlay.swift` | Win screen, slow-play nudge | `ui/play/VictoryOverlay.tsx`, `PaceNudge.tsx` |
| `LifeHaptics.swift` | Haptics and click | `ui/feedback.ts` |
| `SessionLaunchView.swift` | Launch screen, New Game Setup, Select Pod | `app/index.tsx`, `app/setup.tsx`, `app/pods/select.tsx` |
| `CommanderPickerView.swift`, `AddFavoriteCommanderSheet.swift` | Scryfall search, partner, background | `ui/commander/CommanderPicker.tsx` |
| `ScryfallClient.swift` | Scryfall API | `services/scryfall.ts` |
| `Settings*.swift`, `SettingsComponents.swift` | Settings hub and pages, shared controls, feedback form | `app/settings/*`, `ui/components/*` |
| `TaggedQuipsPoolEditorView.swift`, `LaunchLogoSecretQuipsEditorView.swift` | Quip editors | `app/settings/quips/*` |
| `ProfilePodEditors.swift`, `ProfilePickerSheet.swift` | Player and pod managers and editors | `app/settings/people/*` |
| `GameHistoryView.swift` | History list and detail | `app/history/*` |
| `Help*.swift` | Help screens | `app/help/*` + `content/help.ts` |
| `AnimatedLogoLoaderView.swift` | Logo dot loader | `ui/components/LogoLoader.tsx` |
| `FeedbackSubmissionService.swift` | Feedback to Firestore with 15 s timeout | `services/feedback.ts` |
| `Telemetry.swift` | Analytics events and user properties | `services/telemetry.ts` (same event names) |
| `AetherGateApp.swift` | Firebase, App Check, database setup | `app/_layout.tsx` + `services/firebase.ts` |
| `Theme.swift` | Design tokens | `ui/theme/tokens.ts` |
| `PrivacyInfo.xcprivacy`, `AetherGate.entitlements` | iOS privacy manifest, App Attest | `app.config.ts` (`ios.privacyManifests`, `ios.entitlements`) |
| `firebase/` | Firestore rules, feedback email function | Unchanged; already accepts `platform: "android"` |

## App-wide settings to carry over

| Swift | Rebuild |
|---|---|
| Portrait only, iPhone and iPad, requires full screen | Phones portrait (`orientation: "portrait"`). Tablets and unfolded foldables turn freely and support split screen: iPad via `requireFullScreen: false`, Android at runtime (`src/ui/orientation.ts`) |
| Dark mode forced | `userInterfaceStyle: "dark"`, theme ignores system light mode |
| Status bar hidden | Hidden on play screen and app-wide, like today; Android nav bar hidden on the play screen |
| Screen stays awake only on the play table | `activateKeepAwakeAsync` in `app/play.tsx` while the table is focused; Settings, setup and every sheet sleep normally |
| One accent tint at the root | Theme provider; native controls (switches, alerts on iOS) tinted with the accent |
| Version `0.1.0`, beta badge while major is 0 | Same version scheme in `app.config.ts`, read with `expo-application` |
