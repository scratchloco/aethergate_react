# 03. Screens, gestures and flows

Everything a player can see or touch, taken from the Swift views. Times are in milliseconds (ms) or seconds (s).

## App map

```
Launch screen
├─ Resume Game (only if a saved game exists) ────────────┐
├─ New Game ──> New Game Setup (sheet) ── Start ─────────┤
│                └─ Quickstart from Pod ──> Select Pod ── pick ─┤
└─ Settings (sheet)                                       │
                                                          v
                                                  Play table
   center button tap ──> Menu: Return Home · Restart Game · New Game · Life log · Settings
   center button hold ─> Shortcut wheel: Dice · Pace · Rematch · Timer · Go first (+ game clock)
   seat gestures ──────> life, commander damage in/out, seat options, reorder
```

## Play table

### Layout

- The phone is held **portrait**, but the table is drawn **sideways**: when the window is taller than wide, the whole table is rotated 90 degrees so seats sit along the long edges like a real table. Safe-area insets are remapped to match.
- Seats on the far side ("top row") are turned 180 degrees so each player reads their own seat.
- Avoid Dynamic Island (New Game Setup toggle, remembered, off by default) moves the top of the table down by the top safe-area inset so no seat sits under the island; the table still reaches the bottom of the screen. With it on, a second toggle shows "Game Time" left of the island and the running game clock right of it, in that top strip.
- Seats are laid out by `rules/layout.ts`. Gutter 4 pt. Seat corner radius 75 (scales with text size). Seat outline 1.5 pt in the seat's color, black fill.
- Layout styles, saved per player count:

| Players | Styles offered |
|---|---|
| 2 | Classic (1 over 1), Split Bands (side by side) |
| 3 | 2:1 (Classic: 2 over 1 wide), 1:1:1 (three tall seats side by side; the end seats face their ends) |
| 4 | Classic (2 over 2), 1:2:1 (1 wide, 2, 1 wide), Pinwheel (one tall seat at each end, 2 stacked in the middle; every seat faces its own side) |
| 5 | Classic (3 over 2 centered), 1:2:2 (1 wide, 2, 2), 1:4 (1 over 4), 1:3:1 (1, 3, 1), 2:2:1 (two columns of 2, then one tall seat facing the end) |
| 6 | Classic (3 over 3), Split Bands (2, 2, 2), One + Many (1, 3, 2) |

- The center **hub button** (68 pt circle, orange 1.5 pt ring) sits on the seam between the top-row seats and the rest, measured from real seat frames; it falls back to the screen center until frames are known. Column layouts put it at the table center, or on the seam left of the middle seat in 1:1:1.

### A seat, normal state

- Big life number (rounded bold, about 70 pt, shrinks to fit), name under it (about 29 pt), a poison line (toxic icon and the count, step 13) when poison > 0. The poison and commander damage editors show the - and + marks too (step 13 hid them; brought back Dec 2026).
- Faint "-" and "+" at the left and right edges (40% strength).
- **Tap left half -1, right half +1.** Light haptic and click on each change.
- **Hold a half:** after 0.45 s it starts repeating (speed count by default, or fixed jumps; see rules).
- **Tap burst chip:** a small rounded chip to the right of the number shows the running total (for example "-7"), see rules for timing.
- Life of exactly **6 or 9 is underlined**.
- **Distraction free** setting: the life number at 1.4x size (shrinks to fit), the poison line when poison > 0, no name, no "-"/"+" (step 13).
- A reorder handle (up/down arrows in a circle) at the top of the seat; see "Seat reorder".

### Seat gestures

Swipe recognition (all seats): a drag must move 28 pt to count. It is **horizontal** when sideways distance is at least 1.05 times the vertical distance, **vertical** in the opposite case. A swipe commits at 52 pt.

| Gesture | Normal | During a mode |
|---|---|---|
| Swipe left or right | Opens **Commander damage received** with this seat as the target | On the focus seat or the toxic seat: **apply** and close |
| Swipe up | Opens **seat options** (live: the options slide up with your finger) | On the "dealt" source seat: **apply** and close |
| Swipe down | Opens **Commander damage dealt** with this seat as the source | |
| Swipe down on open options | Closes options | |

Seat options live reveal: progress = drag distance / max(seat height, 120). On release (closed): open if up more than 52 or progress > 0.35; down more than 52 opens "dealt"; otherwise spring back. On release (open): close if down more than 52 or progress < 0.65.

No vertical swipes while a commander mode is open, on the toxic seat, on a seat lost to commander or poison, or while the first-time hint is running. Swipes are blocked table-wide while a reorder long-press is armed.

### Seat content by state (first match wins)

