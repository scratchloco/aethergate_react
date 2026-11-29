/**
 * The game Menu from the hub button. Port of `GameHubOverlay` in `PlayView.swift`:
 * outlined rows with a line under each title. Life log is new in the rebuild. Step 13 took
 * out Game History (it lives in Settings) and the Two-Headed Giant switch (New Game Setup only).
 */
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { tapFeedback } from '../feedback';
import { color, maxFontScale, opacity, radius, space, stroke, tap, type } from '../theme';
import { TablePopup } from './TablePopup';

export type MenuItem = 'returnHome' | 'restart' | 'newGame' | 'lifeLog' | 'settings';

const ROWS: { item: MenuItem; title: string; subtitle: string }[] = [
  { item: 'returnHome', title: 'Return Home', subtitle: 'Go back to the opening screen' },
  {
    item: 'restart',
    title: 'Restart Game',
    subtitle: 'Start a fresh game with current players and setup',
  },
  { item: 'newGame', title: 'New Game', subtitle: 'Launch a new game with new players' },
  { item: 'lifeLog', title: 'Life log', subtitle: 'Recent life changes in this game' },
  { item: 'settings', title: 'Settings', subtitle: 'Customize the app to fit your game' },
];

type Props = {
  onSelect: (item: MenuItem) => void;
  onClose: () => void;
};

export function MenuPopup({ onSelect, onClose }: Props) {
  return (
    <TablePopup title="Menu" onClose={onClose} maxWidth={340}>
      <View style={styles.rows}>
        {ROWS.map((row) => (
          <Pressable
            key={row.item}
            accessibilityRole="button"
            accessibilityLabel={row.title}
            accessibilityHint={row.subtitle}
            onPress={() => {
              tapFeedback();
              onSelect(row.item);
            }}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
          >
            <Text maxFontSizeMultiplier={maxFontScale} style={[type.rowTitle, styles.title]}>
              {row.title}
            </Text>
            <Text maxFontSizeMultiplier={maxFontScale} style={[type.caption, styles.subtitle]}>
              {row.subtitle}
            </Text>
          </Pressable>
        ))}
      </View>
    </TablePopup>
  );
}

const styles = StyleSheet.create({
  rows: { gap: space.m },
  row: {
    minHeight: tap.minimum,
    padding: space.m,
    gap: space.xs,
    borderRadius: radius.medium,
    borderCurve: 'continuous',
    borderWidth: stroke.hairline,
    borderColor: color.line.standard,
    justifyContent: 'center',
  },
  pressed: { opacity: opacity.pressed },
  title: { color: color.text.primary },
  subtitle: { color: color.text.secondary },
});
