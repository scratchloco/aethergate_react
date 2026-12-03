# 02. Game rules spec

This is the exact behavior of `GameState.swift` and `RecordedMatchModels.swift`, written so it can be rebuilt as plain functions in `src/rules/` and tested. Where the Swift code has a specific number or order, it is written here.

## Plain-language summary

- Each seat has life, poison counters, and commander damage taken from each other seat (two tracks if that seat's opponent has a partner commander).
- You die at **0 life**, **10 poison**, or **21 commander damage from one commander**. Poison and commander kills always ask "Did you Die?" first. Life kills ask only when Auto-death is off.
- **Revive** puts the whole table back exactly as it was just before that player died.
- A game is saved to history when **one player is left**, or when someone resets mid-game and picks a winner or a draw on the "Who won?" popup.
- Places: winner is 1st, the first player knocked out is last. Stats go to linked player profiles.

## Data shapes

```ts
type RGB = { r: number; g: number; b: number }            // 0..1, sRGB
const DEFAULT_ORANGE: RGB = { r: 1, g: 159 / 255, b: 10 / 255 }

type SeatCard = {
  cardId: string; name: string; artCropUrl?: string
  colorIdentity: string[]   // "W" | "U" | "B" | "R" | "G"
  keywords: string[]
}

type Player = {
  id: string                 // uuid, stable while seats move
  linkedProfileId?: string
  name: string
  currentLife: number
  startingLife: number
  seatStroke: RGB
  seatText: RGB
  seatTextMatchesStroke: boolean
  lostToCommanderDamage: boolean
  toxicPoison: number
  lostToToxicPoison: boolean
  deathConfirmationPending: boolean
  commander?: SeatCard
  partner?: SeatCard
  background?: SeatCard
}

type Slots = { 0?: number; 1?: number }   // 0 = main commander, 1 = partner
type CommanderDamageMode =
  | { kind: 'incoming'; targetIndex: number }   // swipe left/right on a seat
  | { kind: 'outgoing'; sourceIndex: number }   // swipe down on a seat

type GameState = {
  players: Player[]                                         // 2..6
  sessionId: string
  matchStartedAt: number                                    // ms epoch
  lastTableActivityAt: number
  activePodGroupId?: string
  matchLifecycleTick: number
  victory?: { seatIndex: number; playerName: string; playerId: string }
  expandedSeatOptionsIndices: number[]                      // seats with options open; several at once
  seatSwapFlashIndices: number[]
  commanderDamage: Record<string /*sourceId*/, Record<string /*targetId*/, Slots>>
  commanderDamageMode?: CommanderDamageMode
  draftBySourceIndex: Record<number, Slots>                 // incoming mode
  draftByTargetIndex: Record<number, Slots>                 // outgoing mode
  toxicDrafts: Record<number, number>                       // seat index -> poison draft; several at once
  reorderHandlesHidden: boolean
  eliminationOrder: string[]                                // player ids, oldest knockout first
  matchReviveCount: number
  matchResignCount: number
  deathQuips: Record<string, string>
  reviveSnapshots: Record<string, Snapshot>                 // private
  pendingDeathSnapshots: Record<string, Snapshot>           // private
}
type Snapshot = { players: Player[]; commanderDamage: …; deathQuips: … }
```

Rules functions take the needed settings as an argument (`autoDeath`, a `randomDeathQuip()` function) instead of reading a global, so tests can control them. The Swift code reads `AppSettings.shared` directly; that is the one structural change.

## New game

- `createGame(playerCount 2..6, startingLife = 40, podId?)`: new `sessionId`, `matchStartedAt = now`, seats are guests: name `Player N`, colors default orange, text matches stroke.
- `seatingFromProfiles(profiles, life, podId)`: one seat per profile in order, name and colors from the profile, `linkedProfileId` set.

## Eliminated, standing, progress

- `isEliminated(p)` = **not** `deathConfirmationPending` **and** (`currentLife <= 0` or `lostToCommanderDamage` or `lostToToxicPoison`). A seat waiting on "Did you Die?" counts as still standing.
- `standingIndices` = seats not eliminated, in seat order.
- `hasMatchProgress` = anyone eliminated, or any seat where life differs from starting life, poison > 0, or a pending death, or any commander damage slot > 0.
- `isMatchUnfinished` = 2+ standing **and** `hasMatchProgress`. Drives the "Who won?" popup.

## Life

`adjustLife(index, delta)`:
1. Ignored if the seat already `lostToCommanderDamage` or `lostToToxicPoison`.
2. Take a snapshot first. Apply delta (no floor; life can go negative).
3. If life changed: hide reorder handles for the rest of the game; mark table activity.
4. **Auto-death on:** if it crossed from above 0 to 0 or below, pick a death quip and save the snapshot as this player's revive point. If it crossed back above 0, remove the quip.
5. **Auto-death off:** crossing to 0 or below sets `deathConfirmationPending` and stores the snapshot as pending (only if none is stored yet). Going back above 0 clears pending, the pending snapshot and the quip. Quips only change when not pending.
6. Re-check pending (see "Pending check" below), then run "possible match end".

## Poison (toxic)

- Opened from seat options. `openToxicMode(i)`: cancels any commander mode, closes seat i's options, draft = current poison. Other seats keep their options and drafts, so several players can add poison at once (rebuild change; Swift allowed one seat at a time).
- `adjustToxicDraft(i, delta)`: draft never below 0.
- `confirmToxic(i?)`: for seat i (or every open draft when left out): snapshot; set poison to draft; if changed, hide reorder handles and mark activity. If poison >= 10: set pending death and store a pending snapshot (if none). **Poison never changes life.** Clear mode, pending check, possible match end.
- Leaving the mode any other way (overlay opens, commander mode opens, swipe on that seat, hub button) **applies** the draft, it does not throw it away. The hub button and overlays apply every open draft.

## Commander damage

- A seat "has a partner" when `partner` is set. Then damage from it is tracked as two slots (0 main, 1 partner). Otherwise everything is one slot 0 (any old slot 1 is folded into slot 0 when a mode opens).
- **Incoming** (swipe left or right on seat T): every other seat S shows a draft of damage S has dealt to T.
- **Outgoing** (swipe down on seat S): every other seat T shows a draft of damage S has dealt to T. Swipe back **up** on S applies and closes.
- Opening either mode cancels toxic mode and closes seat options on every seat.
- `adjustDraft(editorIndex, slot, delta)`: draft slot never below 0; slot 1 only allowed if the source has a partner.
- **Confirm** (hub button, horizontal swipe on the focus seat, swipe up on outgoing source, or any leave): snapshot first. For each pair, new slot values replace old ones; **life of the target drops by the total increase** (or rises by the total decrease). Death quip follows the life crossing. Then:
  - If the target's life crossed from above 0 to 0 or below: auto-death on stores a revive snapshot; off sets pending.
  - If any one slot from one source is **>= 21**: pending death (always asks, regardless of Auto-death).
  - Hide reorder handles and mark activity if anything changed. Clear the mode. Pending check on every touched target. Possible match end.

## Pending check

After each change, for a seat with a pending death: if it no longer meets any kill condition (life > 0, poison < 10, no commander slot >= 21 against it), clear pending, drop the pending snapshot and the quip.

## Did you Die?

`confirmPendingDeath(playerId)`: needs a pending snapshot. Move it to revive snapshots. Clear pending. If poison >= 10 set `lostToToxicPoison`; if any slot >= 21 against them set `lostToCommanderDamage`. Assign a death quip if none. Mark activity. Possible match end.

Turning Auto-death **on** in settings runs `flushPendingDeathsForAutoDeathOn()`: confirms every pending death that is **life-only** (life <= 0, poison < 10, no 21+).

## Resign

`resignSeat(i)` (seat options): ignored if already eliminated. Snapshot; clear pending and both loss flags; life = 0; quip; revive snapshot saved; count resign; activity; possible match end.

## Revive

`revive(playerId)`: only if a revive snapshot exists. Restore players, commander damage and quips from it. Remove that snapshot. Close commander and toxic modes. Count revive. Activity. Possible match end.

## Elimination order and finish places

- After each change, "possible match end" syncs `eliminationOrder`: remove ids no longer eliminated (revived), then append newly eliminated ids **in seat order** (ties in one update follow seat index). The winner is never in the list.
- Then bump `matchLifecycleTick`. If exactly one standing: set `victory` (only if it is new or a different player). Otherwise clear `victory`.
- `finishPlace(i, winnerIndex)` for last-standing: winner 1; eliminated at position k in the order gets `n - k` (first out = n); not in the list = n.
- `earlyEndFinishPlace(i, winnerIndex?)`: eliminated keep `n - k`. Standing: draw = everyone 1; chosen winner = 1, other standing = 2.

## Resets

| Action | What it does |
|---|---|
| **Rematch** (wheel) `resetToStartingLife()` | New session (keeps pod). Show reorder handles again. Clear all snapshots, commander damage, quips, modes. Every seat: life = its starting life, poison 0, flags off. Activity. Possible match end. |
| **Restart Game** (menu) `applyGameSetup(sameCount, firstSeatStartingLife)` | Same as a fresh setup: new session (keeps pod), close seat options, resize, everyone gets the same starting life, clear all damage, modes, quips, snapshots, elimination order, victory. |
| **Game Setup resize** `resizePlayerCount(n)` | Fewer seats: remove from the end and drop their data. More: append guests with the first seat's starting life. Prune commander damage of missing ids. Close modes that point at removed seats. |
| **Swap seats** `swapPlayers(a, b)` | Close all modes and seat options; swap; flash both seats for 420 ms. Data keyed by player id is untouched. |

`mintNewMatchSession(keepPod)`: new id, start time now, activity now, clear victory, elimination order, revive and resign counts, swap flash.

## Other seat edits

- `setPlayerName` (trims; empty ignored). `setLinkedProfile`. `applySavedProfileToSeat` (name, link, colors).
- `applyCommanderToSeat` sets commander and **clears partner and background**. `clearCommanderFromSeat` clears all three.
- `setSeatColors(stroke, text, matches)`: when matches, text = stroke.
- `settleTransientModes()`: close every seat's options, apply commander draft, apply every toxic draft. Called before any overlay or sheet opens.

## "Who won?" on reset

Restart Game, New Game, Return Home and Rematch call `requestReset`. It settles modes first. If `isMatchUnfinished`, show the popup; otherwise reset right away.

Popup choices: each standing player (crown icon), **Call it a draw**, **Skip, don't save**, or close (tap outside / X) to keep playing. A pick records the game (below) and then runs the reset.

## Recording a game

`recordLastStandingIfNeeded(game)` runs whenever `matchLifecycleTick` changes, followed by `retractIfReopened(game)`.

- **Last standing:** exactly one standing. Kind `lastStanding`. Places from `finishPlace`.
- **Early end:** `winner(seat)` must be a standing seat, or `draw`; needs 2+ standing. Kind `chosenWinner` or `draw`. Places from `earlyEndFinishPlace`. `skip` saves nothing.
- **At most one record per session id.** Saved fields: session id, start, end, winner seat index (-1 for draw), winner player id (all-zero uuid for draw), pod id, result kind; per seat: order, player id, name, linked profile, commander id and name, starting life, final life, poison, both loss flags, finish place.
- **Career stats** (once per **unique** linked profile at the table): played +1, sum of places += place, games-with-place +1. Not a draw: winner's profile wins +1, every other linked profile losses +1 (a guest winner still gives losses).
- **Commander stats** (key `profileId|cardId lowercased`): draw: each linked seat's commander played +1. Otherwise: winner's commander played +1, wins +1; each losing linked seat: own commander played +1, losses-with +1; and the winner's commander gets losses-to +1 on that profile. Missing names become "Unknown Commander". Name is refreshed when known.
- **Retract** when 2+ are standing again and a `lastStanding` record exists for this session (a mistaken kill was revived): roll all stats back with sign -1 (never below 0), delete the record. Early-end records are never retracted.
- Analytics `match_completed` fires on save.

## Seat-level timing rules (UI, but tested as pure functions)

| Rule | Value |
|---|---|
| Hold to repeat starts after | 0.45 s |
| Speed count | +/-1 per tick; first wait 0.30 s, each wait x0.85, fastest 0.04 s (25 per second) |
| Fixed step (setting) | +/-5, 10, 15 or 20 every 0.5 s |
| Tap burst chip | shows running total (e.g. +7); hides 1.3 s after last tap; total kept 5 s more so resuming continues it |
| 6/9 underline | only life exactly 6 or 9 (not 16, 69, -6) |
| Game clock | `m:ss` under an hour, `h:mm:ss` after, negative shows `0:00` |
| Partner keyword check | case-insensitive contains "partner", "friends forever" or "doctor's companion" (curly apostrophe normalized) |
| Background keyword check | case-insensitive contains "background" |

## Test plan (TypeScript twins of the Swift tests)

`GameStateTests` (16): poison confirm leaves life alone; 10 poison sets pending without life change; commander lethal under 21 with auto-death eliminates and can revive; same without auto-death asks; outgoing lethal with auto-death eliminates; 21 commander sets pending; life across 0 with and without auto-death; rematch clears damage, poison and elimination; finish place order; speed count timing; fixed step timing; only 6 and 9 marked; clock format; early-end places; commander damage counts as progress.

`MatchRecordingTests` (10): records once with places and stats; revive retracts and restores stats, then records once again; untouched game is not unfinished; chosen winner places and stats; chosen winner keeps knockout order; cannot pick an eliminated winner; draw records no winner and no wins or losses; skip records nothing; early end is not retracted and reset starts a fresh session; old rows without result kind read as last standing.

`ServicesTests` (12): wheel off disables all shortcuts; wheel back on with all off restores all; wheel back on keeps chosen ones; partner variants; other keywords are not partner; Scryfall 429 message; HTTP error hides body; decode error hides body; User-Agent has version; feedback length is trimmed UTF-8 bytes; too long rejected before network; empty rejected.

Plus new tests for things the Swift suite does not cover: partner slot folding, resign, pending check clearing, resize pruning, swap keeps ids, quip NSFW filter and weighting, catalog merge, layout tables for every player count and style, roulette ring order.
