/**
 * Firebase Analytics. Port of `Telemetry.swift`: the same event names, parameter names and
 * values, so the dashboards and the data already collected keep working across both apps.
 *
 * - One typed function per event, so a misspelled event or parameter is a compile error.
 * - Values are strings and numbers only (yes/no is sent as 1/0).
 * - Never player names, commander names or deck links.
 * - Dev sessions (`npx expo start`) log every event to the console; collection is off there.
 *
 * Not ported: the four commander_selection / commander_picker events, because commander
 * selection was dropped from the rebuild (step 10).
 *
 * Added in the rebuild (new values, same events): `hub_item_selected` item `life_log` (the
 * Menu's Life log) and the `two_headed_giant_enabled` match parameter.
 */
import {
  hasPartnerCommander,
  isEliminated,
  isTwoHeadedGiant,
  type GameState,
  type MatchResultKind,
  type StoredQuip,
} from '../rules';
import { builtInQuips } from '../rules/quips';
import { layoutStyleFor, type Settings } from '../state/settings';
import { appBuild, appPlatform, appVersion } from './appInfo';
import { firebase } from './firebase';

// ---- Where events go ----

export type ParamValue = string | number;
export type Params = Record<string, ParamValue>;

export type AnalyticsSink = {
  logEvent: (name: EventName, params: Params) => void;
  setUserProperty: (name: UserPropertyName, value: string) => void;
};

const firebaseSink: AnalyticsSink = {
  logEvent: (name, params) => {
    if (__DEV__ && process.env.NODE_ENV !== 'test') console.log(`Telemetry event: ${name}`, params);
    const fb = firebase();
    if (!fb) return;
    // Returns nothing in the typings but a promise at runtime on some versions.
    void Promise.resolve(fb.analytics.logEvent(fb.analytics.getAnalytics(), name, params)).catch(
      () => {},
    );
  },
  setUserProperty: (name, value) => {
    const fb = firebase();
    if (!fb) return;
    fb.analytics.setUserProperty(fb.analytics.getAnalytics(), name, value).catch(() => {});
  },
};

let sink: AnalyticsSink = firebaseSink;

/** Tests: capture events instead of sending them. Pass nothing to go back to Firebase. */
export function setAnalyticsSink(next?: AnalyticsSink): void {
  sink = next ?? firebaseSink;
}

/** What the match context reads besides the game: settings and the clock. */
export type TelemetryEnv = { settings: Settings; now: number };

let envSource: (() => TelemetryEnv) | undefined;

/** Wired at start (state/telemetryWiring.ts) so this file does not import the stores. */
export function setTelemetryEnv(source: () => TelemetryEnv): void {
  envSource = source;
}

function env(): TelemetryEnv | undefined {
  return envSource?.();
}

function log(name: EventName, params: Params): void {
  try {
    sink.logEvent(name, params);
  } catch {
    // Analytics must never break the table.
  }
}

const flag = (b: boolean): number => (b ? 1 : 0);

// ---- Names ----

export type EventName =
  | 'session_launch_action'
  | 'game_setup_applied'
  | 'hub_item_selected'
  | 'hub_wheel_action'
  | 'hub_wheel_opened'
  | 'hub_wheel_dismissed'
  | 'seat_options_opened'
  | 'seat_options_closed'
  | 'commander_mode_opened'
  | 'commander_mode_confirmed'
  | 'commander_mode_cancelled'
  | 'toxic_mode_opened'
  | 'toxic_mode_confirmed'
  | 'toxic_mode_cancelled'
  | 'pending_death_confirmed'
  | 'revive_applied'
  | 'resign_seat'
  | 'pace_nudge_shown'
  | 'pace_nudge_dismissed'
  | 'victory_overlay_shown'
  | 'victory_overlay_dismissed'
  | 'match_started'
  | 'match_abandoned'
  | 'match_reset'
  | 'match_completed'
  | 'life_reset_applied'
  | 'dice_overlay_shown'
  | 'dice_overlay_dismissed'
  | 'countdown_overlay_shown'
  | 'countdown_overlay_dismissed'
  | 'seat_swap_completed'
  | 'profile_linked_to_seat'
  | 'seat_swipe_hint_shown'
  | 'starting_player_roulette_started'
  | 'starting_player_roulette_round_landed'
  | 'starting_player_roulette_completed'
  | 'feedback_form_opened'
  | 'feedback_report_submitted'
  | 'feedback_report_failed'
  | 'telemetry_debug_ping';

