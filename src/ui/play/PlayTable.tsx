/**
 * The play table: seats laid out by `rules/layout.ts`, turned sideways in portrait, with the
 * hub button on the seam between the far-side seats and the rest. Port of `PlayView.swift`
 * and the rotation in `ContentView.swift`.
 *
 * The table runs edge to edge (no safe-area margins, Casper's choice in PR #6): the seats'
 * big rounded corners follow the screen corners, and seat content sits in the middle,
 * clear of the notch and home bar.
 */
import { memo, useCallback, useEffect, useState, type ReactNode } from 'react';
import { PixelRatio, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import {
  cellFlex,
  clearSeatSwapFlash,
  closeSeatOptions,
  confirmCommanderDamage,
  confirmToxic,
  hubPoint,
  isTopRowSeat,
  SEAT_SWAP_FLASH_MS,
  seatFrames,
  tableLayout,
} from '../../rules';
import {
  applyGame,
  isWheelAvailable,
  layoutStyleFor,
  setTableUi,
  useGame,
  useSettings,
  useTableUi,
} from '../../state';
import { longPressFeedback, tapFeedback } from '../feedback';
import { color, maxFontScale, motion } from '../theme';
import { hubReach, seatFontScale, shouldRotateTable } from './geometry';
import { HUB_SIZE, HubButton, type HubMode } from './HubButton';
import {
  REORDER_HOVER_STROKE,
  reorderHover,
  reorderLifted,
  resetReorder,
  SWAP_FLASH_SCALE,
  SWAP_FLASH_STROKE,
  tableGeometry,
} from './reorder';
import { ReorderGhost } from './ReorderGhost';
import { Seat } from './Seat';
import { tableToScreen } from './wheelGeometry';

/** Space between seats (Swift: 4 pt). */
export const SEAT_GUTTER = 4;
/** Seat corner radius (Swift: 75, scaled with text size). */
export const SEAT_CORNER_RADIUS = 75;

type Props = { onOpenMenu: () => void; onOpenWheel: () => void };

export function PlayTable({ onOpenMenu, onOpenWheel }: Props) {
  const { width, height } = useWindowDimensions();
  const playerCount = useGame((g) => g?.players.length ?? 0);
  const style = useSettings((s) => layoutStyleFor(s, playerCount));
  const wheelAvailable = useSettings(isWheelAvailable);
  const [grid, setGrid] = useState({ width: 0, height: 0 });
  const hubMode: HubMode = useGame((g) =>
    g?.toxicModeSeatIndex !== undefined
      ? 'applyToxic'
      : g?.commanderDamageMode !== undefined
        ? 'applyCommander'
        : 'menu',
  );
  const onHub = useCallback(() => {
    if (hubMode === 'applyToxic') {
      longPressFeedback();
      applyGame((g, env) => confirmToxic(closeSeatOptions(g), env));
    } else if (hubMode === 'applyCommander') {
      longPressFeedback();
      applyGame((g, env) => confirmCommanderDamage(closeSeatOptions(g), env));
    } else {
      tapFeedback();
      onOpenMenu();
    }
  }, [hubMode, onOpenMenu]);
  const onHubHold = useCallback(() => {
    longPressFeedback();
    onOpenWheel();
  }, [onOpenWheel]);

  const rotate = shouldRotateTable(width, height);
  const tableWidth = rotate ? height : width;
  const tableHeight = rotate ? width : height;
  const fontScale = seatFontScale(PixelRatio.getFontScale(), maxFontScale);
  const layout = tableLayout(style, Math.max(2, playerCount));
  const hubSize = HUB_SIZE * fontScale;
  const hub = hubPoint(layout, grid.width, grid.height, SEAT_GUTTER);
  const measured = grid.width > 0;

  // The wheel opens around the hub, drawn upright on the portrait screen.
  const hubScreen = tableToScreen(
    hub,
    { width: tableWidth, height: tableHeight },
    { width, height },
    rotate,
  );
  const hubX = measured ? hubScreen.x : undefined;
  const hubY = measured ? hubScreen.y : undefined;
  useEffect(() => {
    setTableUi({
      hubCenter: hubX === undefined || hubY === undefined ? undefined : { x: hubX, y: hubY },
    });
  }, [hubX, hubY]);

  // Seat reorder finds the seat under the finger from these frames.
  const gridW = grid.width;
  const gridH = grid.height;
  useEffect(() => {
    tableGeometry.set({
      frames: seatFrames(layout, gridW, gridH, SEAT_GUTTER),
      table: { width: tableWidth, height: tableHeight },
      screen: { width, height },
      rotated: rotate,
    });
    // `layout` is rebuilt each render; its style and player count are what matter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [style, playerCount, gridW, gridH, tableWidth, tableHeight, width, height, rotate]);
  useEffect(() => () => resetReorder(), []);

  // Both seats flash for 420 ms after a swap.
  const flashGeneration = useGame((g) => g?.seatSwapFlashGeneration ?? 0);
  const flashing = useGame((g) => (g?.seatSwapFlashIndices.length ?? 0) > 0);
  useEffect(() => {
    if (!flashing) return;
    const t = setTimeout(
      () => applyGame((g) => clearSeatSwapFlash(g, flashGeneration)),
      SEAT_SWAP_FLASH_MS,
    );
    return () => clearTimeout(t);
  }, [flashing, flashGeneration]);
  const liftSeat = useTableUi((ui) => ui.reorderLiftSeat);
  const hintRunning = useTableUi((ui) => ui.hint.running);
  const hubPulsing = useTableUi((ui) => ui.hint.hubPulsing);

  if (playerCount < 2) return null;
  const cornerRadius = SEAT_CORNER_RADIUS * fontScale;
  const liftFrame =
    liftSeat === undefined
      ? undefined
      : seatFrames(layout, grid.width, grid.height, SEAT_GUTTER).find(
          (f) => f.playerIndex === liftSeat,
        );

  return (
    <View style={styles.screen}>
      <View
        style={[
          styles.table,
          {
            width: tableWidth,
            height: tableHeight,
            left: (width - tableWidth) / 2,
            top: (height - tableHeight) / 2,
            transform: rotate ? [{ rotate: '90deg' }] : [],
          },
        ]}
      >
        <View
          style={styles.grid}
          onLayout={(e) =>
            setGrid({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })
          }
        >
          {layout.rows.map((row, r) => {
            return (
              <View key={r} style={styles.row}>
                {row.cells.map((cell) => (
                  <SeatCell
                    key={cell.playerIndex}
                    index={cell.playerIndex}
                    flex={cellFlex(row, cell)}
                    cornerRadius={cornerRadius}
                  >
                    <Seat
                      index={cell.playerIndex}
                      isTopRow={row.isTopRow}
                      rotation={(rotate ? 90 : 0) + (row.isTopRow ? 180 : 0)}
                      hubClearance={hubReach(layout, r, cell.playerIndex, hubSize)}
                      cornerRadius={cornerRadius}
                      fontScale={fontScale}
                    />
                  </SeatCell>
                ))}
              </View>
            );
          })}
        </View>

        <ReorderGhost
          index={liftSeat}
          frame={liftFrame}
          isTopRow={liftSeat !== undefined && isTopRowSeat(layout, liftSeat)}
          cornerRadius={cornerRadius}
          fontScale={fontScale}
        />

        {grid.width > 0 ? (
          <View
            style={[
              styles.hub,
              {
                left: hub.x - hubSize / 2,
                top: hub.y - hubSize / 2,
              },
            ]}
          >
            <HubButton
              size={hubSize}
              mode={hubMode}
              onPress={onHub}
              onHold={wheelAvailable ? onHubHold : undefined}
              disabled={hintRunning}
              pulsing={hubPulsing}
            />
          </View>
        ) : null}
      </View>
    </View>
  );
}

/**
 * One seat's spot on the table: follows the finger while it is being reordered, lights up when
 * a dragged seat is over it, and flashes after a swap. Port of the overlays on `playerSeat` in
 * `PlayView.swift`.
 */
const SeatCell = memo(function SeatCell({
  index,
  flex,
  cornerRadius,
  children,
}: {
  index: number;
  flex: number;
  cornerRadius: number;
  children: ReactNode;
}) {
  const swapFlash = useGame((g) => g?.seatSwapFlashIndices.includes(index) ?? false);
  // While this seat is picked up, its lifted copy (ReorderGhost) follows the finger and the
  // seat itself stays put, faded. Moving or re-stacking the seat itself mid-drag would make
  // the phone drop the finger.
  const pickedUp = useAnimatedStyle(() => ({
    opacity: reorderLifted.get() === index ? PICKED_UP_OPACITY : 1,
  }));
  const hover = useAnimatedStyle(() => ({ opacity: reorderHover.get() === index ? 1 : 0 }));
  return (
    <Animated.View style={[{ flex }, pickedUp]}>
      <Animated.View
        style={[
          styles.fill,
          {
            transform: [{ scale: swapFlash ? SWAP_FLASH_SCALE : 1 }],
            transitionProperty: 'transform',
            transitionDuration: motion.fade.duration,
            transitionTimingFunction: 'ease-in-out',
          },
        ]}
      >
        {children}
        <Animated.View
          pointerEvents="none"
          style={[styles.outline, styles.hover, { borderRadius: cornerRadius }, hover]}
        />
        {swapFlash ? (
          <View
            pointerEvents="none"
            style={[
              styles.outline,
              styles.flash,
              { borderRadius: cornerRadius, transform: [{ scale: 1.02 }] },
            ]}
          />
        ) : null}
      </Animated.View>
    </Animated.View>
  );
});

/** The seat being dragged stays in place at this strength while its copy follows the finger. */
const PICKED_UP_OPACITY = 0.3;

const styles = StyleSheet.create({
  fill: { flex: 1 },
  outline: { ...StyleSheet.absoluteFill, borderCurve: 'continuous' },
  hover: { borderWidth: REORDER_HOVER_STROKE, borderColor: color.line.strong },
  flash: { borderWidth: SWAP_FLASH_STROKE, borderColor: color.accent },
  screen: { flex: 1, backgroundColor: color.field, overflow: 'hidden' },
  table: { position: 'absolute' },
  grid: { flex: 1, gap: SEAT_GUTTER },
  row: { flex: 1, flexDirection: 'row', gap: SEAT_GUTTER },
  hub: { position: 'absolute' },
});
