/**
 * The play table: seats laid out by `rules/layout.ts`, turned sideways in portrait, with the
 * hub button on the seam between the far-side seats and the rest. Port of `PlayView.swift`
 * and the rotation in `ContentView.swift`.
 *
 * The table runs edge to edge (no safe-area margins, Casper's choice in PR #6): the seats'
 * big rounded corners follow the screen corners, and seat content sits in the middle,
 * clear of the notch and home bar. Avoid Dynamic Island (New Game Setup) moves the top of
 * the table down by the top safe-area inset so no seat sits under the island.
 */
import { memo, useCallback, useEffect, useState, type ReactNode } from 'react';
import { Dimensions, PixelRatio, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  cellFlex,
  clearSeatSwapFlash,
  closeSeatOptions,
  confirmCommanderDamage,
  confirmToxic,
  FACING_DEGREES,
  hubPoint,
  isToxicModeOpen,
  isTwoHeadedGiant,
  SEAT_SWAP_FLASH_MS,
  seatFacing,
  seatFrames,
  tableLayoutFor,
  type SeatFrame,
  type TableLayout,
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
import { Icon } from '../components';
import { longPressFeedback, tapFeedback } from '../feedback';
import { color, isLargeScreenWindow, maxFontScale, motion, stroke } from '../theme';
import {
  controlScaleFor,
  hubReach,
  seatFontScale,
  tableScaleFor,
  tableScreenSize,
  tableSize,
} from './geometry';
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
import { drawTurn, useTableHold } from './tableHold';
import { Seat } from './Seat';
import { TopGameClock } from './TopGameClock';
import { tableToScreen } from './wheelGeometry';

/** Space between seats (Swift: 4 pt). */
export const SEAT_GUTTER = 4;
/** Seat corner radius (Swift: 75, scaled with text size). */
export const SEAT_CORNER_RADIUS = 75;

type Props = { onOpenMenu: () => void; onOpenWheel: () => void };

export function PlayTable({ onOpenMenu, onOpenWheel }: Props) {
  const windowSize = useWindowDimensions();
  // The device's screen, not the window: a tablet in split screen still turns.
  const device = Dimensions.get('screen');
  const largeScreen = isLargeScreenWindow(device.width, device.height);
  const [screenSize, setScreenSize] = useState({ width: 0, height: 0 });
  const { width, height } = tableScreenSize(screenSize, windowSize);
  const playerCount = useGame((g) => g?.players.length ?? 0);
  const style = useSettings((s) => layoutStyleFor(s, playerCount));
  const teams = useGame(isTwoHeadedGiant);
  const wheelAvailable = useSettings(isWheelAvailable);
  const [grid, setGrid] = useState({ width: 0, height: 0 });
  const hubMode: HubMode = useGame((g) =>
    g && isToxicModeOpen(g)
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

  const insets = useSafeAreaInsets();
  const avoidIsland = useSettings((s) => s.avoidDynamicIsland);
  const topClock = useSettings((s) => s.avoidDynamicIsland && s.topGameClock);
  const startedAt = useGame((g) => g?.matchStartedAt ?? 0);
  const table = tableSize(width, height, avoidIsland ? insets.top : 0);
  const rotate = table.rotated;
  // Tablets: a half turn more when the screen turned mid-game, so seats stay where players sit.
  const flipped = useTableHold(rotate, largeScreen);
  const turn = drawTurn(rotate, flipped);
  const tableWidth = table.width;
  const tableHeight = table.height;
  const fontScale = seatFontScale(PixelRatio.getFontScale(), maxFontScale);
  // Tablets and unfolded foldables: seats grow with the table (exactly 1 on every phone),
  // the hub grows less.
  const tableScale = tableScaleFor(tableWidth, tableHeight);
  const seatScale = fontScale * tableScale;
  const layout = tableLayoutFor(style, Math.max(2, playerCount), teams);
  const hubSize = HUB_SIZE * fontScale * controlScaleFor(tableScale);
  const hub = hubPoint(layout, grid.width, grid.height, SEAT_GUTTER);
  const measured = grid.width > 0;

  // The wheel opens around the hub, drawn upright on the portrait screen.
  const hubScreen = tableToScreen(
    hub,
    { width: tableWidth, height: tableHeight },
    table.area,
    rotate,
    flipped,
  );
  const hubX = measured ? hubScreen.x : undefined;
  const hubY = measured ? hubScreen.y + table.offsetY : undefined;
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
      screen: table.area,
      offsetY: table.offsetY,
      rotated: rotate,
      flipped,
    });
    // `layout` is rebuilt each render; its style and player count are what matter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    style,
    teams,
    playerCount,
    gridW,
    gridH,
    tableWidth,
    tableHeight,
    width,
    height,
    rotate,
    flipped,
  ]);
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
  const cornerRadius = SEAT_CORNER_RADIUS * seatScale;
  const liftFrame =
    liftSeat === undefined
      ? undefined
      : seatFrames(layout, grid.width, grid.height, SEAT_GUTTER).find(
          (f) => f.playerIndex === liftSeat,
        );

  return (
    <View
      style={styles.screen}
      onLayout={(e) =>
        setScreenSize({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })
      }
    >
      {topClock && table.offsetY > 0 && startedAt > 0 ? (
        <TopGameClock startedAt={startedAt} height={table.offsetY} />
      ) : null}
      <View
        style={[
          styles.table,
          {
            width: tableWidth,
            height: tableHeight,
            left: (width - tableWidth) / 2,
            top: table.offsetY + (table.area.height - tableHeight) / 2,
            transform: turn ? [{ rotate: `${turn}deg` }] : [],
          },
        ]}
      >
        <View
          style={[styles.grid, layout.columns && styles.gridColumns]}
          onLayout={(e) =>
            setGrid({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })
          }
        >
          {layout.rows.map((row, r) => {
            return (
              <View
                key={r}
                style={layout.columns ? [styles.column, { flex: row.weight ?? 1 }] : styles.row}
              >
                {row.cells.map((cell) => {
                  const facing = seatFacing(layout, cell.playerIndex);
                  const seat = (
                    <Seat
                      index={cell.playerIndex}
                      isTopRow={facing === 'far'}
                      rotation={turn + FACING_DEGREES[facing]}
                      hubClearance={hubReach(layout, r, cell.playerIndex, hubSize, {
                        width: grid.width,
                        height: grid.height,
                        gutter: SEAT_GUTTER,
                      })}
                      cornerRadius={cornerRadius}
                      fontScale={seatScale}
                    />
                  );
                  return (
                    <SeatCell
                      key={cell.playerIndex}
                      index={cell.playerIndex}
                      flex={cellFlex(row, cell)}
                      cornerRadius={cornerRadius}
                    >
                      {facing === 'left' || facing === 'right' ? (
                        <SideTurn degrees={FACING_DEGREES[facing]}>{seat}</SideTurn>
                      ) : (
                        seat
                      )}
                    </SeatCell>
                  );
                })}
              </View>
            );
          })}
        </View>

        {teams && measured ? (
          <TeamLinks layout={layout} width={grid.width} height={grid.height} scale={seatScale} />
        ) : null}

        <ReorderGhost
          index={liftSeat}
          frame={liftFrame}
          facing={liftSeat === undefined ? 'near' : seatFacing(layout, liftSeat)}
          cornerRadius={cornerRadius}
          fontScale={seatScale}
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
        {/* One ring, drawn on the seat's own outline and growing with it. It used to sit 2%
            further out and pop in while the seat was still growing, so two outlines showed. */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.outline,
            styles.flash,
            {
              borderRadius: cornerRadius,
              opacity: swapFlash ? 1 : 0,
              transitionProperty: 'opacity',
              transitionDuration: motion.fade.duration,
              transitionTimingFunction: 'ease-in-out',
            },
          ]}
        />
      </Animated.View>
    </Animated.View>
  );
});