export type UserPropertyName =
  | 'app_platform'
  | 'app_version'
  | 'app_build'
  | 'distraction_free'
  | 'auto_death'
  | 'pace_nudge_enabled'
  | 'shake_dice_enabled'
  | 'hub_wheel_enabled'
  | 'long_press_step'
  | 'pace_nudge_minutes'
  | 'custom_defeat_quips'
  | 'profile_count_bucket'
  | 'has_saved_pod';

export type SessionLaunchAction =
  'resume_pod' | 'quick_game' | 'new_game' | 'play_from_pod' | 'settings' | 'help';
export type HubItem =
  | 'restart_game'
  | 'new_game'
  | 'game_history'
  | 'return_home'
  | 'settings'
  | 'game_setup'
  | 'profiles_and_pods'
  | 'help'
  | 'life_log';
export type HubWheelAction =
  'dice' | 'pace_message' | 'reset_life' | 'countdown' | 'starting_player';
export type GameSetupSource = 'game_setup_view' | 'hub_restart';
export type MatchStartSource = 'launch_new_game' | 'launch_pod' | 'launch_resume' | 'game_setup';
export type MatchAbandonReason = 'return_home' | 'new_game';
export type MatchResetReason = 'hub_wheel' | 'hub_restart' | 'game_setup';
export type LifeResetSource = 'hub_wheel';
export type DamageModeCancelReason = 'mode_switch';
export type SeatOptionsCloseReason = 'swipe_close' | 'other';
export type PaceNudgeTrigger = 'idle_timer' | 'hub_wheel';
export type PaceNudgeDismissReason = 'double_tap' | 'combat_activity';
export type DiceOverlayDismissReason = 'tap_outside' | 'done_button';
export type DiceOverlaySource = 'shake' | 'hub_wheel';
export type CountdownDismissReason = 'completed' | 'tap_early';
export type CommanderDamageDirection = 'in' | 'out';
export type ProfileLinkSource = 'launch_configure' | 'seat_options' | 'seat_options_direct';
export type FeedbackDelivery = 'server' | 'failed';

// ---- User properties ----

export function profileCountBucket(count: number): string {
  if (count <= 0) return '0';
  if (count === 1) return '1';
  if (count <= 5) return '2_5';
  return '6_plus';
}

/** Swift `QuipCatalog.hasCustomOrModifiedBuiltIns` for the defeat list. */
export function hasCustomOrModifiedDefeatQuips(stored: readonly StoredQuip[]): boolean {
  if (stored.some((l) => l.builtInKey === undefined)) return true;
  const catalog = builtInQuips('defeat');
  const shippedByKey = new Map(catalog.map((l) => [l.builtInKey, l]));
  const storedKeys = new Set(stored.map((l) => l.builtInKey));
  if (storedKeys.size !== shippedByKey.size) return true;
  for (const key of storedKeys) if (!shippedByKey.has(key)) return true;
  return stored.some((l) => {
    const shipped = shippedByKey.get(l.builtInKey);
    return shipped !== undefined && (l.text !== shipped.text || l.isNSFW !== shipped.isNSFW);
  });
}

/** Version, build and platform. Call once at start. */
export function configureAppUserProperties(): void {
  try {
    sink.setUserProperty('app_platform', appPlatform());
    sink.setUserProperty('app_version', appVersion());
    sink.setUserProperty('app_build', appBuild());
  } catch {
    // Never block start-up.
  }
  if (__DEV__) log('telemetry_debug_ping', { source: 'app_launch' });
}

export type UserPropertyInput = {
  settings: Settings;
  defeatQuips: readonly StoredQuip[];
  profileCount?: number;
  podCount?: number;
};

/** Settings-based user properties. At start, when Settings closes, and when player or pod counts change. */
export function syncUserProperties({
  settings: s,
  defeatQuips,
  profileCount,
  podCount,
}: UserPropertyInput): void {
  const props: [UserPropertyName, string][] = [
    ['distraction_free', String(flag(s.distractionFree))],
    ['auto_death', String(flag(s.autoDeath))],
    ['pace_nudge_enabled', String(flag(s.paceNudgeEnabled))],
    ['shake_dice_enabled', String(flag(s.shakeDiceEnabled))],
    ['hub_wheel_enabled', String(flag(s.hubWheelLongPressEnabled))],
    ['long_press_step', String(s.longPressStep)],
    ['pace_nudge_minutes', String(s.paceNudgeMinutes)],
    ['custom_defeat_quips', String(flag(hasCustomOrModifiedDefeatQuips(defeatQuips)))],
  ];
  if (profileCount !== undefined)
    props.push(['profile_count_bucket', profileCountBucket(profileCount)]);
  if (podCount !== undefined) props.push(['has_saved_pod', String(flag(podCount > 0))]);
  try {
    for (const [name, value] of props) sink.setUserProperty(name, value);
  } catch {
    // Analytics must never break Settings.
  }
}

