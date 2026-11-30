# 04. Settings, saved data and quips

## Plain-language summary

The app saves two kinds of things on the phone:

- **Settings** (switches, numbers, quip lists): small, saved instantly. Swift uses UserDefaults; we use expo-sqlite's kv-store (MMKV in the first draft; switched so it runs in Expo Go). Same keys, same defaults.
- **Your table history** (players, pods, finished games, stats): a small database. Swift uses SwiftData; we use SQLite. Same fields.

Nothing is sent to a server except analytics events (no names) and feedback you send yourself.

## Settings (key/value store)

Key names are kept from Swift so a future import (decision 1) stays simple.

| Key | Type | Default | Rules |
|---|---|---|---|
| `app.distractionFree` | bool | false | |
| `app.autoDeath` | bool | **true** | Turning on confirms pending life-only deaths |
| `app.longPressSpeedCount` | bool | **true** | true = speed count, false = fixed step |
| `app.longPressStep` | int | 5 | One of 5, 10, 20 (15 removed in step 13); anything else, including a saved 15, resets to 5 |
| `app.shakeDice.enabled` | bool | true | |
| `app.shakeDice.sides` | int | 6 | 6 or 20 |
| `app.paceNudge.enabled` | bool | true | |
| `app.paceNudge.minutes` | int | 15 | Clamped 1 to 120 |
| `app.hubWheel.longPressEnabled` | bool | true | Off turns all five shortcuts off. Back on with all five off turns all five on |
| `app.hubWheel.showDice` / `showPaceMessage` / `showResetLife` / `showCountdown` / `showStartingPlayer` | bool | true | |
| `app.hubWheel.countdownSeconds` | int | 90 | Clamped 10 to 600; UI offers 60, 90, 180, 300, 600, 900 (decision 5 adds 90) |
| `app.tableLayoutStyleByPlayerCount` | map count to style | all Classic | Unsupported style for a count falls back to Classic |
| `app.quips.allowNSFW` | bool | false | |
| `app.defeatQuips`, `app.paceNudge.quips`, `app.victory.quips`, `app.startingPlayer.loserQuips` | QuipLine[] | catalog | See quips |
| `app.launchLogo.secretQuips` | QuipLine[] | catalog | Order matters; per-line on/off |
| `app.seatSwipeHint.hasShown` | bool | false | Replay request is in memory only |
| `session.lastPodGroupID` | uuid string | none | |
| `session.forceConfigureNewGame` (+ `…PlayerCount`) | bool/int | false | Legacy launch flag; Return Home clears it |
| `session.quickGame.playerCount` / `startingLife` | int | 4 / 40 | Stored but no longer shown on the launch screen; keep for now |
| (new) `game.inProgress` | JSON | none | Decision 3 (approved) |

Note: 0.1.0 still writes `session.quickGame.*` but the Quick Game card was removed from the launch screen. We keep the keys, no UI.

## Database (SQLite via Drizzle)

```ts
player_profiles {
  id uuid pk, display_name text, is_core bool,
  favorite_commanders json text[]   // Swift stores this in `favoriteCommanderName` as JSON
  stroke_r/g/b real, text_r/g/b real, text_matches_stroke bool,
  career_matches_played int, career_wins int, career_losses int,
  career_sum_finish_place int, career_matches_with_placement int
}
pod_groups { id uuid pk, name text, created_at int }
pod_seats  { pod_id fk cascade, sort_index int, profile_id fk null on delete }
recorded_matches {
  id uuid pk, session_id uuid unique, started_at int, ended_at int,
  winner_seat_index int,             // -1 for draw
  winner_player_id uuid,             // all zeros for draw
  pod_group_id uuid null,
  result_kind text null              // lastStanding | chosenWinner | draw; null reads as lastStanding
}
recorded_match_seats {
  match_id fk cascade, sort_index int, player_id uuid, display_name text,
  linked_profile_id uuid null, commander_card_id text null, commander_name text null,
  starting_life int, final_life int, toxic_poison int,
  lost_to_commander_damage bool, lost_to_toxic_poison bool, finish_place int null
}
commander_career_stats {
  key text pk,                       // `${profileId}|${cardId.toLowerCase()}`
  profile_id uuid, commander_card_id text, commander_name text,
  games_played int, wins_with int, losses_with int, losses_to int
}
```

Rules carried over:

- **Exactly one core "Me" player.** On start: create "Me" if none; if several, keep the first. Core player cannot be deleted.
- **Favorites:** trimmed, empty dropped, de-duplicated ignoring case, kept in order; when added from a seat, list is sorted A to Z. Old delimited text (comma, semicolon, newline) is still readable.
- **Deck links:** removed in step 13 (migration 2 drops the column and any saved links).
- **Career caption:** "N games · W–L · avg place X.X" (avg only when there is placement data). Win rate = round(100 x wins / played).
- **Profile edits never change career numbers.** Only recording does.
- Recording a game, its seats and all stat changes run in **one transaction**. Retract does the same in reverse.
- Pod editing replaces all its seats on save.
- If the database fails to open, fall back to an in-memory one and log it (Swift does the same) so the app never crashes at launch.

## Quips

A `QuipLine` is `{ id, text, isNSFW, isEnabled, builtInKey? }`. A line with a `builtInKey` (like `defeat.3`) ships with the app; without one it is the player's own.

| Pool | Used for | Shipped lines | Fallback text |
|---|---|---|---|
| defeat | Eliminated seat | 11 | "You died. Statistically, it was your fault." |
| pace | Pace nudge and Pace shortcut | 14 | "Any day now." |
| startingPlayer | Go-first roulette losers | 20 | "You go last." |
| victory | Line under the winner | 8 | "You won. Don't make it your whole personality." |
| launchLogo | Hidden lines on launch logo long-press | 2 | none |

Shipped lines live in `src/rules/quips.ts`. No NSFW lines ship (Casper, step 15.5): they were deleted to keep the build safe for the App Store. The `isNSFW` field and the `app.quips.allowNSFW` key stay unused (always false) so a later decision doesn't need a data migration.

Behavior:

- **Load:** saved list (or a legacy plain string list, where NSFW is guessed from the catalog). Lines whose text matches a shipped line get its key back. Then every shipped line is made sure to exist (keeping the saved id), followed by custom lines. Launch-logo pool keeps the saved order and adds new shipped lines at the end.
- **Use:** drop empty lines (if all empty, use the catalog). Allow NSFW off: drop NSFW lines; if none left, use the safe shipped lines. Allow NSFW on: NSFW lines are **4 times** as likely to be picked.
- **Reset to defaults:** restore every shipped line (original text and tag, same id), keep custom lines. Launch-logo reset also turns every shipped line back on.
- "Custom defeat quips" analytics property is true when there are custom lines or any shipped line was changed or removed.

## In-progress game (new, decision 3)

Save the whole `GameState` (minus open drafts and UI-only fields) to the key/value store after each change, debounced by 500 ms. On launch, if a saved game exists and has progress, the launch screen shows **Resume Game** that restores it exactly. It is also saved at once when the app goes to the background, so Android closing the app cannot lose it. The old behavior (fresh game with the last pod) becomes a **Play last pod** card (decision 5). Cleared when a game is recorded, reset, or you return home and pick a new game.
