/**
 * One player's seat: outline, life and name, tap halves with hold repeat, the tap burst chip,
 * the 6/9 underline and distraction free. Port of the normal state of `PlayerSeat.swift`.
 *
 * Modes (commander damage, toxic), swipes, seat options, the death quip and Revive are
 * added in the next step; here a knocked-out seat simply fades to 25%.
 *
 * Each seat reads only its own player from the store, so a tap on one seat does not
 * redraw the others.
 */
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View, type AccessibilityActionEvent } from 'react-native';
import Animated, { FadeInDown, FadeInUp, ReduceMotion } from 'react-native-reanimated';

import { adjustLife, isEliminated, needsLifeMark, type HoldRepeatMode } from '../../rules';
import { applyGame, useGame, useSettings } from '../../state';
import { damageTick } from '../feedback';
import {
  alpha,
  color,
  motion,
  numbers,
  opacity,
  radius,
  roundedFamily,
  space,
  stroke,
} from '../theme';
import { chipSlotSize, lifeFontToFit, lifeTextWidth, seatTextSizes } from './geometry';
import { seatStrokeHex, seatTextHex } from './seatColors';
import { createTapBurst, formatTapBurst, type TapBurstState } from './tapBurst';
import { TapHalf } from './TapHalf';

/** A knocked-out seat fades to this strength (Swift: eliminatedSeatOpacityTarget). */
export const ELIMINATED_SEAT_OPACITY = 0.25;
/** How long a new life number takes to roll in. */
const NUMBER_ROLL_MS = 140;
/** Space the chip takes around its text: gap to the number, side padding, outline. */
const CHIP_CHROME = space.xs + space.xs * 2 + stroke.hairline * 2;
/** The chip's black fill lets a little of the seat show through. */
const CHIP_FILL_OPACITY = 0.94;

type Props = {
  index: number;
  /** Far side of the table: turned 180 degrees so that player reads it. */
  isTopRow: boolean;
  cornerRadius: number;
  /** System text size multiplier (already capped). */
  fontScale: number;
};

