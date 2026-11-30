/**
 * Saved setting names. Kept identical to the Swift app's UserDefaults keys
 * (docs/blueprint/04-settings-and-data.md) so a later import stays simple.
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

  defeatQuips: 'app.defeatQuips',
  paceNudgeQuips: 'app.paceNudge.quips',
  victoryQuips: 'app.victory.quips',
  startingPlayerLoserQuips: 'app.startingPlayer.loserQuips',
  launchLogoSecretQuips: 'app.launchLogo.secretQuips',

  lastPodGroupId: 'session.lastPodGroupID',
  forceConfigureNewGame: 'session.forceConfigureNewGame',
  forceConfigureNewGamePlayerCount: 'session.forceConfigureNewGamePlayerCount',
  quickGamePlayerCount: 'session.quickGame.playerCount',
  quickGameStartingLife: 'session.quickGame.startingLife',

  /** New in the rebuild (decision 3): the table in progress. */
  gameInProgress: 'game.inProgress',
  /** New in the rebuild: recent life changes for the table in progress (Menu > Life log). */
  gameLifeLog: 'game.lifeLog',
  /** New in the rebuild (step 13): hidden Developer Settings unlocked from the version number. */
  devModeEnabled: 'app.devMode.enabled',
  /** New in the rebuild: move the table's top down so no seat sits under the Dynamic Island. */
  avoidDynamicIsland: 'app.table.avoidDynamicIsland',
  /** New in the rebuild: game time beside the Dynamic Island (needs avoidDynamicIsland). */
  topGameClock: 'app.table.topGameClock',
} as const;
