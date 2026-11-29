/**
 * The play table: seats laid out by `rules/layout.ts`, turned sideways in portrait, with the
 * hub button on the seam between the far-side seats and the rest. Port of `PlayView.swift`
 * and the rotation in `ContentView.swift`.
 *
 * The table runs edge to edge (no safe-area margins, Casper's choice in PR #6): the seats'
 * big rounded corners follow the screen corners, and seat content sits in the middle,
 * clear of the notch and home bar.
 */
import { useCallback, useEffect, useState } from 'react';
import { PixelRatio, StyleSheet, useWindowDimensions, View } from 'react-native';

import {
  cellFlex,
  closeSeatOptions,
  confirmCommanderDamage,
  confirmToxic,
  hubPoint,
  tableLayout,
} from '../../rules';
import {
  applyGame,
  isWheelAvailable,
  layoutStyleFor,
  setTableUi,
  useGame,
  useSettings,
} from '../../state';
import { longPressFeedback, tapFeedback } from '../feedback';
import { color, maxFontScale } from '../theme';
import { hubReach, seatFontScale, shouldRotateTable } from './geometry';
import { HUB_SIZE, HubButton, type HubMode } from './HubButton';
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

  if (playerCount < 2) return null;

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
          {layout.rows.map((row, r) => (
            <View key={r} style={styles.row}>
              {row.cells.map((cell) => (
                <View key={cell.playerIndex} style={{ flex: cellFlex(row, cell) }}>
                  <Seat
                    index={cell.playerIndex}
                    isTopRow={row.isTopRow}
                    rotation={(rotate ? 90 : 0) + (row.isTopRow ? 180 : 0)}
                    hubClearance={hubReach(layout, r, cell.playerIndex, hubSize)}
                    cornerRadius={SEAT_CORNER_RADIUS * fontScale}
                    fontScale={fontScale}
                  />
                </View>
              ))}
            </View>
          ))}
        </View>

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
            />
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.field, overflow: 'hidden' },
  table: { position: 'absolute' },
  grid: { flex: 1, gap: SEAT_GUTTER },
  row: { flex: 1, flexDirection: 'row', gap: SEAT_GUTTER },
  hub: { position: 'absolute' },
});
