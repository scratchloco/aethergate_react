# 08. Port plan: pull requests in order

Small PRs, each one reviewable and runnable. Rules and tests first, then the play screen, then menus and settings, then Firebase, then store release. Every PR after PR 0 runs the Jest suite in CI; every PR from PR 4 on is tried on a real iPhone and a real Android phone with a development build before merge.

## Plain-language summary

| Stage | PRs | What you can try at the end |
|---|---|---|
| Foundation | 0 to 3 | Nothing to tap yet; the rules are proven by about 60 automated tests |
| Play screen | 4 to 7 | A full game at the table: life, poison, commander damage, death, revive, hub, shortcuts, history saving |
| Getting in and settings | 8 to 9 | Launch screen, new game setup, pods, players, settings, quips, history, help |
| Polish and new play features | 11 to 13 | Table polish and partner split, Two-Headed Giant, home and settings cleanup (added by Casper after step 9) |
| Test build | 14 | "AetherGate Dev" installed from EAS next to the Swift app, with sound |
| Online pieces | 15 | Analytics, Bug / Feedback (step 10, commander search, was dropped) |
| Voice | 15.5 | Two voices: Spicy (default) and Clean (opt-in) for every line of app text (added by Casper before step 16) |
| Ship | 16 | TestFlight and Google Play internal testing builds (final step) |

## The PRs

