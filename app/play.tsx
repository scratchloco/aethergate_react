import { Redirect, router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, Text } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useShallow } from 'zustand/react/shallow';

import {
  applyGameSetup,
  closeSeatOptions,
  isMatchUnfinished,
  isPaceNudgeDue,
  noteTableActivity,
  PACE_CHECK_INTERVAL_MS,
  resetToStartingLife,
  settleTransientModes,
  tableLayout,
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
  requestSwipeHintReplay,
  swipeHintReplayStore,
  resetTableUi,
  setTableUi,
  settingsStore,
  startFromSetup,
  tableUiStore,
  useGame,
  useSettings,
  updateSettingsNow,
  useSwipeHintReplayPending,
  useTableUi,
  wheelShortcuts,
  type ComingSoon,
  type PendingReset,
  type WheelShortcut,
} from '../src/state';
import { Popup, SecondaryButton } from '../src/ui/components';
import { successFeedback, tapFeedback } from '../src/ui/feedback';
import { SeatColorSheet } from '../src/ui/play/SeatColorSheet';
import { SeatProfileSheet } from '../src/ui/play/SeatProfileSheet';
import { NewGameSetup } from '../src/ui/setup/NewGameSetup';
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
import { color, maxFontScale, type } from '../src/ui/theme';

const COMING_SOON: Record<ComingSoon, { title: string; body: string }> = {
  commander: {
    title: 'Commander',
    body: 'Commander search and favorites arrive with the Scryfall step.',
  },
  history: {
    title: 'Game History',
    body: 'The list of finished games arrives with the settings step. Games are already being saved.',
  },
  settings: { title: 'Settings', body: 'The settings screens arrive with the settings step.' },
};

