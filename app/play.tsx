import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { NavigationBar } from 'expo-navigation-bar';
import { Redirect, router, useIsFocused } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useShallow } from 'zustand/react/shallow';

import {
  applyGameSetup,
  closeSeatOptions,
  isMatchUnfinished,
  isPaceNudgeDue,
  isToxicModeOpen,
  isTwoHeadedGiant,
  noteTableActivity,
  PACE_CHECK_INTERVAL_MS,
  resetToStartingLife,
  settleTransientModes,
  tableLayoutFor,
  type EarlyEndChoice,
} from '../src/rules';
import {
  applyGame,
  gameStore,
  isAnythingOpen,
  isWheelAvailable,
  layoutStyleFor,
  leaveTable,
  randomPaceQuip,
  randomVictoryQuip,
  recordEarlyEndForCurrentGame,
  swipeHintReplayStore,
  resetTableUi,
  setTableUi,
  settingsStore,
  tableUiStore,
  useGame,
  useSettings,
  updateSettingsNow,
  useSwipeHintReplayPending,
  useTableUi,
  wheelShortcuts,
  type PendingReset,
  type WheelShortcut,
} from '../src/state';
import * as Telemetry from '../src/services/telemetry';
import { LifeLogPopup } from '../src/ui/play/LifeLogPopup';
import { successFeedback, tapFeedback } from '../src/ui/feedback';
import { DicePopup } from '../src/ui/play/DicePopup';
import {
  CountdownOverlay,
  PaceNudgeOverlay,
  RouletteTapCatcher,
} from '../src/ui/play/FullScreenOverlays';
import { MenuPopup, type MenuItem } from '../src/ui/play/MenuPopup';
import { PlayTable } from '../src/ui/play/PlayTable';
import { startRoulette, stopRoulette, tapRoulette } from '../src/ui/play/rouletteRunner';
import { useShake } from '../src/ui/play/shake';
import { hintDecision, startHint, stopHint } from '../src/ui/play/swipeHint';
import { ShortcutWheel } from '../src/ui/play/ShortcutWheel';
import { VictoryOverlay } from '../src/ui/play/VictoryOverlay';
import { WhoWonPopup } from '../src/ui/play/WhoWonPopup';

/** Wake-lock tag for the play table, so nothing else can release it by accident. */
const TABLE_KEEP_AWAKE_TAG = 'playTable';

/** Opening anything over the table applies an open commander or toxic edit and closes seat options. */
function settleTable() {
  applyGame((g, env) => settleTransientModes(g, env));
}

/** The table right now, for analytics. */
function currentGame() {
  return gameStore.getState().game;
}

const MENU_ITEM_EVENT: Record<MenuItem, Telemetry.HubItem> = {
  restart: 'restart_game',
  newGame: 'new_game',
  returnHome: 'return_home',
  lifeLog: 'life_log',
  settings: 'settings',
};

const SHORTCUT_EVENT: Record<WheelShortcut, Telemetry.HubWheelAction> = {
  dice: 'dice',
  pace: 'pace_message',
  rematch: 'reset_life',
  timer: 'countdown',
  goFirst: 'starting_player',
};

/** The single die the dice popup rolls (Swift `dice_count`). */
const DICE_COUNT = 1;

function showDice(source: Telemetry.DiceOverlaySource) {
  setTableUi({ dice: { rerollTick: 0 } });
  const game = currentGame();
  const sides = settingsStore.getState().settings.shakeDiceSides;
  if (game) Telemetry.diceOverlayShown(game, DICE_COUNT, sides, source);
}

function showPace(trigger: Telemetry.PaceNudgeTrigger) {
  setTableUi({ paceQuip: randomPaceQuip() });
  const game = currentGame();
  if (game) Telemetry.paceNudgeShown(game, trigger);
}

/**
 * The play table and everything that opens over it, stacked bottom to top as in the blueprint
 * (03-screens-and-flows.md, "Overlay stacking order"): Menu, Who won?, shortcut wheel,
 * roulette tap catcher, countdown, dice, pace nudge, victory.
 */
