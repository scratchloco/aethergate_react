# 05. Services: Firebase, Scryfall, analytics

## Plain-language summary

- **Firebase** does three jobs: counts how the app is used (no names), receives Bug / Feedback reports, and checks that reports really come from our app (App Check). The server side (database rules and the "email me new feedback" function) already exists in the Swift repo and needs no change; it already accepts `platform: "android"`.
- **Scryfall** is the free card database we search for commanders. We call it straight from the phone, politely (named User-Agent, small debounced searches).
- **Android needs its own Firebase setup**: an Android app entry in the same Firebase project, its own config file, and Play Integrity for App Check.

## Firebase setup

| Piece | iOS (today) | Rebuild |
|---|---|---|
| Project | `aethergate-42951` | Same project |
| Config file | `GoogleService-Info.plist` | Same file for iOS; new `google-services.json` for Android, both referenced from `app.config.ts` |
| SDK | firebase-ios-sdk 11.15 | `@react-native-firebase/app`, `analytics`, `firestore`, `app-check` with Expo config plugins (`expo-build-properties` for `useFrameworks: "static"` on iOS) |
| Expo Go | n/a | Not supported for native Firebase. We use **development builds** (`expo-dev-client`) from day one |
| App Check, release | App Attest (production entitlement) | iOS: `appAttestWithDeviceCheckFallback`; Android: `playIntegrity` |
| App Check, debug | Debug provider, token logged to console | `debug` provider in dev builds; debug token logged and registered in the Firebase console |
| Analytics in dev | Collection turned off in DEBUG, events still logged | `setAnalyticsCollectionEnabled(!__DEV__)`; `console.log` every event in dev |
| Init order | App Check factory, then `FirebaseApp.configure()` | `initializeAppCheck` at startup before any Firestore call |

One-time console tasks (for you or me with your access, listed in the PR that does it): register the dev apps `com.aethergate.AetherGate.dev` (iOS) and `com.aethergate.app.dev` (Android) in the same project and use their config files in development and preview builds; add the Android app with package `com.aethergate.app`, download `google-services.json`, add the app's SHA-256 signing certificate (from EAS credentials), turn on Play Integrity in App Check, link the Play Console project.

### Feedback (Firestore `feedback` collection)

Same document as today:

| Field | Value |
|---|---|
| `category` | `bug`, `feedback` or `featureRequest` |
| `message` | trimmed text, 1 to 5000 |
| `app_version`, `build` | from `expo-application` |
| `platform` | `ios` or `android` |
| `device` | e.g. `iOS 18.1 · iPhone` / `Android 15 · Pixel 8` |
| `created_at` | server timestamp |
| `status` | `new` |

- Length is measured as **UTF-8 bytes of the trimmed text** (never smaller than what the server rule counts), so anything we allow, the server allows.
- **15 s timeout:** Firestore queues writes while offline and never finishes, so we race the write against a 15 s timer and show "Couldn't send your report. Check your connection and try again, or email aethergateapp@gmail.com." on timeout.
- Errors: empty ("Enter a message before sending."), too long, permission denied, network, unknown. Analytics codes `message_empty`, `message_too_long`, `permission_denied`, `network_unavailable`, `unknown`.
- Server side unchanged: rules in `firebase/firestore.rules`; function `notifyFeedbackReceived` (us-west1) emails new reports via Resend. We can move the `firebase/` folder into this repo later or leave it in the Swift repo; recommendation: move it once the Swift app is retired.

### Privacy

- iOS privacy manifest via `ios.privacyManifests` in app config: no tracking; product interaction for analytics and feedback text for app functionality, neither linked to identity; UserDefaults reason `CA92.1` (MMKV and Firebase both use it).
- Android: fill the Play Console **Data safety** form with the same answers.
- Privacy policy URL stays `https://github.com/scratchloco/aethergate-legal/blob/main/PRIVACY_POLICY.md`; add Android wording.

## Scryfall client (`services/scryfall.ts`)

| Call | Endpoint | Used for |
|---|---|---|
| `searchCommanders(q, max 20)` | `GET /cards/search?q={q} legal:commander is:commander&unique=cards&order=name` | Commander and partner search |
| `searchBackgrounds(q, max 20)` | `GET /cards/search?q={q} t:background&unique=cards&order=name` | Background search |
| `cardByName(name, fuzzy)` | `GET /cards/named?fuzzy={name}` | Favorites (stored by name) to full card |
| `card(id)` | `GET /cards/{id}` | Lookup by id |
| `autocomplete(q)` | `GET /cards/autocomplete?q={q}` | Kept for parity; not used by the current picker |

