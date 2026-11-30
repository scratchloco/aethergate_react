/**
 * Who sits in a seat, picked from a dropdown that opens in place under the seat's row:
 * Guest, the saved players A to Z ("Me" badge) and New player. Swift used a menu here too.
 */
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { PlayerProfile } from '../../state';
import { Badge, Icon } from '../components';
import { tapFeedback } from '../feedback';
import { color, maxFontScale, opacity, radius, space, stroke, tap, type } from '../theme';

const CHEVRON = 14;
const CHECK = 18;
const PLUS = 16;

type Props = {
  seat: number;
  players: PlayerProfile[];
  /** The player on this seat now (undefined is Guest). */
  selectedId: string | undefined;
  open: boolean;
  onToggle: () => void;
  onPick: (profileId: string | undefined) => void;
  onAdd: () => void;
};

export function SeatDropdown({ seat, players, selectedId, open, onToggle, onPick, onAdd }: Props) {
  const name = (selectedId && players.find((p) => p.id === selectedId)?.displayName) || 'Guest';
  const options: { id: string | undefined; name: string; me: boolean }[] = [
    { id: undefined, name: 'Guest', me: false },
    ...players.map((p) => ({ id: p.id, name: p.displayName, me: p.isCore })),
  ];
  return (
    <View style={[styles.box, open && styles.boxOpen]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Seat ${seat + 1} player: ${name}`}
        accessibilityState={{ expanded: open }}
        onPress={() => {
          tapFeedback();
          onToggle();
        }}
        style={({ pressed }) => [styles.header, pressed && styles.pressed]}
      >
        <Text maxFontSizeMultiplier={maxFontScale} style={[type.rowTitle, styles.title]}>
          {name}
        </Text>
        <View style={{ transform: [{ rotate: open ? '-90deg' : '90deg' }] }}>
          <Icon name="chevron" size={CHEVRON} color={color.text.tertiary} />
        </View>
      </Pressable>
      {open ? (
        <View>
          {options.map((o) => {
            const selected = o.id === selectedId;
            return (
              <Pressable
                key={o.id ?? 'guest'}
                accessibilityRole="menuitem"
                accessibilityLabel={o.me ? `${o.name}, me` : o.name}
                accessibilityState={{ selected }}
                onPress={() => {
                  tapFeedback();
                  onPick(o.id);
                }}
                style={({ pressed }) => [styles.option, pressed && styles.pressed]}
              >
                <Text
                  maxFontSizeMultiplier={maxFontScale}
                  style={[type.body, styles.title, styles.optionText]}
                >
                  {o.name}
                </Text>
                {o.me ? <Badge label="Me" /> : null}
                {selected ? <Icon name="selected" size={CHECK} color={color.accent} /> : null}
              </Pressable>
            );
          })}
          <Pressable
            accessibilityRole="menuitem"
            accessibilityLabel="New player"
            accessibilityHint={`Adds someone and seats them in seat ${seat + 1}.`}
            onPress={() => {
              tapFeedback();
              onAdd();
            }}
            style={({ pressed }) => [styles.option, pressed && styles.pressed]}
          >
            <Icon name="plus" size={PLUS} color={color.accent} />
            <Text
              maxFontSizeMultiplier={maxFontScale}
              style={[type.body, styles.add, styles.optionText]}
            >
              New player
            </Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    borderRadius: radius.medium,
    borderCurve: 'continuous',
    borderWidth: stroke.hairline,
    borderColor: color.line.standard,
    overflow: 'hidden',
  },
  boxOpen: { borderWidth: stroke.selected, borderColor: color.line.strong },
  header: {
    minHeight: tap.row,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.s,
    padding: space.m,
  },
  option: {
    minHeight: tap.row,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.s,
    paddingHorizontal: space.m,
    borderTopWidth: stroke.hairline,
    borderTopColor: color.line.subtle,
  },
  optionText: { flex: 1 },
  title: { flex: 1, color: color.text.primary },
  add: { color: color.accent },
  pressed: { opacity: opacity.pressed },
});
