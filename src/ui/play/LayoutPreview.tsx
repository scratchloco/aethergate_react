/**
 * A small picture of a table layout: one rounded box per seat, rows as they sit at the table.
 * Port of the preview in `TableLayoutPickerSheet.swift`.
 */
import { StyleSheet, View } from 'react-native';

import { cellFlex, tableLayout, type TableLayoutStyle } from '../../rules';
import { color, radius, space, stroke } from '../theme';

type Props = { style: TableLayoutStyle; playerCount: number; selected: boolean };

export function LayoutPreview({ style, playerCount, selected }: Props) {
  const layout = tableLayout(style, playerCount);
  return (
    <View style={styles.grid} accessible={false}>
      {layout.rows.map((row, r) => (
        <View key={r} style={styles.row}>
          {row.cells.map((cell) => (
            <View
              key={cell.playerIndex}
              style={[styles.seat, { flex: cellFlex(row, cell) }, selected && styles.seatSelected]}
            />
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flex: 1, gap: space.xs },
  row: { flex: 1, flexDirection: 'row', gap: space.xs },
  seat: {
    borderRadius: radius.small,
    borderCurve: 'continuous',
    borderWidth: stroke.hairline,
    borderColor: color.line.standard,
    backgroundColor: color.fillFaint,
  },
  seatSelected: { borderColor: color.line.strong },
});
