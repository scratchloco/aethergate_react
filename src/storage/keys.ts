/**
 * Saved setting names. Kept identical to the Swift app's UserDefaults keys
 * (docs/blueprint/04-settings-and-data.md) so a later import stays simple.
 * Quip lists get their keys with their own step.
 */
export const KEYS = {
  distractionFree: 'app.distractionFree',
  autoDeath: 'app.autoDeath',
  longPressSpeedCount: 'app.longPressSpeedCount',
  longPressStep: 'app.longPressStep',
  shakeDiceEnabled: 'app.shakeDice.enabled',
  shakeDiceSides: 'app.shakeDice.sides',
  paceNudgeEnabled: 'app.paceNudge.enabled',
  paceNudgeMinutes: 'app.paceNudge.minutes',
  hubWheelLongPressEnabled: 'app.hubWheel.longPressEnabled',
  hubWheelShowDice: 'app.hubWheel.showDice',
  hubWheelShowPaceMessage: 'app.hubWheel.showPaceMessage',
  hubWheelShowResetLife: 'app.hubWheel.showResetLife',
  hubWheelShowCountdown: 'app.hubWheel.showCountdown',
  hubWheelShowStartingPlayer: 'app.hubWheel.showStartingPlayer',
  hubWheelCountdownSeconds: 'app.hubWheel.countdownSeconds',
  allowNSFWQuips: 'app.quips.allowNSFW',
  seatSwipeHintHasShown: 'app.seatSwipeHint.hasShown',
  tableLayoutStyleByPlayerCount: 'app.tableLayoutStyleByPlayerCount',

  lastPodGroupId: 'session.lastPodGroupID',
  forceConfigureNewGame: 'session.forceConfigureNewGame',
  forceConfigureNewGamePlayerCount: 'session.forceConfigureNewGamePlayerCount',
  quickGamePlayerCount: 'session.quickGame.playerCount',
  quickGameStartingLife: 'session.quickGame.startingLife',

  /** New in the rebuild (decision 3): the table in progress. */
  gameInProgress: 'game.inProgress',
} as const;
