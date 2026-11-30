/**
 * A small picture of a table layout: one numbered rounded box per seat, rows as they sit at
 * the table (far side on top), or columns side by side for column layouts. Port of `layoutPreview` in `TableLayoutPickerSheet.swift`.
 */
import { StyleSheet, Text, View } from 'react-native';

import { cellFlex, tableLayout, type TableLayoutStyle } from '../../rules';
import { color, maxFontScale, radius, space, stroke, type } from '../theme';

/** Swift: each mini seat is at least 28 tall. */
const MIN_CELL_HEIGHT = 28;

type Props = { style: TableLayoutStyle; playerCount: number };

export function LayoutPreview({ style, playerCount }: Props) {
  const layout = tableLayout(style, playerCount);
  return (
    <View style={[styles.grid, layout.columns && styles.gridColumns]} accessible={false}>
      {layout.rows.map((row, r) => (
        <View
          key={r}
          style={layout.columns ? [styles.column, { flex: row.weight ?? 1 }] : styles.row}
        >
          {row.cells.map((cell) => (
            <View key={cell.playerIndex} style={[styles.seat, { flex: cellFlex(row, cell) }]}>
              <Text maxFontSizeMultiplier={maxFontScale} style={[type.badge, styles.number]}>
                {cell.playerIndex + 1}
              </Text>
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flex: 1, gap: space.xs },
  gridColumns: { flexDirection: 'row' },
  row: { flex: 1, flexDirection: 'row', gap: space.xs },
  column: { flexDirection: 'column', gap: space.xs },
  seat: {
    minHeight: MIN_CELL_HEIGHT,
    borderRadius: radius.small,
    borderCurve: 'continuous',
    borderWidth: stroke.hairline,
    borderColor: color.line.strong,
    backgroundColor: color.field,
    alignItems: 'center',
    justifyContent: 'center',
  },
  number: { color: color.text.secondary },
});
