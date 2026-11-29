/**
 * "Who won?" before a reset of a game nobody has won yet. Port of `EndGameEarlyOverlay` in
 * `PlayView.swift`: one button per player still standing, then draw and skip. The X or a tap
 * outside keeps playing.
 */
import { StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';

import { standingIndices, type EarlyEndChoice } from '../../rules';
import { useGame } from '../../state';
import { SecondaryButton } from '../components';
import { color, maxFontScale, space, type } from '../theme';
import { TablePopup } from './TablePopup';

type Props = { onChoose: (choice: EarlyEndChoice) => void; onCancel: () => void };

export function WhoWonPopup({ onChoose, onCancel }: Props) {
  const indices = useGame(useShallow((g) => (g ? standingIndices(g) : [])));
  const names = useGame(useShallow((g) => g?.players.map((p) => p.name) ?? []));
  const standing = indices.map((i) => ({ i, name: names[i] ?? '' }));
  return (
    <TablePopup title="Who won?" closeLabel="Keep playing" onClose={onCancel}>
      <Text maxFontSizeMultiplier={maxFontScale} style={[type.body, styles.body]}>
        This game isn’t over yet. Pick the winner or call it a draw to save it to Game History.
      </Text>
      <View style={styles.group}>
        {standing.map(({ i, name }) => (
          <SecondaryButton
            key={i}
            icon="crown"
            label={name}
            accessibilityLabel={`${name} won`}
            onPress={() => onChoose({ kind: 'winner', seatIndex: i })}
          />
        ))}
      </View>
      <View style={styles.group}>
        <SecondaryButton
          icon="draw"
          label="Call it a draw"
          onPress={() => onChoose({ kind: 'draw' })}
        />
        <SecondaryButton
          icon="skip"
          label="Skip, don’t save"
          onPress={() => onChoose({ kind: 'skip' })}
        />
      </View>
    </TablePopup>
  );
}

const styles = StyleSheet.create({
  body: { color: color.text.secondary },
  group: { gap: space.s },
});
