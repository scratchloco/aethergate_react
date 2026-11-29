/**
 * The game Menu from the hub button. Port of `GameHubOverlay` in `PlayView.swift`:
 * outlined rows with a line under each title. Life log is new in the rebuild.
 */
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Toggle } from '../components';
import { tapFeedback } from '../feedback';
import { color, maxFontScale, opacity, radius, space, stroke, tap, type } from '../theme';
import { TablePopup } from './TablePopup';

export type MenuItem =
  'restart' | 'newGame' | 'history' | 'lifeLog' | 'returnHome' | 'settings' | 'twoHeadedGiant';

const ROWS: { item: MenuItem; title: string; subtitle: string }[] = [
  {
    item: 'restart',
    title: 'Restart Game',
    subtitle: 'Start a fresh game with current players and setup',
  },
  { item: 'newGame', title: 'New Game', subtitle: 'Launch a new game with new players' },
  { item: 'history', title: 'Game History', subtitle: 'Review completed matches on this device' },
  { item: 'lifeLog', title: 'Life log', subtitle: 'Recent life changes in this game' },
  { item: 'returnHome', title: 'Return Home', subtitle: 'Go back to the opening screen' },
  { item: 'settings', title: 'Settings', subtitle: 'Customize the app to fit your game' },
];

type Props = {
  onSelect: (item: MenuItem) => void;
  onClose: () => void;
  /** The Two-Headed Giant switch, for 4 or 6 seats only. */
  twoHeadedGiant?: { on: boolean };
};

export function MenuPopup({ onSelect, onClose, twoHeadedGiant }: Props) {
  return (
    <TablePopup title="Menu" onClose={onClose} maxWidth={340}>
      <View style={styles.rows}>
        {twoHeadedGiant ? (
          <View style={styles.row}>
            <Toggle
              label="Two-Headed Giant"
              value={twoHeadedGiant.on}
              hint={
                twoHeadedGiant.on
                  ? 'Restarts the game as free-for-all at 40 life'
                  : 'Restarts the game with neighbors paired into teams sharing 30 life'
              }
              onChange={() => {
                tapFeedback();
                onSelect('twoHeadedGiant');
              }}
            />
            <Text maxFontSizeMultiplier={maxFontScale} style={[type.caption, styles.subtitle]}>
              {twoHeadedGiant.on
                ? 'Teams share life and poison. Turning it off restarts the game.'
                : 'Pair neighbors into teams sharing 30 life. Restarts the game.'}
            </Text>
          </View>
        ) : null}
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
