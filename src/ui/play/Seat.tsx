/**
 * One player's seat. Port of `PlayerSeat.swift` and its extensions: life and name, tap halves
 * with hold repeat, the tap total chip, swipes (commander damage received and dealt, seat
 * options, applying an edit), the commander and toxic editors, "Did you Die?", the death quip
 * and Revive.
 *
 * Feel: the swipe is decided on the UI thread. The options grid follows the finger there and
 * springs open or shut the moment the finger lifts; only the resulting table change goes to
 * JavaScript. Each seat reads only its own slice of the table, so a tap on one seat does not
 * redraw the others.
 */
import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { router } from 'expo-router';
import { StyleSheet, Text, View, type AccessibilityActionEvent } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  FadeIn,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useShallow } from 'zustand/react/shallow';

import {
  adjustCommanderDamageDraft,
  adjustLife,
  adjustToxicDraft,
  closeSeatOptions,
  confirmCommanderDamage,
  confirmPendingDeath,
  confirmToxic,
  needsLifeMark,
  openCommanderDamageMode,
  openCommanderDamageOutMode,
  openSeatOptions,
  openToxicMode,
  resignSeat,
  revive,
  settleTransientModes,
  mergeCommanderDamage,
  splitCommanderDamage,
  type CommanderSlot,
  type HoldRepeatMode,
} from '../../rules';
import { applyGame, rouletteSeatView, useGame, useSettings, useTableUi } from '../../state';
import { Icon } from '../components';
import { damageTick, longPressFeedback, tapFeedback } from '../feedback';
import {
  alpha,
  color,
  motion,
  opacity,
  radius,
  roundedFamily,
  space,
  springs,
  stroke,
  tap,
} from '../theme';
import { quipRevealMs, DeathQuip, QUIP_WORD_GAP } from './DeathQuip';
import { SEAT_TEXT_BASE, seatTextSizes } from './geometry';
import { NumberRow } from './NumberRow';
import { REORDER_HANDLE_TOP, ReorderHandle, reorderHandleBottom } from './ReorderHandle';
import { reorderSource } from './reorder';
import { SeatButton } from './SeatButton';
import { SeatOptionsPanel, type SeatOption } from './SeatOptionsPanel';
import { seatStrokeHex, seatTextHex } from './seatColors';
import { seatView } from './seatView';
import {
  canRevealOptions,
  decideSwipe,
  isVertical,
  revealProgress,
  SWIPE_MIN_DISTANCE,
  toSeatFrame,
  type SeatRoleKind,
  type SwipeAction,
  type SwipeFlags,
} from './swipe';
import { createTapBurst, formatTapBurst, type TapBurstState } from './tapBurst';
import { TapHalf } from './TapHalf';
import { fitFontSize, GLYPH_WIDTH } from './textFit';

/** A knocked-out seat fades to this strength (Swift: eliminatedSeatOpacityTarget). */
export const ELIMINATED_SEAT_OPACITY = 0.25;
/** The full quip stays at full strength this long before the seat fades (Swift: 3 s). */
export const QUIP_HOLD_BEFORE_FADE_MS = 3000;
/** Distraction free has no quip: the seat fades this soon after the knockout. */
const DISTRACTION_FREE_FADE_MS = 120;
/** Swift: death line 30 pt (quip, Did you Die?, mode subtitles). */
const DEATH_LINE = 30;
/** Matches SEAT_TEXT_BASE.padding. */
const SEAT_CONTENT_PAD = 12;

/** Swift: the handle's touch area is 96 wide. */
const HANDLE_HIT_WIDTH = 96;
/** The first-time hint lifts the options grid this far (Swift: half way). */
const HINT_PEEK = 0.5;

/** The + that splits a seat into two commander trackers: visible circle, inside a 44 pt target. */
const SPLIT_CIRCLE = 30;
const SPLIT_ICON = 16;

/** Go-first roulette: a go-last seat's outline and side marks dim to this (Swift). */
const ROULETTE_LOSER_CHROME = 0.25;
/** The roulette highlight darkens the seat by this much (Swift: black at 65%). */
const ROULETTE_PULSE_DIM = 0.65;
/** Go-last quips are a size up from the death quip (Swift: 1.25x). */
const ROULETTE_QUIP_SCALE = 1.25;
/** Winner crown: a little smaller than the life number, pulsing to 1.18x every 0.6 s. */
const ROULETTE_CROWN_SCALE = 0.85;
const ROULETTE_CROWN_PULSE_MS = 600;

type Props = {
  index: number;
  /** Far side of the table: turned 180 degrees so that player reads it. */
  isTopRow: boolean;
  /** Total turn of this seat on screen, in degrees clockwise (table turn plus far side). */
  rotation: number;
  cornerRadius: number;
  /** System text size multiplier (already capped). */
  fontScale: number;
  /** How far the hub button reaches into this seat from its edge toward the table middle (0 if it does not). */
  hubClearance: number;
};