/** Opening anything over the table applies an open commander or toxic edit and closes seat options. */
function settleTable() {
  applyGame((g, env) => settleTransientModes(g, env));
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
  const playerCount = useGame((g) => g?.players.length ?? 0);
  const ui = useTableUi((s) => s);
  const shortcuts = useSettings(useShallow(wheelShortcuts));
  const shakeEnabled = useSettings((s) => s.shakeDiceEnabled);
  const reduceMotion = useReducedMotion();
  const [celebration, setCelebration] = useState<{ name: string; quip: string } | undefined>();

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
    successFeedback();
    stopRoulette();
    setTableUi({ wheelOpen: false, countdownSeconds: undefined, menuOpen: false });
    applyGame((g) => closeSeatOptions(g));
  }, [celebrating]);
  const closeCelebration = useCallback(() => setCelebration(undefined), []);

  // ---- Hub: Menu and shortcut wheel ----

  const openMenu = useCallback(() => {
    settleTable();
    stopRoulette();
    setTableUi({ menuOpen: true, wheelOpen: false });
  }, []);
  const openWheel = useCallback(() => {
    settleTable();
    setTableUi({ wheelOpen: true });
  }, []);

  // ---- Resets ("Who won?" first when the game is not over) ----

  const performReset = useCallback((reset: PendingReset, ended: boolean) => {
    switch (reset) {
      case 'restart':
        applyGame((g, env) =>
          applyGameSetup(g, g.players.length, g.players[0]?.startingLife ?? 40, env),
        );
        return;
      case 'rematch':
        applyGame((g, env) => resetToStartingLife(g, env));
        return;
      case 'newGame':
        setTableUi({ newGameOpen: true });
        return;
      case 'returnHome':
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
      switch (item) {
        case 'restart':
          return requestReset('restart');
        case 'newGame':
          return requestReset('newGame');
        case 'returnHome':
          return requestReset('returnHome');
        case 'history':
          return setTableUi({ comingSoon: 'history' });
        case 'settings':
          return setTableUi({ comingSoon: 'settings' });
      }
    },
    [requestReset],
  );

  // ---- Shortcuts ----

  const onShortcut = useCallback(
    (shortcut: WheelShortcut) => {
      setTableUi({ wheelOpen: false });
      switch (shortcut) {
        case 'dice':
          return setTableUi({ dice: { rerollTick: 0 } });
        case 'pace':
          return setTableUi({ paceQuip: randomPaceQuip() });
        case 'rematch':
          return requestReset('rematch');
        case 'timer':
          return setTableUi({
            countdownSeconds: settingsStore.getState().settings.hubWheelCountdownSeconds,
          });
        case 'goFirst': {
          settleTable();
          const count = gameStore.getState().game?.players.length ?? 0;
          const style = layoutStyleFor(settingsStore.getState().settings, count);
          return startRoulette(tableLayout(style, count), count, reduceMotion);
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
    setTableUi({ dice: { rerollTick: 0 } });
  }, [celebrating]);
  useShake(hasGame && shakeEnabled, onShake);

  // ---- Pace nudge ----

  useEffect(() => {
    const check = () => {
      const { paceNudgeEnabled, paceNudgeMinutes } = settingsStore.getState().settings;
      const game = gameStore.getState().game;
      if (!paceNudgeEnabled || !game || game.victory) return;
      if (isAnythingOpen(tableUiStore.getState()) || AppState.currentState !== 'active') return;
      if (!isPaceNudgeDue(game.lastTableActivityAt, Date.now(), paceNudgeMinutes)) return;
      applyGame((g) => closeSeatOptions(g));
      setTableUi({ paceQuip: randomPaceQuip() });
    };
    const t = setInterval(check, PACE_CHECK_INTERVAL_MS);
    return () => clearInterval(t);
  }, []);
  // Any life, poison or damage change closes it.
  useEffect(() => {
    if (tableUiStore.getState().paceQuip !== undefined) setTableUi({ paceQuip: undefined });
  }, [lastActivityAt]);
  const closePace = useCallback(() => {
    setTableUi({ paceQuip: undefined });
    applyGame((g, env) => noteTableActivity(g, env));
  }, []);

  // ---- First-time swipe hint ----

  const sessionId = useGame((g) => g?.sessionId);
  const seatBusy = useGame(
    (g) =>
      g?.commanderDamageMode !== undefined ||
      g?.toxicModeSeatIndex !== undefined ||
      g?.expandedSeatOptionsIndex !== undefined,
  );
  const hintShown = useSettings((s) => s.seatSwipeHintHasShown);
  const distractionFree = useSettings((s) => s.distractionFree);
  const wheelAvailable = useSettings(isWheelAvailable);
  const replayPending = useSwipeHintReplayPending();
  const gateOpen = !isAnythingOpen(ui) && !celebrating && !ui.hint.running && hasGame;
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
    startHint({
      playerCount: gameStore.getState().game?.players.length ?? 0,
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

  const closeCountdown = useCallback(() => setTableUi({ countdownSeconds: undefined }), []);
  const closeDice = useCallback(() => setTableUi({ dice: undefined }), []);

  const sheetPlayer = useGame((g) =>
    ui.seatSheet ? g?.players[ui.seatSheet.seatIndex] : undefined,
  );
  const closeSeatSheet = useCallback(() => setTableUi({ seatSheet: undefined }), []);

  if (!hasGame) return <Redirect href="/" />;

  const soon = ui.comingSoon ? COMING_SOON[ui.comingSoon] : undefined;
  const roulettePhase = ui.roulette.phase;

  return (
    <>
      <PlayTable onOpenMenu={openMenu} onOpenWheel={openWheel} />

      {ui.menuOpen ? (
        <MenuPopup onSelect={onMenu} onClose={() => setTableUi({ menuOpen: false })} />
      ) : null}
      {ui.whoWon ? (
        <WhoWonPopup onChoose={chooseEarlyEnd} onCancel={() => setTableUi({ whoWon: undefined })} />
      ) : null}
      {ui.wheelOpen ? (
        <ShortcutWheel
          shortcuts={shortcuts}
          center={ui.hubCenter}
          startedAt={startedAt}
          onSelect={onShortcut}
          onClose={() => setTableUi({ wheelOpen: false })}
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

      <NewGameSetup
        visible={ui.newGameOpen}
        initialPlayerCount={playerCount}
        onClose={() => setTableUi({ newGameOpen: false })}
        onStart={(setup) => {
          setTableUi({ newGameOpen: false });
          startFromSetup(setup);
        }}
      />
      <SeatProfileSheet
        visible={ui.seatSheet?.kind === 'profile'}
        seatIndex={ui.seatSheet?.seatIndex ?? 0}
        linkedProfileId={sheetPlayer?.linkedProfileId}
        onClose={closeSeatSheet}
      />
      <SeatColorSheet
        player={ui.seatSheet?.kind === 'color' ? sheetPlayer : undefined}
        seatIndex={ui.seatSheet?.seatIndex ?? 0}
        onClose={closeSeatSheet}
      />
      <Popup visible={soon !== undefined} onClose={() => setTableUi({ comingSoon: undefined })}>
        <Text maxFontSizeMultiplier={maxFontScale} style={[type.cardTitle, styles.title]}>
          {soon?.title}
        </Text>
        <Text maxFontSizeMultiplier={maxFontScale} style={[type.body, styles.subtitle]}>
          {soon?.body}
        </Text>
        {ui.comingSoon === 'settings' ? (
          // Help's replay button arrives with the settings step; this lets it be tried now.
          <SecondaryButton
            label="Replay seat swipe hint"
            onPress={() => {
              requestSwipeHintReplay();
              setTableUi({ comingSoon: undefined });
            }}
          />
        ) : null}
        <SecondaryButton label="OK" onPress={() => setTableUi({ comingSoon: undefined })} />
      </Popup>
    </>
  );
}

const styles = StyleSheet.create({
  title: { color: color.text.primary },
  subtitle: { color: color.text.secondary },
});