export default function PlayScreen() {
  const hasGame = useGame((g) => g !== undefined);
  const victory = useGame((g) => g?.victory);
  const startedAt = useGame((g) => g?.matchStartedAt ?? 0);
  const lastActivityAt = useGame((g) => g?.lastTableActivityAt ?? 0);
  const ui = useTableUi((s) => s);
  const shortcuts = useSettings(useShallow(wheelShortcuts));
  const shakeEnabled = useSettings((s) => s.shakeDiceEnabled);
  const reduceMotion = useReducedMotion();
  const [celebration, setCelebration] = useState<{ name: string; quip: string } | undefined>();
  // False while a sheet (Settings, New Game, a seat sheet...) covers the table: no hint, pace
  // nudge or shake then.
  const focused = useIsFocused();
  const focusedRef = useRef(focused);
  useEffect(() => {
    focusedRef.current = focused;
  }, [focused]);

  // The screen stays awake only while the table is on screen. A sheet over it (Settings, New
  // Game, Game History, a seat sheet) or leaving the table lets the phone sleep as normal.
  const keepAwake = hasGame && focused;
  useEffect(() => {
    if (!keepAwake) return;
    activateKeepAwakeAsync(TABLE_KEEP_AWAKE_TAG).catch(() => {});
    return () => {
      deactivateKeepAwake(TABLE_KEEP_AWAKE_TAG).catch(() => {});
    };
  }, [keepAwake]);

  // Leaving the table closes everything that was open over it.
  useEffect(() => {
    return () => {
      stopHint();
      stopRoulette();
      resetTableUi();
    };
  }, []);

  // ---- Victory ----

  // A new winner (or a different one after a revive) gets the victory screen once.
  const [seenWinner, setSeenWinner] = useState(victory?.playerId);
  if (victory?.playerId !== seenWinner) {
    setSeenWinner(victory?.playerId);
    if (victory) {
      setCelebration({ name: victory.playerName, quip: randomVictoryQuip() });
    } else {
      setCelebration(undefined);
    }
  }
  const celebrating = celebration !== undefined;
  useEffect(() => {
    if (!celebrating) return;
    const game = currentGame();
    if (game?.victory) Telemetry.victoryOverlayShown(game.victory.seatIndex, game);
    successFeedback();
    stopRoulette();
    setTableUi({ wheelOpen: false, countdownSeconds: undefined, menuOpen: false });
    applyGame((g) => closeSeatOptions(g));
  }, [celebrating]);
  const closeCelebration = useCallback(() => {
    setCelebration(undefined);
    const game = currentGame();
    if (game?.victory) Telemetry.victoryOverlayDismissed(game.victory.seatIndex, game);
  }, []);

  // ---- Hub: Menu and shortcut wheel ----

  const openMenu = useCallback(() => {
    settleTable();
    stopRoulette();
    setTableUi({ menuOpen: true, wheelOpen: false });
  }, []);
  const openWheel = useCallback(() => {
    settleTable();
    setTableUi({ wheelOpen: true });
    const game = currentGame();
    if (game) Telemetry.hubWheelOpened(game);
  }, []);
  const dismissWheel = useCallback(() => {
    setTableUi({ wheelOpen: false });
    const game = currentGame();
    if (game) Telemetry.hubWheelDismissed(game);
  }, []);

  // ---- Resets ("Who won?" first when the game is not over) ----

  const performReset = useCallback((reset: PendingReset, ended: boolean) => {
    const before = currentGame();
    switch (reset) {
      case 'restart':
        if (before) Telemetry.matchReset(before, 'hub_restart');
        applyGame(
          (g, env) => applyGameSetup(g, g.players.length, g.players[0]?.startingLife ?? 40, env),
          {
            after: (_, next) => {
              Telemetry.matchStarted(next, 'game_setup');
              Telemetry.gameSetupApplied(next, 'hub_restart');
            },
          },
        );
        return;
      case 'rematch':
        if (before) Telemetry.matchReset(before, 'hub_wheel');
        applyGame((g, env) => resetToStartingLife(g, env), {
          after: (_, next) => Telemetry.lifeResetApplied(next, 'hub_wheel'),
        });
        return;
      case 'newGame':
        if (before) Telemetry.matchAbandoned(before, 'new_game');
        router.push({
          pathname: '/new-game',
          params: {
            from: 'table',
            players: String(gameStore.getState().game?.players.length ?? 4),
          },
        });
        return;
      case 'returnHome':
        if (before) Telemetry.matchAbandoned(before, 'return_home');
        // A game just ended with "Who won?" is not offered as Resume Game.
        leaveTable({ discard: ended });
        router.replace('/');
        return;
    }
  }, []);
  const requestReset = useCallback(
    (reset: PendingReset) => {
      settleTable();
      const game = gameStore.getState().game;
      if (game && isMatchUnfinished(game)) setTableUi({ whoWon: reset });
      else performReset(reset, false);
    },
    [performReset],
  );
  const chooseEarlyEnd = useCallback(
    (choice: EarlyEndChoice) => {
      const reset = tableUiStore.getState().whoWon;
      recordEarlyEndForCurrentGame(choice);
      setTableUi({ whoWon: undefined });
      if (reset) performReset(reset, true);
    },
    [performReset],
  );

  const onMenu = useCallback(
    (item: MenuItem) => {
      setTableUi({ menuOpen: false });
      Telemetry.hubItemSelected(MENU_ITEM_EVENT[item], currentGame());
      switch (item) {
        case 'restart':
          return requestReset('restart');
        case 'newGame':
          return requestReset('newGame');
        case 'returnHome':
          return requestReset('returnHome');
        case 'lifeLog':
          return setTableUi({ lifeLogOpen: true });
        case 'settings':
          return router.push('/settings');
      }
    },
    [requestReset],
  );

  // ---- Shortcuts ----

  const onShortcut = useCallback(
    (shortcut: WheelShortcut) => {
      setTableUi({ wheelOpen: false });
      const game = currentGame();
      if (game) Telemetry.hubWheelAction(SHORTCUT_EVENT[shortcut], game);
      switch (shortcut) {
        case 'dice':
          return showDice('hub_wheel');
        case 'pace':
          return showPace('hub_wheel');
        case 'rematch':
          return requestReset('rematch');
        case 'timer': {
          const seconds = settingsStore.getState().settings.hubWheelCountdownSeconds;
          setTableUi({ countdownSeconds: seconds });
          if (game) Telemetry.countdownOverlayShown(game, seconds);
          return;
        }
        case 'goFirst': {
          settleTable();
          const game = gameStore.getState().game;
          const count = game?.players.length ?? 0;
          const style = layoutStyleFor(settingsStore.getState().settings, count);
          const layout = tableLayoutFor(style, count, isTwoHeadedGiant(game));
          return startRoulette(layout, count, reduceMotion);
        }
      }
    },
    [requestReset, reduceMotion],
  );

  // ---- Shake to roll ----

  const onShake = useCallback(() => {
    const now = tableUiStore.getState();
    if (now.dice) {
      setTableUi({ dice: { rerollTick: now.dice.rerollTick + 1 } });
      return;
    }
    if (isAnythingOpen(now) || celebrating) return;
    applyGame((g) => closeSeatOptions(g));
    tapFeedback();
    showDice('shake');
  }, [celebrating]);
  useShake(hasGame && shakeEnabled && focused, onShake);

  // ---- Pace nudge ----

  useEffect(() => {
    const check = () => {
      const { paceNudgeEnabled, paceNudgeMinutes } = settingsStore.getState().settings;
      const game = gameStore.getState().game;
      if (!paceNudgeEnabled || !game || game.victory) return;
      if (isAnythingOpen(tableUiStore.getState()) || AppState.currentState !== 'active') return;
      if (!focusedRef.current) return;
      if (!isPaceNudgeDue(game.lastTableActivityAt, Date.now(), paceNudgeMinutes)) return;
      applyGame((g) => closeSeatOptions(g));
      showPace('idle_timer');
    };
    const t = setInterval(check, PACE_CHECK_INTERVAL_MS);
    return () => clearInterval(t);
  }, []);
  // Any life, poison or damage change closes it.
  useEffect(() => {
    if (tableUiStore.getState().paceQuip === undefined) return;
    setTableUi({ paceQuip: undefined });
    const game = currentGame();
    if (game) Telemetry.paceNudgeDismissed(game, 'combat_activity');
  }, [lastActivityAt]);
  const closePace = useCallback(() => {
    setTableUi({ paceQuip: undefined });
    const game = currentGame();
    if (game) Telemetry.paceNudgeDismissed(game, 'double_tap');
    applyGame((g, env) => noteTableActivity(g, env));
  }, []);

  // ---- First-time swipe hint ----

  const sessionId = useGame((g) => g?.sessionId);
  const seatBusy = useGame(
    (g) =>
      g?.commanderDamageMode !== undefined ||
      (g !== undefined && isToxicModeOpen(g)) ||
      (g?.expandedSeatOptionsIndices.length ?? 0) > 0,
  );
  const hintShown = useSettings((s) => s.seatSwipeHintHasShown);
  const distractionFree = useSettings((s) => s.distractionFree);
  const wheelAvailable = useSettings(isWheelAvailable);
  const replayPending = useSwipeHintReplayPending();
  const gateOpen = !isAnythingOpen(ui) && !celebrating && !ui.hint.running && hasGame && focused;
  const hintSessions = useRef(new Set<string>());
  useEffect(() => {
    if (!gateOpen || !sessionId) return;
    const decision = hintDecision({
      hasShown: hintShown,
      replayPending,
      distractionFree,
      alreadyRanThisGame: hintSessions.current.has(sessionId),
      seatBusy,
    });
    if (decision === 'wait') return;
    hintSessions.current.add(sessionId);
    const markShown = () => {
      swipeHintReplayStore.setState({ pending: false });
      updateSettingsNow({ seatSwipeHintHasShown: true });
    };
    if (decision === 'skip') {
      markShown();
      return;
    }
    const game = currentGame();
    if (game) Telemetry.seatSwipeHintShown(game, replayPending, reduceMotion);
    startHint({
      playerCount: game?.players.length ?? 0,
      reduceMotion,
      wheelPreview: wheelAvailable,
      tap: tapFeedback,
      onDone: markShown,
    });
  }, [
    gateOpen,
    sessionId,
    hintShown,
    replayPending,
    distractionFree,
    seatBusy,
    wheelAvailable,
    reduceMotion,
  ]);

  const closeCountdown = useCallback(
    (reason: Telemetry.CountdownDismissReason, elapsedSeconds: number) => {
      const configured = tableUiStore.getState().countdownSeconds;
      setTableUi({ countdownSeconds: undefined });
      const game = currentGame();
      if (game && configured !== undefined) {
        Telemetry.countdownOverlayDismissed(game, reason, configured, elapsedSeconds);
      }
    },
    [],
  );
  const closeDice = useCallback((reason: Telemetry.DiceOverlayDismissReason) => {
    setTableUi({ dice: undefined });
    const game = currentGame();
    if (game) Telemetry.diceOverlayDismissed(game, reason);
  }, []);

  if (!hasGame) return <Redirect href="/" />;

  const roulettePhase = ui.roulette.phase;

  return (
    <>
      {/* Android: the navigation bar hides while the table is on screen so it does not sit over
          the bottom seats (a swipe from the edge brings it back for a moment). It comes back
          when a sheet opens or the table closes. iOS has no navigation bar, so this does nothing there. */}
      <NavigationBar hidden={focused} />
      <PlayTable onOpenMenu={openMenu} onOpenWheel={openWheel} />

      {ui.menuOpen ? (
        <MenuPopup onSelect={onMenu} onClose={() => setTableUi({ menuOpen: false })} />
      ) : null}
      {ui.lifeLogOpen ? <LifeLogPopup onClose={() => setTableUi({ lifeLogOpen: false })} /> : null}
      {ui.whoWon ? (
        <WhoWonPopup onChoose={chooseEarlyEnd} onCancel={() => setTableUi({ whoWon: undefined })} />
      ) : null}
      {ui.wheelOpen ? (
        <ShortcutWheel
          shortcuts={shortcuts}
          center={ui.hubCenter}
          startedAt={startedAt}
          onSelect={onShortcut}
          onClose={dismissWheel}
        />
      ) : null}
      {ui.hint.wheelPreview ? (
        <ShortcutWheel
          preview
          shortcuts={shortcuts}
          center={ui.hubCenter}
          startedAt={startedAt}
          onSelect={() => {}}
          onClose={() => {}}
        />
      ) : null}
      {roulettePhase !== 'idle' ? (
        <RouletteTapCatcher finished={roulettePhase === 'winner'} onTap={tapRoulette} />
      ) : null}
      {ui.countdownSeconds !== undefined ? (
        <CountdownOverlay seconds={ui.countdownSeconds} onClose={closeCountdown} />
      ) : null}
      {ui.dice ? <DicePopup rerollTick={ui.dice.rerollTick} onClose={closeDice} /> : null}
      {ui.paceQuip !== undefined ? (
        <PaceNudgeOverlay quip={ui.paceQuip} onClose={closePace} />
      ) : null}
      {celebration ? (
        <VictoryOverlay
          winnerName={celebration.name}
          quip={celebration.quip}
          onClose={closeCelebration}
        />
      ) : null}
    </>
  );
}