function SeatView({ index, isTopRow, rotation, cornerRadius, fontScale, hubClearance }: Props) {
  const view = useGame(useShallow((g) => seatView(g, index)));
  const roulette = useTableUi(useShallow((ui) => rouletteSeatView(ui.roulette, index)));
  const { player, role } = view;
  const distractionFree = useSettings((s) => s.distractionFree);
  const speedCount = useSettings((s) => s.longPressSpeedCount);
  const step = useSettings((s) => s.longPressStep);
  const reduceMotion = useReducedMotion();
  const handlesHidden = useGame((g) => g?.reorderHandlesHidden ?? true);
  const hintRunning = useTableUi((ui) => ui.hint.running);
  const hintPeek = useTableUi((ui) => ui.hint.peekSeat === index);
  const holdMode: HoldRepeatMode = useMemo(
    () => (speedCount ? { kind: 'speedCount' } : { kind: 'fixedStep', step }),
    [speedCount, step],
  );

  const [size, setSize] = useState({ width: 0, height: 0 });
  const [burst, setBurst] = useState<TapBurstState>({ net: 0, visible: false });
  const burstRef = useRef<ReturnType<typeof createTapBurst> | null>(null);
  if (burstRef.current === null) burstRef.current = createTapBurst(setBurst);
  useEffect(() => () => burstRef.current?.dispose(), []);
  // Direction of the last change, so the new number rolls in from that side. Tagged with the
  // seat's role: the first number of a new mode appears without rolling.
  const [roll, setRoll] = useState<{ dir: 'below' | 'above'; role: SeatRoleKind } | undefined>(
    undefined,
  );
  const rollFrom = roll?.role === role ? roll.dir : undefined;
  const [lastSlot, setLastSlot] = useState<CommanderSlot>(0);

  // ---- Taps: one dispatcher for life, commander drafts and the poison draft ----

  const roleRef = useRef(role);
  useLayoutEffect(() => {
    roleRef.current = role;
  });
  const changeBy = useCallback(
    (delta: number, slot: CommanderSlot) => {
      // Feedback first, then the table (07-hard-parts.md, item 3).
      damageTick();
      setRoll({ dir: delta > 0 ? 'below' : 'above', role: roleRef.current });
      setLastSlot(slot);
      const r = roleRef.current;
      if (r === 'commanderEditor') {
        applyGame((g) => adjustCommanderDamageDraft(g, index, slot, delta));
      } else if (r === 'toxicEditor') {
        applyGame((g) => adjustToxicDraft(g, delta));
      } else if (r === 'normal' || r === 'otherDuringToxic') {
        applyGame((g, env) => adjustLife(g, index, delta, env));
      } else {
        return;
      }
      burstRef.current?.record(delta);
    },
    [index],
  );
  const stepSlot0 = useCallback((d: number) => changeBy(d, 0), [changeBy]);
  const stepSlot1 = useCallback((d: number) => changeBy(d, 1), [changeBy]);
  // The + in the commander damage view: a second commander was cast.
  const sourceIndex = view.sourceIndex;
  const splitCommander = useCallback(() => {
    if (sourceIndex < 0) return;
    tapFeedback();
    applyGame((g) => splitCommanderDamage(g, sourceIndex));
  }, [sourceIndex]);
  // The − undoes a split (a mistaken +): partner damage folds back into the first commander.
  const mergeCommander = useCallback(() => {
    if (sourceIndex < 0) return;
    tapFeedback();
    setLastSlot(0);
    applyGame((g) => mergeCommanderDamage(g, sourceIndex));
  }, [sourceIndex]);

  // A new mode starts a fresh running total.
  useEffect(() => {
    burstRef.current?.cancel();
  }, [role]);

  // ---- Swipes ----

  const runSwipe = useCallback(
    (action: SwipeAction) => {
      switch (action) {
        case 'confirmCommander':
          longPressFeedback();
          applyGame((g, env) => confirmCommanderDamage(g, env));
          return;
        case 'confirmToxic':
          longPressFeedback();
          applyGame((g, env) => confirmToxic(g, env));
          return;
        case 'openIncoming':
          tapFeedback();
          // An open poison edit is applied, not thrown away (02-game-rules.md, Poison).
          applyGame((g, env) => openCommanderDamageMode(confirmToxic(g, env), index));
          return;
        case 'openOutgoing':
          tapFeedback();
          applyGame((g, env) => openCommanderDamageOutMode(confirmToxic(g, env), index));
          return;
        case 'openOptions':
          tapFeedback();
          applyGame((g, env) => openSeatOptions(settleTransientModes(g, env), index));
          return;
        case 'closeOptions':
          tapFeedback();
          applyGame((g) => closeSeatOptions(g));
          return;
        case 'none':
          return;
      }
    },
    [index],
  );

  const flags = useSharedValue<SwipeFlags>({
    role,
    commanderModeOpen: view.commanderModeOpen,
    lostForGood: view.lostForGood,
    optionsOpen: view.optionsOpen,
  });
  useEffect(() => {
    flags.set({
      role,
      commanderModeOpen: view.commanderModeOpen,
      lostForGood: view.lostForGood,
      optionsOpen: view.optionsOpen,
    });
  }, [flags, role, view.commanderModeOpen, view.lostForGood, view.optionsOpen]);

  /** 0 = life showing, 1 = options grid fully up. */
  const reveal = useSharedValue(view.optionsOpen ? 1 : 0);
  const dragging = useSharedValue(false);
  const seatHeight = useSharedValue(0);
  const start = useSharedValue({ x: 0, y: 0 });

  useEffect(() => {
    const target = view.optionsOpen ? 1 : 0;
    reveal.set(reduceMotion ? target : withSpring(target, springs.standard));
  }, [view.optionsOpen, reveal, reduceMotion]);

  // First-time hint: the options grid peeks half way, then drops back.
  const [peekShown, setPeekShown] = useState(false);
  if (peekShown !== hintPeek) setPeekShown(hintPeek);
  useEffect(() => {
    if (!peekShown && reveal.get() === 0) return;
    if (view.optionsOpen) return;
    reveal.set(withSpring(peekShown ? HINT_PEEK : 0, springs.standard));
    // Only a change of peek moves the grid; opening options has its own spring above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [peekShown]);

  const pan = usePanGesture({
    minDistance: SWIPE_MIN_DISTANCE,
    // No swipes while the first-time hint shows them off.
    enabled: !!player && !hintRunning,
    onBegin: (e) => {
      'worklet';
      start.set({ x: e.absoluteX, y: e.absoluteY });
    },
    onUpdate: (e) => {
      'worklet';
      const s = start.get();
      const local = toSeatFrame(e.absoluteX - s.x, e.absoluteY - s.y, rotation);
      const f = flags.get();
      // A seat is being reordered somewhere on the table.
      if (reorderSource.get() >= 0) return;
      if (!canRevealOptions(f)) return;
      if (!dragging.get() && !isVertical(local.x, local.y)) return;
      dragging.set(true);
      reveal.set(revealProgress(local.y, f.optionsOpen, seatHeight.get()));
    },
    onDeactivate: (e) => {
      'worklet';
      const s = start.get();
      const local = toSeatFrame(e.absoluteX - s.x, e.absoluteY - s.y, rotation);
      const f = flags.get();
      const reordering = reorderSource.get() >= 0;
      const action = reordering ? 'none' : decideSwipe(local.x, local.y, f, seatHeight.get());
      const wasDragging = dragging.get();
      dragging.set(false);
      // The grid springs to where it ends up right away, before JavaScript hears about it.
      let target = f.optionsOpen ? 1 : 0;
      if (action === 'openOptions') target = 1;
      else if (action === 'closeOptions' || action === 'openOutgoing') target = 0;
      if (wasDragging || action === 'openOptions' || action === 'closeOptions') {
        reveal.set(
          withSpring(target, {
            ...springs.standard,
            velocity: 0,
            reduceMotion: ReduceMotion.System,
          }),
        );
      }
      if (action !== 'none') scheduleOnRN(runSwipe, action);
    },
  });

  const contentSlide = useAnimatedStyle(() => ({
    transform: [{ translateY: -reveal.get() * seatHeight.get() }],
  }));
  const panelSlide = useAnimatedStyle(() => ({
    opacity: reveal.get(),
    transform: [{ translateY: (1 - reveal.get()) * seatHeight.get() }],
  }));

  // ---- Knockout: quip, Revive, fade ----

  const knockedOut = view.knockedOut;
  // Revive shows after the last word, the seat fades 3 s later (distraction free: Revive at
  // once, fade after 120 ms). Timers are tied to this knockout so a revive resets them.
  const knockoutKey = knockedOut ? `${player?.id}|${view.quip}|${distractionFree}` : undefined;
  const [phase, setPhase] = useState<{ key: string; reviveReady: boolean; faded: boolean }>();
  const current = phase && phase.key === knockoutKey ? phase : undefined;
  const reviveReady = distractionFree || (current?.reviveReady ?? false);
  const faded = current?.faded ?? false;
  useEffect(() => {
    if (!knockoutKey) return;
    const revealMs = distractionFree ? 0 : quipRevealMs(view.quip);
    const fadeMs = distractionFree ? DISTRACTION_FREE_FADE_MS : revealMs + QUIP_HOLD_BEFORE_FADE_MS;
    const t1 = setTimeout(
      () => setPhase({ key: knockoutKey, reviveReady: true, faded: false }),
      revealMs,
    );
    const t2 = setTimeout(
      () => setPhase({ key: knockoutKey, reviveReady: true, faded: true }),
      fadeMs,
    );
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [knockoutKey, distractionFree, view.quip]);

  const onOption = useCallback(
    (option: SeatOption) => {
      tapFeedback();
      switch (option) {
        case 'toxic':
          applyGame((g, env) => openToxicMode(settleTransientModes(g, env), index));
          return;
        case 'resign':
          longPressFeedback();
          applyGame((g, env) => closeSeatOptions(resignSeat(g, index, env)));
          return;
        case 'profile':
        case 'color':
          router.push({ pathname: `/seat-${option}`, params: { seat: String(index) } });
      }
    },
    [index],
  );

  const playerId = player?.id;
  const onConfirmDeath = useCallback(() => {
    if (!playerId) return;
    longPressFeedback();
    applyGame((g, env) => confirmPendingDeath(g, playerId, env));
  }, [playerId]);
  const onRevive = useCallback(() => {
    if (!playerId) return;
    tapFeedback();
    applyGame((g, env) => revive(g, playerId, env));
  }, [playerId]);

  if (!player) return <View style={[styles.fill, { borderRadius: cornerRadius }, styles.empty]} />;

  // ---- What shows ----

  const strokeColor = seatStrokeHex(player);
  const textColor = seatTextHex(player);
  const isEditor = role === 'commanderEditor';
  const isToxic = role === 'toxicEditor';
  const isFocus = role === 'incomingFocus' || role === 'outgoingFocus';
  const lifeHalves = !isFocus && !isEditor && !isToxic && !view.lostForGood;
  const halvesEnabled = !view.optionsOpen && (isEditor || isToxic || lifeHalves);
  const showGlyphs = halvesEnabled && (isEditor || isToxic || !distractionFree);
  const showName = !distractionFree;
  const showHandle =
    view.playerCount >= 2 &&
    !view.commanderModeOpen &&
    !view.toxicModeOpen &&
    !view.optionsOpen &&
    !peekShown &&
    !handlesHidden;

  const width = size.width;
  // Seats next to the hub button keep their content clear of it: the hub sits on the seat's
  // top edge (the edge toward the table middle), so the content area starts below it.
  const hubInset = Math.max(0, hubClearance + space.xs - SEAT_CONTENT_PAD * fontScale);
  // The reorder handle sits at the top center of the seat, and the content moves down below it
  // while it shows (handles go away after the first damage). On a seat whose top center is
  // taken by the hub button, it sits right beside the hub instead.
  const handleBesideHub = hubClearance > 0;
  const handleShift = handleBesideHub ? -(hubClearance + space.xs + HANDLE_HIT_WIDTH / 2) : 0;
  const handleInset =
    showHandle && !handleBesideHub
      ? Math.max(0, reorderHandleBottom(fontScale) + space.xs - SEAT_CONTENT_PAD * fontScale)
      : 0;
  const topInset = Math.max(hubInset, handleInset);
  const contentH = Math.max(0, size.height - topInset);
  const sizes = seatTextSizes(contentH, fontScale, showName);
  const pad = sizes.padding;
  // Wrapped text keeps clear of the seat's big rounded corners.
  const innerW = Math.max(0, width - 2 * Math.max(pad, cornerRadius * 0.45));
  const innerH = Math.max(0, contentH - pad * 2);
  const deathLine = DEATH_LINE * fontScale;
  const nameBase = sizes.name;
  const chipLabel = formatTapBurst(burst.net);
  const chipShown = burst.visible && burst.net !== 0;

  const number = (
    value: number,
    base: number,
    opts: { underline?: boolean; chip?: boolean; seatWidth?: number } = {},
  ) => (
    <NumberRow
      value={value}
      size={base}
      seatWidth={opts.seatWidth ?? width}
      padding={pad}
      textColor={textColor}
      withChip={showGlyphs}
      chipBase={sizes.chip}
      chipLabel={chipLabel}
      chipShown={chipShown && (opts.chip ?? true)}
      rollFrom={rollFrom}
      underline={opts.underline}
    />
  );

  const wrapped = (
    text: string,
    base: number,
    room: number,
    weight: 'medium' | 'semibold' | 'heavy',
    tint: string,
    maxLines?: number,
  ) => {
    const fontSize = fitFontSize(text, {
      base,
      min: 8,
      width: innerW,
      height: room,
      glyph: GLYPH_WIDTH[weight],
      maxLines,
    });
    return (
      <Text
        allowFontScaling={false}
        style={[
          styles.wrapped,
          {
            color: tint,
            fontSize,
            lineHeight: fontSize * 1.2,
            fontWeight: weight === 'heavy' ? '800' : weight === 'semibold' ? '600' : '500',
          },
        ]}
      >
        {text}
      </Text>
    );
  };
  const secondary = alpha(textColor, opacity.secondary);

  const banner = (title: string, subtitle: string, dfTitle: string) =>
    distractionFree ? (
      <View style={[styles.center, { padding: pad }]}>
        {wrapped(dfTitle, nameBase, innerH, 'semibold', textColor)}
      </View>
    ) : (
      <View style={[styles.center, { padding: pad, gap: space.m }]}>
        {wrapped(title, nameBase, innerH * 0.55 - space.m, 'semibold', textColor)}
        {wrapped(subtitle, deathLine * 0.72, innerH * 0.45, 'medium', secondary)}
      </View>
    );

  /** Height the "Poison N" line takes, so the life stack does not grow toward the hub. */
  function poisonRoom(nameSize: number): number {
    return player!.toxicPoison > 0 && showName ? nameSize * 0.5 * 1.3 + sizes.spacing : 0;
  }

  const lifeView = () => {
    if (player.deathConfirmationPending) {
      // Most seats put the button beside the life (two lines, "Did you / Die?"), so the number
      // keeps its full size and stays clear of the hub button. Narrow seats stack it underneath.
      const sideFont = Math.min(deathLine * 0.8, Math.max(12, innerH * 0.2));
      const sideBtnW = 'Did you'.length * GLYPH_WIDTH.semibold * sideFont + space.l * 2;
      const contentW = width - pad * 2;
      const sideBySide = contentW - sideBtnW - space.l >= contentW * 0.45;
      const btnFont = sideBySide
        ? sideFont
        : Math.max(
            10,
            Math.min(
              deathLine * 0.85,
              Math.max(12, innerH * 0.16),
              (innerW - space.l * 2) / ('Did you Die?'.length * GLYPH_WIDTH.semibold),
            ),
          );
      const btnH = btnFont * 1.2 + space.m * 2;
      const rest = sideBySide
        ? seatTextSizes(contentH - poisonRoom(sizes.name), fontScale, showName)
        : seatTextSizes(
            Math.max(0, contentH - btnH - space.l - poisonRoom(sizes.name)),
            fontScale,
            showName,
          );
      const lifeWidth = sideBySide ? width - sideBtnW - space.l : width;
      return (
        <View
          style={[styles.center, sideBySide && styles.row, { padding: pad, gap: space.l }]}
          pointerEvents="box-none"
        >
          {wideBeside ? (
            <View style={[styles.row, { gap: space.l, alignItems: 'center' }]} pointerEvents="none">
              {wideLifeBlock(lifeWidth)}
            </View>
          ) : null}
          <View
            style={[styles.stack, { gap: rest.spacing }, wideBeside && styles.hidden]}
            pointerEvents="none"
          >
            {number(player.currentLife, rest.life, {
              underline: needsLifeMark(player.currentLife),
              seatWidth: lifeWidth,
            })}
            {player.toxicPoison > 0 ? poisonLine(rest.name) : null}
            {showName ? nameLine(rest.name) : null}
          </View>
          <SeatButton
            style={[styles.outlineButton, { paddingHorizontal: space.l }]}
            onPress={onConfirmDeath}
            accessibilityLabel="Did you Die?"
            accessibilityHint="Confirms you were eliminated and shows the defeat quip. Increase life or reduce poison if you are still in the game."
          >
            <Text
              allowFontScaling={false}
              numberOfLines={sideBySide ? 2 : 1}
              style={[
                styles.buttonText,
                { color: textColor, fontSize: btnFont, lineHeight: btnFont * 1.2 },
              ]}
            >
              {sideBySide ? 'Did you\nDie?' : 'Did you Die?'}
            </Text>
          </SeatButton>
        </View>
      );
    }
    if (knockedOut) {
      const reviveFont = Math.max(11, nameBase * 0.55);
      const reviveH = view.canRevive ? reviveFont * 1.2 + space.m * 2 + space.s : 0;
      const quipFont = fitFontSize(view.quip, {
        base: deathLine,
        min: 8,
        width: innerW,
        height: Math.max(0, innerH - reviveH),
        glyph: GLYPH_WIDTH.heavy,
        wordGap: QUIP_WORD_GAP,
      });
      return (
        <View style={[styles.fillAbs, { padding: pad }]} pointerEvents="box-none">
          <View style={styles.center} pointerEvents="none">
            {distractionFree ? (
              number(player.currentLife, sizes.life)
            ) : (
              <DeathQuip
                key={view.quip}
                quip={view.quip}
                fontSize={quipFont}
                color={textColor}
                animate
              />
            )}
          </View>
          {view.canRevive && reviveReady ? (
            <Animated.View
              entering={FadeIn.duration(motion.fade.duration)}
              style={styles.reviveRow}
              pointerEvents="box-none"
            >
              <SeatButton
                style={[styles.outlineButton, { paddingHorizontal: space.page }]}
                onPress={onRevive}
                accessibilityLabel="Revive"
                accessibilityHint="Restores this seat to just before you were eliminated."
              >
                <Text
                  allowFontScaling={false}
                  numberOfLines={1}
                  style={[styles.buttonText, { color: textColor, fontSize: reviveFont }]}
                >
                  Revive
                </Text>
              </SeatButton>
            </Animated.View>
          ) : null}
        </View>
      );
    }
    if (wideBeside) {
      return (
        <View
          style={[styles.center, styles.row, { padding: pad, gap: space.l }]}
          pointerEvents="none"
        >
          {wideLifeBlock(width)}
        </View>
      );
    }
    const normal =
      poisonRoom(sizes.name) > 0
        ? seatTextSizes(contentH - poisonRoom(sizes.name), fontScale, showName)
        : sizes;
    return (
      <View style={[styles.center, { padding: pad, gap: normal.spacing }]} pointerEvents="none">
        {number(player.currentLife, normal.life, { underline: needsLifeMark(player.currentLife) })}
        {showName && player.toxicPoison > 0 ? poisonLine(normal.name) : null}
        {showName ? nameLine(normal.name) : null}
      </View>
    );
  };

  /**
   * Long, low seats next to the hub (Focus Center, One + Many) put the name beside the number
   * instead of under it, so the number keeps a readable size below the hub.
   */
  const wideBeside = showName && hubInset > 0 && width >= size.height * 2.4;
  function wideLifeBlock(seatWidth: number) {
    const lifeSize = seatTextSizes(contentH, fontScale, false).life;
    const nameSize = Math.min(SEAT_TEXT_BASE.name * fontScale, (innerH - space.xs) / 1.25 / 1.5);
    return (
      <>
        {number(player!.currentLife, lifeSize, {
          underline: needsLifeMark(player!.currentLife),
          seatWidth: seatWidth / 2,
        })}
        <View style={[styles.stack, { gap: space.xs, maxWidth: seatWidth * 0.35 }]}>
          {player!.toxicPoison > 0 ? poisonLine(nameSize) : null}
          {nameLine(nameSize)}
        </View>
      </>
    );
  }

  function poisonLine(nameSize: number) {
    return (
      <Text
        allowFontScaling={false}
        numberOfLines={1}
        style={[styles.poison, { color: secondary, fontSize: nameSize * 0.5 }]}
      >
        Poison {player!.toxicPoison}
      </Text>
    );
  }
  function nameLine(nameSize: number) {
    return (
      <Text
        allowFontScaling={false}
        numberOfLines={2}
        adjustsFontSizeToFit
        minimumFontScale={0.55}
        style={[styles.name, { color: textColor, fontSize: nameSize }]}
      >
        {player!.name}
      </Text>
    );
  }

  const editorView = () => {
    const captionRoom = distractionFree ? 0 : innerH * 0.3;
    const caption = distractionFree
      ? null
      : wrapped(view.caption, nameBase * 0.72, captionRoom, 'medium', textColor, 2);
    if (!view.partner) {
      const numRoom = innerH - captionRoom - tap.minimum - sizes.spacing * 2;
      return (
        <View
          style={[styles.center, { padding: pad, gap: sizes.spacing }]}
          pointerEvents="box-none"
        >
          <View style={styles.stack} pointerEvents="none">
            {number(view.slot0, Math.max(12, Math.min(70 * fontScale, numRoom / 1.2)))}
          </View>
          {caption ? (
            <View style={styles.stack} pointerEvents="none">
              {caption}
            </View>
          ) : null}
          <SeatButton
            onPress={splitCommander}
            enabled={halvesEnabled}
            style={styles.splitHit}
            accessibilityLabel="Add partner commander"
            accessibilityHint="Tracks this seat's commander damage per commander. Damage so far stays on the first."
          >
            <View style={[styles.splitCircle, { borderColor: textColor }]}>
              <Icon name="plus" size={SPLIT_ICON} color={textColor} />
            </View>
          </SeatButton>
        </View>
      );
    }
    const labelSize = Math.max(9, nameBase * 0.42);
    const mergeRoom = view.canMerge ? tap.minimum + sizes.spacing : 0;
    const rowRoom = (innerH - captionRoom - mergeRoom - sizes.spacing * 2) / 2;
    const num = Math.max(12, Math.min(70 * fontScale * 0.82, (rowRoom - labelSize * 1.25) / 1.2));
    const row = (slot: CommanderSlot, label: string, value: number) => (
      <View style={styles.stack}>
        <Text
          allowFontScaling={false}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.5}
          style={[styles.slotLabel, { color: secondary, fontSize: labelSize }]}
        >
          {label}
        </Text>
        {number(value, num, { chip: lastSlot === slot })}
      </View>
    );
    return (
      <View style={[styles.center, { padding: pad, gap: sizes.spacing }]} pointerEvents="box-none">
        <View style={[styles.stack, { gap: sizes.spacing }]} pointerEvents="none">
          {row(0, view.slot0Label, view.slot0)}
          {row(1, view.slot1Label, view.slot1)}
          {caption}
        </View>
        {view.canMerge ? (
          <SeatButton
            onPress={mergeCommander}
            enabled={halvesEnabled}
            style={styles.splitHit}
            accessibilityLabel="Remove partner commander"
            accessibilityHint="Goes back to one commander. Partner damage is added to the first."
          >
            <View style={[styles.splitCircle, { borderColor: textColor }]}>
              <Icon name="minus" size={SPLIT_ICON} color={textColor} />
            </View>
          </SeatButton>
        ) : null}
      </View>
    );
  };

  const toxicView = () => {
    const titleRoom = distractionFree ? 0 : innerH * 0.22;
    const subRoom = distractionFree ? 0 : innerH * 0.26;
    const numRoom = innerH - titleRoom - subRoom - sizes.spacing * 2;
    return (
      <View style={[styles.center, { padding: pad, gap: sizes.spacing }]} pointerEvents="none">
        {distractionFree
          ? null
          : wrapped('Toxic', nameBase * 0.85, titleRoom, 'semibold', textColor, 1)}
        {number(view.slot0, Math.min(70 * fontScale, numRoom / 1.2))}
        {distractionFree
          ? null
          : wrapped(
              'If this reaches 10+, you die!',
              deathLine * 0.72,
              subRoom,
              'medium',
              secondary,
            )}
      </View>
    );
  };

  const rouletteLoser = roulette.quip !== undefined;
  const rouletteQuipView = (quip: string) => {
    const quipFont = fitFontSize(quip, {
      base: deathLine * ROULETTE_QUIP_SCALE,
      min: 8,
      width: innerW,
      height: innerH,
      glyph: GLYPH_WIDTH.heavy,
      wordGap: QUIP_WORD_GAP,
    });
    return (
      <View style={[styles.center, { padding: pad }]} pointerEvents="none">
        <DeathQuip
          key={`${quip}|${roulette.quipShownAtOnce}`}
          quip={quip}
          fontSize={quipFont}
          color={textColor}
          animate={!roulette.quipShownAtOnce && !reduceMotion}
        />
      </View>
    );
  };
  const rouletteWinnerView = () => {
    const crown = sizes.life * ROULETTE_CROWN_SCALE;
    return (
      <View style={[styles.center, { padding: pad, gap: sizes.spacing }]} pointerEvents="none">
        <Animated.View
          style={
            reduceMotion
              ? undefined
              : {
                  animationName: {
                    from: { transform: [{ scale: 1 }] },
                    to: { transform: [{ scale: 1.18 }] },
                  },
                  animationDuration: `${ROULETTE_CROWN_PULSE_MS}ms`,
                  animationIterationCount: 'infinite',
                  animationDirection: 'alternate',
                  animationTimingFunction: 'ease-in-out',
                }
          }
        >
          <Icon name="crown" size={crown} color={textColor} />
        </Animated.View>
        {nameLine(sizes.name)}
      </View>
    );
  };

  let content: ReactNode;
  switch (role) {
    case 'incomingFocus':
      content = banner(
        'Commander damage received',
        'If any of these reach 21+, you die!',
        'Received',
      );
      break;
    case 'outgoingFocus':
      content = banner('Commander damage dealt', 'What you’ve dealt to each opponent.', 'Dealt');
      break;
    case 'commanderEditor':
      content = editorView();
      break;
    case 'toxicEditor':
      content = toxicView();
      break;
    case 'otherDuringToxic':
      content = distractionFree ? (
        <View style={[styles.center, { padding: pad }]} pointerEvents="none">
          {wrapped('Toxic', nameBase, innerH, 'semibold', textColor, 1)}
        </View>
      ) : (
        lifeView()
      );
      break;
    default:
      content = lifeView();
  }
  if (roulette.quip !== undefined) content = rouletteQuipView(roulette.quip);
  else if (roulette.winner) content = rouletteWinnerView();

  // ---- Screen reader ----

  const label = knockedOut
    ? player.lostToToxicPoison
      ? `${player.name}, lost to toxic poison`
      : player.lostToCommanderDamage
        ? `${player.name}, lost to commander damage`
        : `${player.name}, eliminated`
    : player.deathConfirmationPending
      ? `${player.name}, confirm elimination`
      : player.name;
  const value = (() => {
    switch (role) {
      case 'incomingFocus':
        return 'Editing commander damage taken. Use the center return button, or swipe left or right on this seat to apply.';
      case 'outgoingFocus':
        return 'Editing commander damage dealt. Use the center return button, or swipe up, left or right on this seat to apply.';
      case 'commanderEditor':
        return view.partner
          ? `Commander damage ${view.caption}: ${view.slot0} from commander, ${view.slot1} from partner`
          : `Commander damage ${view.caption}: ${view.slot0}`;
      case 'toxicEditor':
        return `Editing toxic poison. Draft ${view.slot0}. Use the center return button, or swipe left or right on this seat to apply.`;
    }
    if (player.deathConfirmationPending)
      return 'You may have been eliminated. Tap Did you Die? on this seat to confirm, or adjust life or poison if not.';
    if (knockedOut) return `${view.quip}. Current life ${player.currentLife}`;
    return (
      `${player.currentLife} life, starting total ${player.startingLife}` +
      (player.toxicPoison > 0 ? `. Poison ${player.toxicPoison}` : '')
    );
  })();
  const holdPhrase = speedCount
    ? 'touch and hold a half to keep counting, faster the longer you hold'
    : `touch and hold a half to change by ${step} every half second`;
  const onAccessibilityAction = (e: AccessibilityActionEvent) => {
    switch (e.nativeEvent.actionName) {
      case 'increment':
        return halvesEnabled ? changeBy(1, 0) : undefined;
      case 'decrement':
        return halvesEnabled ? changeBy(-1, 0) : undefined;
      case 'increaseByStep':
        return halvesEnabled ? changeBy(step, 0) : undefined;
      case 'decreaseByStep':
        return halvesEnabled ? changeBy(-step, 0) : undefined;
      case 'partnerUp':
        return view.partner ? changeBy(step, 1) : undefined;
      case 'partnerDown':
        return view.partner ? changeBy(-step, 1) : undefined;
      case 'splitCommander':
        return isEditor && !view.partner ? splitCommander() : undefined;
      case 'mergeCommander':
        return isEditor && view.canMerge ? mergeCommander() : undefined;
      case 'options':
        return runSwipe(view.optionsOpen ? 'closeOptions' : 'openOptions');
    }
  };
  const stepNoun = isEditor ? 'commander damage' : isToxic ? 'toxic poison' : 'life';

  const halves = (onStep: (d: number) => void, key: string) => (
    <View key={key} style={styles.halfRow}>
      <TapHalf
        direction={-1}
        holdMode={holdMode}
        enabled={halvesEnabled}
        onStep={onStep}
        pressColor={alpha(textColor, opacity.fillFaint)}
      />
      <TapHalf
        direction={1}
        holdMode={holdMode}
        enabled={halvesEnabled}
        onStep={onStep}
        pressColor={alpha(textColor, opacity.fillFaint)}
      />
    </View>
  );
  const glyphRow = (key: string) => (
    <View key={key} style={styles.glyphs} pointerEvents="none">
      {['-', '+'].map((g) => (
        <Text
          key={g}
          allowFontScaling={false}
          style={[
            styles.glyph,
            { color: alpha(textColor, opacity.disabled), fontSize: sizes.glyph },
          ]}
        >
          {g}
        </Text>
      ))}
    </View>
  );
  const bands = isEditor && view.partner;

  return (
    <View
      style={[styles.fill, isTopRow && styles.flipped]}
      onLayout={(e) => {
        const { width: w, height: h } = e.nativeEvent.layout;
        setSize({ width: w, height: h });
        seatHeight.set(h);
      }}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text: value }}
      accessibilityHint={`Use the left or right half of this tile to subtract or add one, or ${holdPhrase}. Swipe up on the seat for seat options. Swipe left or right to log commander damage taken by this player. Swipe down to see and edit commander damage this player has dealt, then swipe up to return.`}
      accessibilityActions={[
        { name: 'increment' },
        { name: 'decrement' },
        { name: 'increaseByStep', label: `Increase ${stepNoun} by ${step}` },
        { name: 'decreaseByStep', label: `Decrease ${stepNoun} by ${step}` },
        ...(view.partner
          ? [
              { name: 'partnerUp', label: `Partner commander damage by ${step}` },
              { name: 'partnerDown', label: `Partner commander damage by minus ${step}` },
              ...(isEditor && view.canMerge
                ? [{ name: 'mergeCommander', label: 'Remove partner commander' }]
                : []),
            ]
          : isEditor
            ? [{ name: 'splitCommander', label: 'Add partner commander' }]
            : []),
        { name: 'options', label: 'Seat options' },
      ]}
      onAccessibilityAction={onAccessibilityAction}
    >
      <GestureDetector gesture={pan}>
        <Animated.View
          style={[
            styles.fill,
            styles.chrome,
            {
              borderRadius: cornerRadius,
              borderColor: rouletteLoser ? alpha(strokeColor, ROULETTE_LOSER_CHROME) : strokeColor,
              opacity: knockedOut && faded ? ELIMINATED_SEAT_OPACITY : 1,
              transitionProperty: 'opacity',
              transitionDuration: motion.fadeSlow.duration,
              transitionTimingFunction: 'ease-in-out',
            },
          ]}
        >
          {/* Tap halves first, so touches reach them through the number and name. */}
          <View style={styles.halves}>
            {bands
              ? [halves(stepSlot0, 'a'), halves(stepSlot1, 'b')]
              : isEditor || isToxic || lifeHalves
                ? halves(stepSlot0, 'a')
                : null}
          </View>
          {showGlyphs ? (
            <View
              style={[styles.halves, rouletteLoser && { opacity: ROULETTE_LOSER_CHROME }]}
              pointerEvents="none"
            >
              {bands ? [glyphRow('a'), glyphRow('b')] : glyphRow('a')}
            </View>
          ) : null}

          <Animated.View style={[styles.fillAbs, contentSlide]} pointerEvents="box-none">
            <View style={[styles.fillAbs, { top: topInset }]} pointerEvents="box-none">
              {content}
            </View>
          </Animated.View>
          {showHandle ? (
            <View
              style={[
                styles.handle,
                {
                  top: REORDER_HANDLE_TOP,
                  transform: [{ translateX: handleShift }],
                },
              ]}
              pointerEvents="box-none"
            >
              <ReorderHandle
                index={index}
                textColor={textColor}
                enabled={!hintRunning}
                fontScale={fontScale}
                seatSwipe={pan}
              />
            </View>
          ) : null}
          <Animated.View
            style={[styles.fillAbs, panelSlide]}
            pointerEvents={view.optionsOpen ? 'box-none' : 'none'}
          >
            <SeatOptionsPanel
              textColor={textColor}
              strokeColor={strokeColor}
              iconOnly={distractionFree}
              linkedProfile={player.linkedProfileId !== undefined}
              enabled={view.optionsOpen}
              toxicDisabled={view.lostForGood}
              fontScale={fontScale}
              onSelect={onOption}
            />
          </Animated.View>
          {/* Go-first roulette highlight: fades in and out as it runs around the table. */}
          <Animated.View
            pointerEvents="none"
            style={[
              styles.fillAbs,
              styles.roulettePulse,
              {
                borderRadius: cornerRadius,
                opacity: roulette.pulsing ? 1 : 0,
                transitionProperty: 'opacity',
                transitionDuration: motion.fade.duration,
                transitionTimingFunction: 'ease-in-out',
              },
            ]}
          />
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

export const Seat = memo(SeatView);

const styles = StyleSheet.create({
  fill: { flex: 1 },
  fillAbs: { ...StyleSheet.absoluteFill },
  flipped: { transform: [{ rotate: '180deg' }] },
  empty: { borderWidth: stroke.standard, borderColor: color.line.subtle },
  chrome: {
    backgroundColor: color.field,
    borderWidth: stroke.standard,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  center: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stack: { alignItems: 'center' },
  row: { flexDirection: 'row', alignItems: 'center' },
  hidden: { display: 'none' },
  wrapped: { fontFamily: roundedFamily, textAlign: 'center' },
  poison: { fontFamily: roundedFamily, fontWeight: '600', textAlign: 'center' },
  name: { fontFamily: roundedFamily, fontWeight: '500', textAlign: 'center' },
  slotLabel: { fontFamily: roundedFamily, fontWeight: '600', textAlign: 'center' },
  outlineButton: {
    paddingVertical: space.m,
    borderRadius: radius.medium,
    borderCurve: 'continuous',
    borderWidth: stroke.standard,
    borderColor: color.accent,
    backgroundColor: color.field,
  },
  splitHit: {
    minWidth: tap.minimum,
    minHeight: tap.minimum,
    alignItems: 'center',
    justifyContent: 'center',
  },
  splitCircle: {
    width: SPLIT_CIRCLE,
    height: SPLIT_CIRCLE,
    borderRadius: SPLIT_CIRCLE / 2,
    borderWidth: stroke.standard,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: { fontFamily: roundedFamily, fontWeight: '600', textAlign: 'center' },
  reviveRow: { position: 'absolute', left: 0, right: 0, bottom: space.l, alignItems: 'center' },
  glyphs: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.m,
  },
  glyph: { fontFamily: roundedFamily, fontWeight: '800' },
  halves: { ...StyleSheet.absoluteFill },
  handle: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  halfRow: { flex: 1, flexDirection: 'row' },
  roulettePulse: {
    backgroundColor: alpha(color.field, ROULETTE_PULSE_DIM),
    borderWidth: stroke.highlight,
    borderColor: color.line.strong,
    borderCurve: 'continuous',
  },
});
