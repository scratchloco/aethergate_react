/**
 * The play table: seats laid out by `rules/layout.ts`, turned sideways in portrait, with the
 * hub button on the seam between the far-side seats and the rest. Port of `PlayView.swift`
 * and the rotation in `ContentView.swift`.
 */
import { useState } from 'react';
import { PixelRatio, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { hubPoint, tableLayout, cellFlex } from '../../rules';
import { layoutStyleFor, useGame, useSettings } from '../../state';
import { color, maxFontScale } from '../theme';
import { insetsForRotatedTable, seatFontScale, shouldRotateTable } from './geometry';
import { HUB_SIZE, HubButton } from './HubButton';
import { Seat } from './Seat';

/** Space between seats (Swift: 4 pt). */
export const SEAT_GUTTER = 4;
/** Seat corner radius (Swift: 75, scaled with text size). */
export const SEAT_CORNER_RADIUS = 75;

type Props = { onOpenMenu: () => void };

export function PlayTable({ onOpenMenu }: Props) {
  const { width, height } = useWindowDimensions();
  const screenInsets = useSafeAreaInsets();
  const playerCount = useGame((g) => g?.players.length ?? 0);
  const style = useSettings((s) => layoutStyleFor(s, playerCount));
  const [grid, setGrid] = useState({ width: 0, height: 0 });

  if (playerCount < 2) return null;

  const rotate = shouldRotateTable(width, height);
  const tableWidth = rotate ? height : width;
  const tableHeight = rotate ? width : height;
  const insets = rotate ? insetsForRotatedTable(screenInsets) : screenInsets;
  const fontScale = seatFontScale(PixelRatio.getFontScale(), maxFontScale);
  const layout = tableLayout(style, playerCount);
  const hubSize = HUB_SIZE * fontScale;
  const hub = hubPoint(layout, grid.width, grid.height, SEAT_GUTTER);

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
            paddingTop: insets.top,
            paddingRight: insets.right,
            paddingBottom: insets.bottom,
            paddingLeft: insets.left,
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
                left: insets.left + hub.x - hubSize / 2,
                top: insets.top + hub.y - hubSize / 2,
              },
            ]}
          >
            <HubButton size={hubSize} onPress={onOpenMenu} />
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