1. Go-first roulette: this seat lost a round (quip, word by word) or won (pulsing crown + name).
2. **Commander received focus:** "Commander damage received" / "If any of these reach 21+, you die!" (distraction free: "Commander Received").
3. **Commander dealt focus:** "Commander damage dealt" / "What you've dealt to each opponent." (distraction free: "Commander Dealt").
4. **Other seats during a commander mode:** the draft number with "-"/"+" halves. With a partner, two stacked bands (top = commander, bottom = partner), each labeled with the card name. Caption "-> Target name" (received) or "Source dealing damage to Target" (dealt), hidden in distraction free.
5. **Toxic seat:** "Poison", the draft number, "If this reaches 10+, you die!".
6. **Other seats during toxic, distraction free only:** "Poison".
7. Normal life view, with these death states inside it:
   - **Pending death:** life (and poison) plus an outlined **Did you Die?** button.
   - **Eliminated:** the death quip revealed word by word (92 ms per word, playful spring, words scale from 0.78 and rise 6 pt). After the last word, a **Revive** button appears (if revive is possible). Hold 3 s, then the whole seat fades to 25%.
   - **Eliminated, distraction free:** just the life number, fades to 25% after 120 ms; Revive shows right away.

### Seat options grid (swipe up)

- No linked profile: 2 by 2 grid: **Profile, Toxic / Resign, Color**.
- Linked profile: 3 by 2: **Profile, Toxic, Resign / Color, Commander, (empty)**.
- Rebuild (step 13): **Profile, Partner, Color / Resign, Toxic** (Toxic and Color swapped at Casper's request). The button reads **Poison** (Dec 2026): in Magic the counters are poison counters, and Toxic is the keyword that gives them.
- Thin dividers in the seat's text color. Icons with labels; icon only in distraction free. Toxic is disabled for a seat lost to commander or poison. Buttons work only when fully open and settled.
- **Profile:** linked = profile editor (with "switch player"), otherwise the player picker.
- **Toxic:** opens toxic mode on this seat.
- **Resign:** concede (skull icon, tinted).
- **Color:** Seat color sheet: "Same color for outline and text" toggle, Seat outline picker, Life & name picker (when separate). Top-left back; top-right **Confirm** if anything changed, else **Close**.
- **Commander** (native menu): Add Commander (search sheet, adds to that profile's favorites), each favorite (applies it, looks up the card on Scryfall), Save current, Clear commander. The cell shows the current commander name, star icon filled if favorites exist.
- Each seat's grid opens and closes on its own: several seats can have theirs open and in use at once (rebuild change, for a table hit by Toxic). Opening a grid leaves other seats' grids and poison edits alone.

### Seat reorder

- Handle shows when there are 2+ seats, no mode is open, options are closed, and handles are not hidden.
- Hold the handle 0.45 s (medium haptic), then drag (double heavy haptic). The seat follows your finger; the seat under your finger gets a 3 pt orange outline. Drop to swap (success haptic). Both seats flash a 4 pt outline and grow 5% for 420 ms.
- Double-tap the handle hides all handles until the next reset. Handles also hide after the first damage of a game.

### Hub button

- During toxic or commander mode it becomes a **return arrow**: tap applies the edit.
- Otherwise a hamburger. **Tap** opens the Menu. **Hold 0.55 s** opens the shortcut wheel (only if the wheel is on and at least one shortcut is on). A hold does not also trigger the tap.
- Disabled while the first-time hint runs; pulses (scale 1.1, three times) during the hint.

### Menu popup

Popup recipe (see design system), title "Menu", close X. Five outlined rows with subtitles (order and contents from step 13: Game History lives only in Settings, and Two-Headed Giant is chosen only in New Game Setup):

| Row | Subtitle | Action |
|---|---|---|
| Return Home | Go back to the opening screen | "Who won?" check, then launch screen |
| Restart Game | Start a fresh game with current players and setup | "Who won?" check, then restart |
| New Game | Launch a new game with new players | "Who won?" check, then New Game Setup sheet |
| Life log | Recent life changes in this game | Life log popup |
| Settings | Customize the app to fit your game | Settings sheet |

Tap outside to close.

### "Who won?" popup

"This game isn't over yet. Pick the winner or call it a draw to save it to Game History." One secondary button per standing player (crown icon), then "Call it a draw" and "Skip, don't save". X or tap outside keeps playing. Scrolls if it does not fit.

### Shortcut wheel

- Full-screen dim (black 72%; 35% for the hint preview). Shortcut buttons (92 by 76, corner 16) on a ring of radius 118 around the hub, first one at the top, going clockwise, in this order: **Dice, Pace, Rematch, Timer, Go first** (only enabled ones).
- Center badge 92 pt "Shortcuts". Buttons fly out with a playful spring, staggered 30 ms + 50 ms each.
- **Game clock** above the ring (below it if there is no room): "GAME TIME" and the elapsed time, ticking every second.
- Tap outside closes.

| Shortcut | Does |
|---|---|
| Dice | Opens the dice popup |
| Pace | Shows a random pace quip full screen |
| Rematch | "Who won?" check, then reset life for the same seats |
| Timer | Full-screen countdown |
| Go first | Go-first roulette |

### Dice popup

Popup recipe. "Dice Roll" title with a small logo loader while rolling. d6 / d20 segmented buttons (changing it re-rolls and saves the default die). Die art 168 pt: d20 image with the number on it, or d6 background + face image. Rolling: 16 random faces 55 ms apart with a wobble animation (0.88 s), then a medium haptic. **Roll again** (secondary) and **Done** (primary). Tap outside closes. Shaking the phone while it is open rolls again.

### Countdown

Scrim, white text: "TIMER", big time (`m:ss`, or just seconds under a minute), "Tap anywhere to stop". Counts down each second; at 0 a success haptic and it closes.

### Pace nudge

Scrim, white heavy 32 pt quip, "Double-tap anywhere to dismiss". Fires when the table has been idle for the set minutes (checked every 30 s) while on the table, nothing else is open, and the game is not won. Double-tap closes and resets the idle clock. Any life, poison or commander change also closes it.

### Victory

When one player is left: close wheel, countdown, roulette and seat options. Black 92% background, soft orange glow that breathes, 12 sparkles orbiting, bouncing crown with orange glow, "Victory", winner name, a random victory quip, "Saved to match history", "Tap anywhere to continue". Success haptic. Closes on tap or after 6 s.

### Go-first roulette

1. All seats in a ring: top row left to right, then the rest right to left.
2. Each round picks a random remaining seat to "go last". A highlight runs around the ring, starting at a random seat, at least two full laps, slowing from 70 ms per step by x1.14 up to 400 ms, landing on the loser (dark overlay, 3 pt outline).
3. The loser's seat dims its chrome to 25% and reveals a go-last quip word by word (92 ms per word), holds 1 s, then 350 ms to the next round.
4. The last seat shows a pulsing crown and name, success haptic. Tap to dismiss. Tapping during a round skips to its result. Ceremonial only; no life changes.

### Shake to roll

When on: shaking during play (nothing else open) opens the dice popup with a light haptic, at most once per 1.2 s.

### First-time swipe hint

Once per install (Help can replay it), on the first eligible table: wait 550 ms, then each seat in turn peeks its options grid half way (480 ms), drops back (220 ms), next seat 110 ms later. Then the hub pulses for 1.35 s and a preview of the shortcut wheel shows for 2 s. With Reduce Motion: no peeks, just the wheel preview for 1.4 s. Skipped (and marked done) in distraction free. Only starts when no menu, sheet or popup is open.

## Launch screen

- Logo (long-press 0.45 s cycles hidden secret lines one at a time, then hides), "AetherGate" title, welcome text.
- Cards (outlined, icon column, chevron): **Resume Game** (Swift: only with a last pod, and it starts a fresh game with that pod. Rebuild, decision 5: shown when a saved game in progress exists and restores it; **New Game**, **Settings**. Step 13 removed **Play last pod** and moved **Quickstart from Pod** to the top of New Game Setup, where it opens the pod list (with Create Pod when there are none).
- Error line if a pod has fewer than two assigned seats: "That pod needs at least two people with seats assigned."

## New Game Setup (sheet)

- Title "New Game Setup". Back (top-left), **Start** (top-right).
- **Player count** chips 2 to 6. **Starting life** chips 20, 30, 40, 60 and a pencil that opens "Starting life": stepper 1 to 500 and an **Apply** button.
- **Table layout** row ("4 players: Classic") opens the Table Layout sheet for that count: one card per style with a mini grid preview, check on the selected one, **Done**.
- Per seat: "Seat N", a profile menu (Guest or a saved player), **Choose Commander** (reveals the commander picker for that seat, with that player's favorites).
- Start builds the game: profiles, colors, commander, partner, background.
- From the in-game Menu, New Game opens this same sheet with the current player count.

## Select Pod (sheet)

List of pods ("Name", "N seats"). Pick starts the game and remembers it as the last pod. **Create Pod** primary button at the bottom opens the pod editor.

## Commander picker

- Search field "Search Scryfall...". Searches after 2+ letters, 250 ms after you stop typing, cancels older searches. Shows up to 8 results (name and color letters). States: searching / loading commander (logo loader), error (red), "No results".
- "Choose from favorites..." menu when the player has favorites (looked up by name on Scryfall).
- When the commander has Partner (or Friends forever, Doctor's companion): "+ Add partner" opens a second picker; once chosen: "Partner: Name", Edit, trash. Same for Background ("+ Add background", searches backgrounds).
- Changing the main commander remembers the partner and background chosen for each commander.
- Optional Skip button (clears commander, partner and background).
- Favorites mode (profile editor, Add Commander sheet): results show a plus or a check instead of selecting.

## Settings (sheet)

Hub of outlined rows, **Done** top right (refreshes analytics user properties).

| Row | Page contents |
|---|---|
| General | Distraction free; Auto-death; Touch and hold: Speed, 5, 10, 20 (15 removed in step 13), with a line explaining the choice. Footer: commander 21+ and toxic 10+ always ask. |
| People and Pods | Player Manager; Pod Manager; Game History (finished games; back here from the Settings hub in step 15.5). Footer: editing a profile does not change games in progress. |
| Play shortcuts | Dice: Shake to roll dice, Default die d6/d20. Shortcut wheel: Long-press game menu, Dice roll, Pace quip, Rematch, Countdown timer, Go first, Timer length (1, 3, 5, 10, 15 min). Rows dim when the wheel is off. |
| Quips | Pace: Pace reminders, Idle time (1 to 120 min stepper), Edit pace quips; Elimination: Edit defeat quips; Starting player: Edit go-last quips; Victory: Edit victory quips. Tapping the "Quips" title 10 times within 2 s windows opens the secret launch-logo editor. |
| Help | Start a game, At the table, Rules, Replay seat swipe hint ("Queued. Return to the game to see it.") |
| Bug / Feedback | Feedback form (below) |
| Developer Settings | Only once Dev Mode is on. Style guide; Developer mode toggle (off hides this row again). |

Footer: "Beta" pill (while version starts with 0) and "0.1.0 (1)". Tapping it 5 times in a row (no pause over 1.5 s) turns Dev Mode on, or off again, (new in the rebuild, step 13).

**Quip editor:** "Included quips" and "Custom quips" sections, tap a line to edit (text, Delete line, Save); add line; **Reset to defaults** restores included lines and keeps custom ones.

**Secret launch-logo editor:** same, plus drag to reorder and an on/off per line (order is the reveal order).

**Feedback form:** category Bug / Feedback / Feature (each with its own placeholder), message box, live "count / 5000" counter, **Send Report** disabled when empty or too long, link to r/AetherGate, success alert "Thanks!", error alert with the message from the service.

**Player Manager:** list of players ("Me" badge, career caption "12 games · 5–7 · avg place 2.1"), swipe to delete (not the core "Me" player), add. **Player editor:** name, "This is me (core profile)", seat colors, favorite commanders (search to add, remove, Clear all favorites), Recorded games (games, wins, losses, win rate, average place; "Your commanders" W/L; "Commanders you lost to"), Save. (Deck links were removed in step 13.) Saving never touches career numbers.

**Pod Manager:** list of pods, swipe to delete, add. **Pod editor:** name (default "Tuesday pod"), Players stepper 2 to 6, a player menu per seat (Empty or a player), Save (also becomes the last pod).

**Player picker:** list of saved players with "Me" badge, plus button to add; empty state "Tap + to add someone, then choose them from the list."

## Game History

- List, newest first: date and time, "Winner: Name" or "Draw", "N players", "Pod" badge. Empty: "No history yet / Finished games appear here after someone wins the table."
- Detail: Ended, Duration ("45 sec", "52 min", "2 hr 5 min"), Result for early endings ("Draw, ended early" / "Winner picked, ended early"), Pod game; then each seat: "Seat N: Name" (crown for winner), final life, "Place: 2 of 4", commander loss / toxic loss, commander name, "Saved player · career stats".

## Overlay stacking order

Bottom to top. Only one sheet at a time sits above all of these.

| Layer | z | Notes |
|---|---|---|
| Table | 0 | |
| Menu popup | 100 | |
| Who won? popup | 110 | |
| Hint wheel preview | 175 | Not interactive |
| Shortcut wheel | 180 | |
| Roulette tap catcher | 280 | Tap skips or dismisses |
| Countdown | 310 | |
| Dice popup | 320 | |
| Pace nudge | 500 | |
| Victory | 550 | |

Opening the Menu, wheel, Settings, Help, History or New Game Setup first applies any open commander or toxic edit and closes seat options.

## Accessibility to keep

- Each seat is one screen-reader element: label (name, or "Name, eliminated" etc.), value ("40 life, starting total 40. Poison 3", or the draft text in modes), and a long hint describing the gestures.
- Adjustable: swipe up or down with VoiceOver / TalkBack changes life (or the draft) by 1.
- Named actions: increase or decrease life by the hold step, commander and partner damage by the step, toxic by the step, open seat options.
- Reduce Motion: no hint peeks, no roulette spin, no crown pulse, no wheel fly-out.
- Text size: seat numbers and names scale with the system text size (like `@ScaledMetric`) and shrink to fit.
