# AetherGate rebuild blueprint (React Native + Expo)

This folder is the plan for rebuilding AetherGate, the Commander life tracker, so it runs on **iPhone and Android** from one codebase. It was written by reading the whole Swift app in [`scratchloco/aethergate`](https://github.com/scratchloco/aethergate) (`main`, which includes PRs #1 to #5).

Nothing here is code yet. Once you approve it, the next step is to set up the empty Expo project, then port the app piece by piece in small pull requests.

## The short version

- **What we keep:** every rule, screen, gesture, setting, quip, stat and the orange-on-black look. A player who knows the iPhone app should not notice anything missing.
- **How:** React Native with Expo, written in TypeScript. The game rules become plain functions with their own tests, so they can be checked without a phone. Screens sit on top of those rules.
- **Order:** rules and tests first, then the play screen, then menus and settings, then Firebase and Scryfall, then store release. About 13 small pull requests. See [08-port-plan.md](08-port-plan.md).
- **Biggest risk:** the seat gestures (tap halves, hold-to-count, swipes in four directions, drag to reorder, all on seats that are rotated to face each player). We build and test that on real phones early, before the rest of the screens.

## How to read this

| File | What it covers |
|---|---|
| [01-architecture.md](01-architecture.md) | The tools we use, how the code is organized, and a Swift to React Native map for every part |
| [02-game-rules.md](02-game-rules.md) | Every game rule, written as a spec: life, poison, commander damage, partners, death and revive, finish places, recording, early endings |
| [03-screens-and-flows.md](03-screens-and-flows.md) | Every screen, popup and gesture, with timings, and the order overlays stack in |
| [04-settings-and-data.md](04-settings-and-data.md) | Every setting with its default, saved data (players, pods, games, stats), quip pools |
| [05-services.md](05-services.md) | Firebase (analytics, feedback, App Check), the Scryfall client, the full analytics event list |
| [06-design-system.md](06-design-system.md) | The design tokens (one orange, four text strengths, 8/12/16 corners, popup recipe, buttons, spacing, motion) as a TypeScript theme |
| [07-hard-parts.md](07-hard-parts.md) | The parts that are tricky in React Native, and the plan for each |
| [08-port-plan.md](08-port-plan.md) | The pull request order, what each one delivers, and how we check it |

## Decisions for you

These change what the app does or how it ships, so they are yours. Each has a recommendation; the plan assumes the recommendation unless you say otherwise.

| # | Question | Recommendation |
|---|---|---|
| 1 | Should players and match history on current TestFlight phones carry over to the new app? | **No.** It is a beta. A carry-over tool for iPhone data is possible but costly (see 07-hard-parts.md, item 9). |
| 2 | Same App Store app (bundle id `com.aethergate.AetherGate`) so testers get the new version as an update? | **Yes.** Android gets its own id, `com.aethergate.app`. |
| 3 | Save the game in progress so it survives the app being closed? Today it is lost. Android closes background apps much more often than iPhone. | **Yes.** Small addition, big help on Android. |
| 4 | Icons and the round number font: Apple's own (SF Symbols, SF Rounded) only exist on iPhone. | **iPhone keeps SF Symbols and SF Rounded; Android uses Google's Material Symbols and a free rounded font.** One icon list maps both. |
| 5 | Fix two small quirks found while reading the code? (a) Timer length shows "1m" when the real default is 90 seconds. (b) "Resume Game" actually starts a fresh game with your last pod. | **Yes:** add a 90 s option, and rename the card to "Play last pod" (or make it truly resume, if you say yes to #3). |

## Ground rules for the rebuild

1. **Same behavior first, improvements later.** Each PR ports what exists. Quirk fixes only where you approve them (decision 5).
2. **Rules are tested before screens use them.** All 38 existing Swift tests get a TypeScript twin.
3. **Design tokens only.** No raw colors, opacities, corners, spacing or animation numbers in screens. Same rule as the Swift app.
4. **Every PR is small enough to review** and runs on both an iPhone and an Android phone before it merges.