| # | PR | Delivers | Checked by |
|---|---|---|---|
| 0 | **Scaffold** (next step after this blueprint is approved) | Expo app with TypeScript, expo-router, dev client, ESLint + Prettier + tokens lint rule, Jest, GitHub Actions CI, `tokens.ts`, `app.config.ts` (portrait, dark, hidden status bar, version 0.1.0, dev ids `com.aethergate.AetherGate.dev` / `com.aethergate.app.dev` with "AetherGate Dev" name, real ids only in the production profile), EAS profiles (development, preview, production) | CI green; dev build from EAS installs next to the current app and opens a black screen with the logo on both phones |
| 1 | **Game rules** | `rules/game.ts` and friends: seats, life, poison, commander damage in and out, partners, pending death, Did you Die, resign, revive, elimination order, finish places, resets, resize, swap, progress and unfinished checks | Port of all 16 `GameStateTests` + new edge-case tests |
| 2 | **Recording and small rules** | `rules/recording.ts` (last standing, chosen winner, draw, skip, retract, career and commander stats), `holdRepeat`, `lifeMarks`, `clock`, `quips` (pools, NSFW, weighting, merge), `layout` (all styles), `roulette` order, hub wheel settings rules | Port of all 10 `MatchRecordingTests` + the 3 wheel tests + new tests |
| 3 | **Storage and stores** | SQLite schema with Drizzle and migrations, repositories for players, pods, matches, stats (with transactions); key/value settings store (expo-sqlite kv-store) with every key and default; "Me" bootstrap; game store wiring rules to storage | Repository tests on an in-memory database |
| 4 | **Play table: seats** | Rotated table, all layouts, seat chrome, life and name, tap halves, hold repeat, tap burst chip, 6/9 underline, distraction free, haptics and click, text scaling, Reduce Motion | On-device test of hard parts 1 to 3 |
| 5 | **Play table: modes** | All swipes; commander received and dealt with partner bands; toxic mode; seat options grid (Profile and Commander as placeholders); resign; Did you Die?; death quip stagger; Revive; victory overlay; recording hooked up | Play a full 4-player game to a winner on both phones; history row exists |
| 6 | **Hub, menu and shortcuts** | Hub button (tap, hold, return arrow), Menu, Who won? popup, restart / rematch / new game / return home, shortcut wheel with game clock, dice popup, shake, countdown, pace nudge, go-first roulette | Each overlay opened and closed; z-order matches the table in 03 |
| 7 | **Reorder, hint, layouts** | Seat reorder drag, first-time swipe hint and replay, table layout picker, in-progress game save (decision 3) | Swap seats mid-game keeps all damage; hint runs once |
| 8 | **Launch and setup** | Launch screen with logo secret lines, Resume Game (restores the saved game) and Play last pod, New Game Setup, manual starting life, Select Pod, player picker, seat color sheet, profile link from seat | Start a game every way: new, pod, resume |
| 9 | **Settings, people, history, help** | Settings hub and General, Play shortcuts, Quips (+ editors, secret editor), Pod People (Player Manager, player editor with stats, Pod Manager, pod editor), Game History list and detail, Help pages, version footer | Change every setting and see it take effect at the table |
| 10 | ~~**Scryfall**~~ (dropped) | Dropped (Casper, step 9): commander selection is not brought into the rebuild because few players use it. No commander picker, Add Commander sheet, seat Commander menu or profile favorites. Commander damage tracking is unchanged. | n/a |
| 11 | **Table polish and partner split** | Screen stays awake only on the play table (normal sleep on Settings, setup and other screens); audit every background for true OLED black (#000000); remove "Swipe up to return" from Commander Damage Dealt; partner split on the fly: no partner setup before the game, every seat starts with one commander damage tracker, and Add Partner in the swipe-up seat options splits that seat into two trackers mid-game (Remove Partner undoes it) | Rules tests for splitting (damage so far stays on the first commander); wake lock checked on device |
| 12 | **Two-Headed Giant** | One-tap 2HG toggle (4 or 6 players) that pairs neighboring seats into teams. Official rules only (Casper): shared team life starting at 30, shared team poison (15 loses), and commander damage handled as the Comprehensive Rules say, checked against rules 810 and 903 when the step starts. Team death, victory and history recording | Rules tests for team life, elimination and recording; play a 2HG game on device |
| 13 | **Home and settings cleanup** | Quickstart from Pod moves into New Game Setup; Play last pod removed from the launch screen; more prominent sheet titles and top-bar buttons (Done, Close, Save, Start) with more space from the sheet edge; hidden Dev Mode (tap the version 5 times) that shows a Developer Settings row holding the Style Guide; Game History row on the main Settings page; deck links removed from players | Each change checked on a phone; contrast and screen-reader labels checked |
| 14 | **Test build** | EAS development build "AetherGate Dev" installed on Casper's iPhone next to the Swift app; sound (tap click) turned on | Installs and plays a full game outside Expo Go |
| 15 | **Firebase** | Analytics wrapper with every event and user property; feedback form and service with 15 s timeout (Bug / Feedback row in Settings); App Check (App Attest / Play Integrity, debug tokens); Android Firebase app registration; privacy manifest | Port of the feedback length tests; events show in Firebase DebugView; a report arrives by email from both platforms |
| 15.5 | **Two voices** | Every line a player reads was audited (text audit doc, approved by Casper) and has a Spicy line (playful, self-deprecating, about as short as Clean) and a Clean line. Spicy is the default; Settings > General > Clean voice switches to polite text. Buttons, screen titles, setting names, rule facts and screen-reader-only text stay the same in both voices. Built-in quips split into a Spicy set (the old lines) and a new Clean set; custom quips show in both. Not NSFW: every NSFW quip deleted from the code to keep the store age rating low (NSFW is a separate decision for later) | Voice and quip tests; both voices checked on a phone |
| 16 | **Store readiness** (final step, only when you say go) | Switch to the real ids so the App Store update replaces the Swift app, App icons (release and dev), splash, store screenshots, Android Data safety, EAS Submit to TestFlight and Play internal testing, README and CHANGELOG | Installed from TestFlight and Play internal testing |

## Rules for every PR

- One clear goal; the PR description says in plain words what you can try.
- Matches the Swift app unless the blueprint says otherwise.
- New UI uses only tokens (lint enforced) and has screen-reader labels.
- Rules changes come with tests.
- I ask before merging, as agreed.

## After launch (not in this plan)

Ideas the Swift roadmap already lists, kept out of scope here: Live Activities / widgets, commander art on seats, an iPhone data import (decision 1).