/**
 * A seat facing a short end of the table: laid out with its width and height swapped, then
 * turned a quarter so its text reads from that end.
 */
function SideTurn({ degrees, children }: { degrees: number; children: ReactNode }) {
  const [box, setBox] = useState({ width: 0, height: 0 });
  return (
    <View
      style={styles.fill}
      onLayout={(e) =>
        setBox({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })
      }
    >
      {box.width > 0 ? (
        <View
          style={{
            position: 'absolute',
            width: box.height,
            height: box.width,
            left: (box.width - box.height) / 2,
            top: (box.height - box.width) / 2,
            transform: [{ rotate: `${degrees}deg` }],
          }}
        >
          {children}
        </View>
      ) : null}
    </View>
  );
}

/** Team link badge (Swift has no Two-Headed Giant; sized to clear the hub in a 6-seat table). */
const TEAM_LINK = { width: 28, height: 48, icon: 16 } as const;

/**
 * Two-Headed Giant: a badge on the seam between teammates, so each team's row reads as one
 * merged pool. Decorative: each seat's screen reader label already names the team.
 */
function TeamLinks({
  layout,
  width,
  height,
  scale,
}: {
  layout: TableLayout;
  width: number;
  height: number;
  scale: number;
}) {
  const frames = seatFrames(layout, width, height, SEAT_GUTTER);
  const at = (i: number): SeatFrame | undefined => frames.find((f) => f.playerIndex === i);
  const w = TEAM_LINK.width * scale;
  const h = TEAM_LINK.height * scale;
  return (
    <View
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {layout.rows.map((row, r) => {
        const [a, b] = row.cells.map((c) => at(c.playerIndex));
        if (!a || !b) return null;
        const seamX = a.x + a.width + SEAT_GUTTER / 2;
        const midY = a.y + a.height / 2;
        return (
          <View
            key={r}
            style={[
              styles.teamLink,
              {
                left: seamX - w / 2,
                top: midY - h / 2,
                width: w,
                height: h,
                borderRadius: w / 2,
                transform: row.isTopRow ? [{ rotate: '180deg' }] : [],
              },
            ]}
          >
            <Icon name="partner" size={TEAM_LINK.icon * scale} color={color.accent} />
          </View>
        );
      })}
    </View>
  );
}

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
  gridColumns: { flexDirection: 'row' },
  row: { flex: 1, flexDirection: 'row', gap: SEAT_GUTTER },
  column: { flexDirection: 'column', gap: SEAT_GUTTER },
  hub: { position: 'absolute' },
  teamLink: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.field,
    borderWidth: stroke.selected,
    borderColor: color.line.strong,
    borderCurve: 'continuous',
  },
});