// ---- Match context ----

/** Shared in-match context (no names). Swift `enrichedMatchParams`. */
export function matchContext(game: GameState, e: TelemetryEnv | undefined = env()): Params {
  const count = game.players.length;
  const eliminated = game.players.filter(isEliminated).length;
  const settings = e?.settings;
  const params: Params = {
    match_session_id: game.sessionId,
    player_count: count,
    match_elapsed_seconds: Math.max(
      0,
      Math.floor(((e?.now ?? Date.now()) - game.matchStartedAt) / 1000),
    ),
    linked_profile_count: game.players.filter((p) => p.linkedProfileId !== undefined).length,
    has_active_pod: flag(game.activePodGroupId !== undefined),
    starting_life: game.players[0]?.startingLife ?? 40,
    eliminated_count: eliminated,
    remaining_count: Math.max(0, count - eliminated),
    had_pending_death: flag(game.players.some((p) => p.deathConfirmationPending)),
    two_headed_giant_enabled: flag(isTwoHeadedGiant(game)),
  };
  if (settings) {
    params.auto_death_enabled = flag(settings.autoDeath);
    params.distraction_free_enabled = flag(settings.distractionFree);
    params.table_layout_style = layoutStyleFor(settings, count);
  }
  return params;
}

function withGame(game: GameState, extra: Params = {}): Params {
  return { ...matchContext(game), ...extra };
}

/** Swift `matchOutcomeParams`. */
export function matchOutcome(game: GameState): Params {
  const eliminated = game.players.filter(isEliminated);
  const first = game.players[0]?.startingLife;
  return {
    elimination_count: eliminated.length,
    commander_damage_eliminations: game.players.filter((p) => p.lostToCommanderDamage).length,
    toxic_eliminations: game.players.filter((p) => p.lostToToxicPoison).length,
    life_eliminations: eliminated.filter(
      (p) => !p.lostToCommanderDamage && !p.lostToToxicPoison && p.currentLife <= 0,
    ).length,
    resign_count: game.matchResignCount,
    revive_count_this_match: game.matchReviveCount,
    commander_selected_count: game.players.filter((p) => p.commander !== undefined).length,
    partner_commander_count: game.players.filter(hasPartnerCommander).length,
    per_seat_starting_life_used: flag(game.players.some((p) => p.startingLife !== first)),
  };
}

// ---- Session lifecycle ----

export function matchStarted(game: GameState, source: MatchStartSource): void {
  log('match_started', withGame(game, { source }));
}

export function matchAbandoned(game: GameState, reason: MatchAbandonReason): void {
  log('match_abandoned', withGame(game, { abandon_reason: reason }));
}

export function matchReset(game: GameState, reason: MatchResetReason): void {
  log('match_reset', withGame(game, { reset_reason: reason }));
}

export function lifeResetApplied(game: GameState, source: LifeResetSource): void {
  log('life_reset_applied', withGame(game, { source }));
}

/** `winnerSeatIndex` is -1 for a draw. */
export function matchCompleted(
  game: GameState,
  winnerSeatIndex: number,
  resultKind: MatchResultKind,
  endedAt: number,
): void {
  log(
    'match_completed',
    withGame(game, {
      ...matchOutcome(game),
      winner_seat_index: winnerSeatIndex,
      result_kind: resultKind,
      match_duration_seconds: Math.max(0, Math.floor((endedAt - game.matchStartedAt) / 1000)),
    }),
  );
}

// ---- Launch and setup ----

export function sessionLaunchAction(
  action: SessionLaunchAction,
  game?: GameState,
  startingLife?: number,
): void {
  const params: Params = { action };
  if (game) {
    params.match_session_id = game.sessionId;
    params.player_count = game.players.length;
  }
  if (startingLife !== undefined) params.starting_life = startingLife;
  log('session_launch_action', params);
}

export function gameSetupApplied(game: GameState, source: GameSetupSource): void {
  log('game_setup_applied', withGame(game, { source }));
}

