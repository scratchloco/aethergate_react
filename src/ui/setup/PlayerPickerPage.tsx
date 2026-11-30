/**
 * Choose player: saved players A to Z ("Me" badge), a + button to add someone, and an empty
 * state. Port of `ProfilePickerSheet.swift`. New Game Setup and the pod editor add a first
 * row for "no one" (Guest / Empty) because Swift uses a menu with that option there.
 */
import { StyleSheet, Text, View } from 'react-native';

import { useVoiceText, type PlayerProfile } from '../../state';
import { Badge, Icon, Row, SheetPage } from '../components';
import { color, maxFontScale, space, type } from '../theme';

const CHECK = 18;
const EMPTY_ICON = 44;

type Props = {
  players: PlayerProfile[];
  /** The player on this seat now, to show a check. */
  selectedId?: string;
  /** Adds a "no one" first row with this label ("Guest", "Empty"). */
  noneLabel?: string;
  onPick: (profileId: string | undefined) => void;
  onAdd: () => void;
  onBack: () => void;
  title?: string;
};

export function PlayerPickerPage({
  players,
  selectedId,
  noneLabel,
  onPick,
  onAdd,
  onBack,
  title = 'Choose player',
}: Props) {
  const t = useVoiceText();
  const check = <Icon name="selected" size={CHECK} color={color.accent} />;
  return (
    <SheetPage
      title={title}
      back={{ label: 'Cancel', onPress: onBack }}
      action={{ label: 'New player', icon: 'plus', onPress: onAdd }}
    >
      <View style={styles.list}>
        {noneLabel ? (
          <Row
            title={noneLabel}
            chevron={false}
            selected={selectedId === undefined}
            trailing={selectedId === undefined ? check : null}
            onPress={() => onPick(undefined)}
          />
        ) : null}
        {players.map((p) => (
          <Row
            key={p.id}
            title={p.displayName}
            accessibilityLabel={p.isCore ? `${p.displayName}, me` : p.displayName}
            chevron={false}
            selected={selectedId === p.id}
            trailing={
              <View style={styles.trailing}>
                {p.isCore ? <Badge label="Me" /> : null}
                {selectedId === p.id ? check : null}
              </View>
            }
            onPress={() => onPick(p.id)}
          />
        ))}
        {players.length === 0 ? (
          <View style={styles.empty}>
            <Icon name="addPerson" size={EMPTY_ICON} color={color.text.secondary} />
            <Text maxFontSizeMultiplier={maxFontScale} style={[type.cardTitle, styles.title]}>
              {t.pickerEmptyTitle}
            </Text>
            <Text maxFontSizeMultiplier={maxFontScale} style={[type.body, styles.body]}>
              {t.pickerEmptyBody}
            </Text>
          </View>
        ) : null}
      </View>
    </SheetPage>
  );
}

const styles = StyleSheet.create({
  list: { gap: space.s },
  trailing: { flexDirection: 'row', alignItems: 'center', gap: space.s },
  empty: { alignItems: 'center', gap: space.s, paddingVertical: space.xxl },
  title: { color: color.text.primary, textAlign: 'center' },
  body: { color: color.text.secondary, textAlign: 'center' },
});