- Base `https://api.scryfall.com`. Headers: `Accept: application/json`, `User-Agent: AetherGate/{version} (https://github.com/scratchloco/aethergate)`. (Browsers block setting User-Agent, but React Native's fetch allows it on both platforms.)
- **404 from search = no results**, not an error.
- Card summary: id, name, art crop (first card face's art if double-faced, else the card's), color identity (W U B R G only), keywords (`oracle_keywords`, else `keywords`).
- Player-facing errors (never show raw response bodies): 429 "Scryfall is busy. Try again in a moment.", other HTTP "Couldn't reach Scryfall (HTTP {code}).", bad data "Unexpected response from Scryfall.". Bodies are logged in dev only.
- Cancellation: every search and lookup takes an `AbortSignal`; a newer search cancels the older one; aborted requests are silent.
- Search results are already full cards, so selecting one needs no second lookup.
- Applying a favorite from the seat menu looks it up by name and quietly keeps the old commander if that fails.

## Analytics (`services/telemetry.ts`)

Same event names and parameter names as `Telemetry.swift`, so dashboards and the existing data keep working across both apps. Values are only strings and numbers (booleans become 1/0, ids become strings). No player names, commander names or deck links, ever.

### User properties

`app_platform` (`ios` / `android`), `app_version`, `app_build`, `distraction_free`, `auto_death`, `pace_nudge_enabled`, `shake_dice_enabled`, `hub_wheel_enabled`, `long_press_step`, `pace_nudge_minutes`, `custom_defeat_quips`, `profile_count_bucket` (`0`, `1`, `2_5`, `6_plus`), `has_saved_pod`. Refreshed at launch, when player or pod counts change, and when Settings closes.

### Shared match context (added to most in-game events)

`match_session_id`, `player_count`, `match_elapsed_seconds`, `linked_profile_count`, `auto_death_enabled`, `distraction_free_enabled`, `has_active_pod`, `table_layout_style`, `starting_life`, `eliminated_count`, `remaining_count`, `had_pending_death`.

### Events

| Event | Extra parameters |
|---|---|
| `session_launch_action` | `action` (resume_pod, quick_game, new_game, play_from_pod, settings, help), `starting_life` |
| `match_started` | `source` (launch_new_game, launch_pod, launch_resume, game_setup) |
| `match_reset` | `reset_reason` (hub_wheel, hub_restart, game_setup) |
| `match_abandoned` | `abandon_reason` (return_home, new_game). Not sent on backgrounding |
| `match_completed` | `winner_seat_index` (-1 draw), `result_kind`, `match_duration_seconds`, plus outcome: `elimination_count`, `commander_damage_eliminations`, `toxic_eliminations`, `life_eliminations`, `resign_count`, `revive_count_this_match`, `commander_selected_count`, `partner_commander_count`, `per_seat_starting_life_used` |
| `life_reset_applied` | `source` (hub_wheel) |
| `game_setup_applied` | `source` (game_setup_view, hub_restart) |
| `hub_item_selected` | `item` (restart_game, new_game, game_history, return_home, settings, help, …) |
| `hub_wheel_opened`, `hub_wheel_dismissed` | |
| `hub_wheel_action` | `action` (dice, pace_message, reset_life, countdown, starting_player) |
| `seat_options_opened` / `seat_options_closed` | `seat_index`, `close_reason` (swipe_close, other) |
| `commander_mode_opened` | `focus_seat_index`, `target_seat_index`, `commander_damage_direction` (in, out), `target_was_eliminated_before_open` |
| `commander_mode_confirmed` | above + `elimination_happened`, `death_confirmation_pending_set`, `draft_delta_total`, `slots_edited_count` |
| `commander_mode_cancelled` | above + `cancel_reason` (mode_switch) |
| `toxic_mode_opened` / `toxic_mode_confirmed` / `toxic_mode_cancelled` | `seat_index`, and the same confirm / cancel extras |
| `pending_death_confirmed` | `seat_index`, `elimination_finalized` |
| `revive_applied` | `seat_index`, `revive_succeeded` |
| `resign_seat` | `seat_index`, `elimination_immediate` |
| `pace_nudge_shown` / `pace_nudge_dismissed` | `idle_minutes_setting`, `pace_trigger` (idle_timer, hub_wheel) / `dismiss_reason` (double_tap, combat_activity) |
| `victory_overlay_shown` / `victory_overlay_dismissed` | `winner_seat_index` |
| `dice_overlay_shown` / `dice_overlay_dismissed` | `dice_count`, `sides`, `source` (shake, hub_wheel) / `dismiss_reason` (tap_outside, done_button) |
| `countdown_overlay_shown` / `countdown_overlay_dismissed` | `configured_seconds`, `elapsed_seconds`, `dismiss_reason` (completed, tap_early) |
| `seat_swap_completed` | `from_seat_index`, `to_seat_index` |
| `commander_selection_opened` / `commander_selection_completed` | `player_count`, `starting_life`, `commander_pick_count`, `guest_seat_count`, `linked_profile_count` |
| `commander_picker_opened` / `commander_picker_confirmed` | `source` (launch, in_seat, profile_favorites), `seat_index`, `has_partner`, `has_background`, `used_favorite`, `selection_method` (search, favorite, skip) |
| `profile_linked_to_seat` | `seat_index`, `link_source` (launch_configure, seat_options, seat_options_direct) |
| `seat_swipe_hint_shown` | `replay`, `reduce_motion` |
| `starting_player_roulette_started` / `_round_landed` / `_completed` | `player_count` / `seat_index`, `remaining_count` / `winner_seat_index` |
| `feedback_form_opened`, `feedback_report_submitted` (`delivery`, `category`), `feedback_report_failed` (`category`, `error_code`) | |

The telemetry module exposes one typed function per event, so a misspelled event or parameter is a compile error.