export function profileLinkedToSeat(
  seatIndex: number,
  game: GameState | undefined,
  source: ProfileLinkSource,
): void {
  const base = game ? matchContext(game) : {};
  log('profile_linked_to_seat', { ...base, seat_index: seatIndex, link_source: source });
}

// ---- Hub ----

export function hubItemSelected(item: HubItem, game: GameState | undefined): void {
  log('hub_item_selected', { ...(game ? matchContext(game) : {}), item });
}

export function hubWheelOpened(game: GameState): void {
  log('hub_wheel_opened', withGame(game));
}

export function hubWheelDismissed(game: GameState): void {
  log('hub_wheel_dismissed', withGame(game));
}

export function hubWheelAction(action: HubWheelAction, game: GameState): void {
  log('hub_wheel_action', withGame(game, { action }));
}

export function startingPlayerRouletteStarted(game: GameState, playerCount: number): void {
  log('starting_player_roulette_started', withGame(game, { player_count: playerCount }));
}

export function startingPlayerRouletteRoundLanded(
  game: GameState,
  seatIndex: number,
  remainingBefore: number,
): void {
  log(
    'starting_player_roulette_round_landed',
    withGame(game, { seat_index: seatIndex, remaining_count: remainingBefore - 1 }),
  );
}

export function startingPlayerRouletteCompleted(game: GameState, winnerSeatIndex: number): void {
  log('starting_player_roulette_completed', withGame(game, { winner_seat_index: winnerSeatIndex }));
}

// ---- Seat options ----

export function seatOptionsOpened(seatIndex: number, game: GameState): void {
  log('seat_options_opened', withGame(game, { seat_index: seatIndex }));
}

export function seatOptionsClosed(
  seatIndex: number,
  reason: SeatOptionsCloseReason,
  game: GameState,
): void {
  log('seat_options_closed', withGame(game, { seat_index: seatIndex, close_reason: reason }));
}

// ---- Commander damage and poison ----

export type DraftMetrics = { draftDeltaTotal: number; slotsEditedCount: number };

export function commanderModeOpened(
  focusSeatIndex: number,
  direction: CommanderDamageDirection,
  game: GameState,
): void {
  const focus = game.players[focusSeatIndex];
  log(
    'commander_mode_opened',
    withGame(game, {
      focus_seat_index: focusSeatIndex,
      target_seat_index: focusSeatIndex,
      commander_damage_direction: direction,
      target_was_eliminated_before_open: flag(focus !== undefined && isEliminated(focus)),
    }),
  );
}

export function commanderModeConfirmed(
  focusSeatIndex: number,
  direction: CommanderDamageDirection,
  game: GameState,
  outcome: { eliminationHappened: boolean; deathConfirmationPendingSet: boolean },
  metrics: DraftMetrics,
  focusWasEliminatedBeforeOpen: boolean,
): void {
  log(
    'commander_mode_confirmed',
    withGame(game, {
      focus_seat_index: focusSeatIndex,
      target_seat_index: focusSeatIndex,
      commander_damage_direction: direction,
      elimination_happened: flag(outcome.eliminationHappened),
      death_confirmation_pending_set: flag(outcome.deathConfirmationPendingSet),
      draft_delta_total: metrics.draftDeltaTotal,
      slots_edited_count: metrics.slotsEditedCount,
      target_was_eliminated_before_open: flag(focusWasEliminatedBeforeOpen),
    }),
  );
}

export function commanderModeCancelled(
  focusSeatIndex: number,
  direction: CommanderDamageDirection,
  game: GameState,
  reason: DamageModeCancelReason,
  metrics: DraftMetrics,
): void {
  log(
    'commander_mode_cancelled',
    withGame(game, {
      focus_seat_index: focusSeatIndex,
      target_seat_index: focusSeatIndex,
      commander_damage_direction: direction,
      cancel_reason: reason,
      draft_delta_total: metrics.draftDeltaTotal,
      slots_edited_count: metrics.slotsEditedCount,
    }),
  );
}

export function toxicModeOpened(seatIndex: number, game: GameState): void {
  log('toxic_mode_opened', withGame(game, { seat_index: seatIndex }));
}