function SeatView({ index, isTopRow, cornerRadius, fontScale }: Props) {
  const player = useGame((g) => g?.players[index]);
  const distractionFree = useSettings((s) => s.distractionFree);
  const speedCount = useSettings((s) => s.longPressSpeedCount);
  const step = useSettings((s) => s.longPressStep);
  const holdMode: HoldRepeatMode = useMemo(
    () => (speedCount ? { kind: 'speedCount' } : { kind: 'fixedStep', step }),
    [speedCount, step],
  );

  const [size, setSize] = useState({ width: 0, height: 0 });
  const [burst, setBurst] = useState<TapBurstState>({ net: 0, visible: false });
  const burstRef = useRef<ReturnType<typeof createTapBurst> | null>(null);
  if (burstRef.current === null) burstRef.current = createTapBurst(setBurst);
  useEffect(() => () => burstRef.current?.dispose(), []);

  // Direction of the last change, so the new number rolls in from that side (Swift: numericText).
  const [rollFrom, setRollFrom] = useState<'below' | 'above' | undefined>(undefined);

  const changeLife = useCallback(
    (delta: number) => {
      // Feedback first, then the table (07-hard-parts.md, item 3).
      damageTick();
      setRollFrom(delta > 0 ? 'below' : 'above');
      applyGame((g, env) => adjustLife(g, index, delta, env));
      burstRef.current?.record(delta);
    },
    [index],
  );

  const lostForGood = !!player && (player.lostToCommanderDamage || player.lostToToxicPoison);
  const canTap = !!player && !lostForGood;
  const showSideGlyphs = canTap && !distractionFree;

  // A seat that can no longer be tapped drops its running total.
  useEffect(() => {
    if (!showSideGlyphs) burstRef.current?.cancel();
  }, [showSideGlyphs]);

  if (!player) return <View style={[styles.fill, { borderRadius: cornerRadius }, styles.empty]} />;

  const strokeColor = seatStrokeHex(player);
  const textColor = seatTextHex(player);
  const knockedOut = isEliminated(player) && !player.deathConfirmationPending;
  const sizes = seatTextSizes(size.height, fontScale, !distractionFree);
  // Room each side of the number for the tap total chip ("-100" fits).
  // The life number is sized first; the chip slots use only the space left beside it,
  // so the chip never shrinks or moves the number.
  const lifeChars = String(player.currentLife).length;
  const lifeSize = lifeFontToFit(sizes.life, lifeChars, size.width, sizes.padding);
  const chipLabel = formatTapBurst(burst.net);
  const freeSide =
    size.width > 0
      ? (size.width - sizes.padding * 2 - lifeTextWidth(lifeSize, lifeChars)) / 2
      : sizes.chip * 4;
  const chip = chipSlotSize(sizes.chip, chipLabel.length, freeSide, CHIP_CHROME);
  const chipSlot = chip.slotWidth;
  const chipShown = burst.visible && burst.net !== 0;
  const underline = needsLifeMark(player.currentLife);

  const label = knockedOut
    ? player.lostToToxicPoison
      ? `${player.name}, lost to toxic poison`
      : player.lostToCommanderDamage
        ? `${player.name}, lost to commander damage`
        : `${player.name}, eliminated`
    : player.deathConfirmationPending
      ? `${player.name}, confirm elimination`
      : player.name;
  const value =
    `${player.currentLife} life, starting total ${player.startingLife}` +
    (player.toxicPoison > 0 ? `. Poison ${player.toxicPoison}` : '');
  const holdPhrase = speedCount
    ? 'touch and hold a half to keep counting, faster the longer you hold'
    : `touch and hold a half to change by ${step} every half second`;

  const onAccessibilityAction = (e: AccessibilityActionEvent) => {
    if (!canTap) return;
    switch (e.nativeEvent.actionName) {
      case 'increment':
        return changeLife(1);
      case 'decrement':
        return changeLife(-1);
      case 'increaseByStep':
        return changeLife(step);
      case 'decreaseByStep':
        return changeLife(-step);
    }
  };

  return (
    <View
      style={[styles.fill, isTopRow && styles.flipped]}
      onLayout={(e) =>
        setSize({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })
      }
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text: value }}
      accessibilityHint={`Use the left or right half of this tile to subtract or add one life, or ${holdPhrase}. Or swipe up or down to change by one when this element is selected.`}
      accessibilityActions={[
        { name: 'increment' },
        { name: 'decrement' },
        { name: 'increaseByStep', label: `Increase life by ${step}` },
        { name: 'decreaseByStep', label: `Decrease life by ${step}` },
      ]}
      onAccessibilityAction={onAccessibilityAction}
    >
      <Animated.View
        style={[
          styles.fill,
          styles.chrome,
          {
            borderRadius: cornerRadius,
            borderColor: strokeColor,
            opacity: knockedOut ? ELIMINATED_SEAT_OPACITY : 1,
            transitionProperty: 'opacity',
            transitionDuration: motion.fadeSlow.duration,
            transitionTimingFunction: 'ease-in-out',
          },
        ]}
      >
        {/* Number and name, drawn under the tap halves so touches always reach the halves. */}
        <View
          style={[styles.center, { padding: sizes.padding, gap: sizes.spacing }]}
          pointerEvents="none"
        >
          {/*
            Three columns: an empty slot, the number, the chip slot. Both slots are the same
            width, so the number stays centered and never shifts when the chip shows. The chip
            stays mounted and only fades, which is light work on every tap.
          */}
          <View style={styles.numberRow}>
            {showSideGlyphs ? <View style={{ width: chipSlot }} /> : null}
            {/* Sized by lifeFontToFit rather than adjustsFontSizeToFit, which re-measures on every tap. */}
            <Animated.Text
              key={player.currentLife}
              entering={
                rollFrom === undefined
                  ? undefined
                  : (rollFrom === 'below' ? FadeInUp : FadeInDown)
                      .duration(NUMBER_ROLL_MS)
                      .reduceMotion(ReduceMotion.System)
              }
              allowFontScaling={false}
              numberOfLines={1}
              style={[
                styles.life,
                numbers,
                {
                  color: textColor,
                  fontSize: lifeSize,
                  lineHeight: lifeSize * 1.2,
                  textDecorationLine: underline ? 'underline' : 'none',
                  textDecorationColor: textColor,
                },
              ]}
            >
              {player.currentLife}
            </Animated.Text>
            {showSideGlyphs ? (
              <View style={[styles.chipSlot, { width: chipSlot }]}>
                <Animated.View
                  style={[
                    styles.chip,
                    {
                      borderColor: alpha(textColor, opacity.lineStandard),
                      opacity: chipShown ? 1 : 0,
                      transitionProperty: 'opacity',
                      transitionDuration: chipShown ? motion.press.duration : motion.fade.duration,
                    },
                  ]}
                >
                  <Text
                    allowFontScaling={false}
                    numberOfLines={1}
                    style={[
                      styles.chipText,
                      numbers,
                      { color: textColor, fontSize: chip.fontSize },
                    ]}
                  >
                    {chipLabel}
                  </Text>
                </Animated.View>
              </View>
            ) : null}
          </View>
          {!distractionFree && player.toxicPoison > 0 ? (
            <Text
              allowFontScaling={false}
              numberOfLines={1}
              style={[
                styles.poison,
                { color: alpha(textColor, opacity.secondary), fontSize: sizes.name * 0.5 },
              ]}
            >
              Poison {player.toxicPoison}
            </Text>
          ) : null}
          {!distractionFree ? (
            <Text
              allowFontScaling={false}
              numberOfLines={2}
              adjustsFontSizeToFit
              minimumFontScale={0.55}
              style={[styles.name, { color: textColor, fontSize: sizes.name }]}
            >
              {player.name}
            </Text>
          ) : null}
        </View>

        {showSideGlyphs ? (
          <View style={styles.glyphs} pointerEvents="none">
            <Text
              allowFontScaling={false}
              style={[
                styles.glyph,
                { color: alpha(textColor, opacity.disabled), fontSize: sizes.glyph },
              ]}
            >
              -
            </Text>
            <Text
              allowFontScaling={false}
              style={[
                styles.glyph,
                { color: alpha(textColor, opacity.disabled), fontSize: sizes.glyph },
              ]}
            >
              +
            </Text>
          </View>
        ) : null}

        <View style={styles.halves}>
          <TapHalf
            direction={-1}
            holdMode={holdMode}
            enabled={canTap}
            onStep={changeLife}
            pressColor={alpha(textColor, opacity.fillFaint)}
          />
          <TapHalf
            direction={1}
            holdMode={holdMode}
            enabled={canTap}
            onStep={changeLife}
            pressColor={alpha(textColor, opacity.fillFaint)}
          />
        </View>
      </Animated.View>
    </View>
  );
}

export const Seat = memo(SeatView);

const styles = StyleSheet.create({
  fill: { flex: 1 },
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
  numberRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'center' },
  life: { fontFamily: roundedFamily, fontWeight: '700', textAlign: 'center' },
  chipSlot: { paddingLeft: space.xs, alignItems: 'flex-start' },
  chip: {
    paddingHorizontal: space.xs,
    paddingVertical: space.xs,
    borderRadius: radius.small,
    borderCurve: 'continuous',
    borderWidth: stroke.hairline,
    backgroundColor: alpha(color.field, CHIP_FILL_OPACITY),
  },
  chipText: { fontFamily: roundedFamily, fontWeight: '700' },
  poison: { fontFamily: roundedFamily, fontWeight: '600', textAlign: 'center' },
  name: { fontFamily: roundedFamily, fontWeight: '500', textAlign: 'center' },
  glyphs: {
    ...StyleSheet.absoluteFill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.m,
  },
  glyph: { fontFamily: roundedFamily, fontWeight: '800' },
  halves: { ...StyleSheet.absoluteFill, flexDirection: 'row' },
});