export function toxicModeConfirmed(
  seatIndex: number,
  game: GameState,
  outcome: { eliminationHappened: boolean; deathConfirmationPendingSet: boolean },
  metrics: DraftMetrics,
): void {
  log(
    'toxic_mode_confirmed',
    withGame(game, {
      seat_index: seatIndex,
      elimination_happened: flag(outcome.eliminationHappened),
      death_confirmation_pending_set: flag(outcome.deathConfirmationPendingSet),
      draft_delta_total: metrics.draftDeltaTotal,
      slots_edited_count: metrics.slotsEditedCount,
    }),
  );
}

export function toxicModeCancelled(
  seatIndex: number,
  game: GameState,
  reason: DamageModeCancelReason,
  metrics: DraftMetrics,
): void {
  log(
    'toxic_mode_cancelled',
    withGame(game, {
      seat_index: seatIndex,
      cancel_reason: reason,
      draft_delta_total: metrics.draftDeltaTotal,
      slots_edited_count: metrics.slotsEditedCount,
    }),
  );
}

// ---- Knockouts ----

export function pendingDeathConfirmed(
  seatIndex: number,
  game: GameState,
  eliminationFinalized: boolean,
): void {
  log(
    'pending_death_confirmed',
    withGame(game, { seat_index: seatIndex, elimination_finalized: flag(eliminationFinalized) }),
  );
}

export function reviveApplied(seatIndex: number, game: GameState, reviveSucceeded: boolean): void {
  log(
    'revive_applied',
    withGame(game, { seat_index: seatIndex, revive_succeeded: flag(reviveSucceeded) }),
  );
}

export function resignSeat(
  seatIndex: number,
  game: GameState,
  eliminationImmediate: boolean,
): void {
  log(
    'resign_seat',
    withGame(game, { seat_index: seatIndex, elimination_immediate: flag(eliminationImmediate) }),
  );
}

// ---- Overlays ----

export function paceNudgeShown(game: GameState, trigger: PaceNudgeTrigger): void {
  log(
    'pace_nudge_shown',
    withGame(game, {
      idle_minutes_setting: env()?.settings.paceNudgeMinutes ?? 0,
      pace_trigger: trigger,
    }),
  );
}

export function paceNudgeDismissed(game: GameState, reason: PaceNudgeDismissReason): void {
  log('pace_nudge_dismissed', withGame(game, { dismiss_reason: reason }));
}

export function seatSwipeHintShown(game: GameState, replay: boolean, reduceMotion: boolean): void {
  log(
    'seat_swipe_hint_shown',
    withGame(game, { replay: flag(replay), reduce_motion: flag(reduceMotion) }),
  );
}

export function victoryOverlayShown(winnerSeatIndex: number, game: GameState): void {
  log('victory_overlay_shown', withGame(game, { winner_seat_index: winnerSeatIndex }));
}

export function victoryOverlayDismissed(winnerSeatIndex: number, game: GameState): void {
  log('victory_overlay_dismissed', withGame(game, { winner_seat_index: winnerSeatIndex }));
}

export function diceOverlayShown(
  game: GameState,
  diceCount: number,
  sides: number,
  source: DiceOverlaySource,
): void {
  log('dice_overlay_shown', withGame(game, { dice_count: diceCount, sides, source }));
}

export function diceOverlayDismissed(game: GameState, reason: DiceOverlayDismissReason): void {
  log('dice_overlay_dismissed', withGame(game, { dismiss_reason: reason }));
}

export function countdownOverlayShown(game: GameState, configuredSeconds: number): void {
  log('countdown_overlay_shown', withGame(game, { configured_seconds: configuredSeconds }));
}

export function countdownOverlayDismissed(
  game: GameState,
  reason: CountdownDismissReason,
  configuredSeconds: number,
  elapsedSeconds: number,
): void {
  log(
    'countdown_overlay_dismissed',
    withGame(game, {
      dismiss_reason: reason,
      configured_seconds: configuredSeconds,
      elapsed_seconds: elapsedSeconds,
    }),
  );
}

export function seatSwapCompleted(
  fromSeatIndex: number,
  toSeatIndex: number,
  game: GameState,
): void {
  log(
    'seat_swap_completed',
    withGame(game, { from_seat_index: fromSeatIndex, to_seat_index: toSeatIndex }),
  );
}

// ---- Feedback ----

export function feedbackFormOpened(): void {
  log('feedback_form_opened', {});
}

export function feedbackReportSubmitted(delivery: FeedbackDelivery, category: string): void {
  log('feedback_report_submitted', { delivery, category });
}

export function feedbackReportFailed(category: string, errorCode: string): void {
  log('feedback_report_failed', { category, error_code: errorCode, delivery: 'failed' });
}
