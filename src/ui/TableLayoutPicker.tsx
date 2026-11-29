/**
 * Table Layout: one card per layout style for a player count, with a picture of the table and
 * a check on the chosen one. Choosing saves it for that player count right away.
 * Port of `TableLayoutPickerSheet.swift` (opened from New Game Setup with a fixed count).
 */
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { supportedLayoutStyles, TABLE_LAYOUT_INFO, type TableLayoutStyle } from '../rules';
import {
  layoutStyleFor,
  layoutStylePatch,
  settingsStore,
  updateSettingsNow,
  useSettings,
} from '../state';
import { Icon, PrimaryButton } from './components';
import { tapFeedback } from './feedback';
import { LayoutPreview } from './play/LayoutPreview';
import { color, maxFontScale, opacity, radius, space, stroke, type } from './theme';

/** Swift: the table picture is 132 tall. */
const PREVIEW_HEIGHT = 132;
/** The list scrolls inside the popup past this share of the screen height. */
const LIST_MAX_SHARE = 0.62;
const CHECK_SIZE = 22;

type Props = { playerCount: number; onDone: () => void };

export function TableLayoutPicker({ playerCount, onDone }: Props) {
  const { height } = useWindowDimensions();
  const selected = useSettings((s) => layoutStyleFor(s, playerCount));
  return (
    <>
      <View style={styles.header}>
        <Text maxFontSizeMultiplier={maxFontScale} style={[type.cardTitle, styles.title]}>
          Table Layout
        </Text>
        <Text maxFontSizeMultiplier={maxFontScale} style={[type.caption, styles.secondary]}>
          Showing layouts for {playerCount} players
        </Text>
      </View>
      <ScrollView
        style={{ maxHeight: height * LIST_MAX_SHARE }}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
      >
        {supportedLayoutStyles(playerCount).map((s) => (
          <LayoutCard
            key={s}
            style={s}
            playerCount={playerCount}
            selected={s === selected}
            onPress={() => {
              tapFeedback();
              updateSettingsNow(
                layoutStylePatch(settingsStore.getState().settings, playerCount, s),
              );
            }}
          />
        ))}
      </ScrollView>
      <PrimaryButton
        label="Done"
        onPress={() => {
          tapFeedback();
          onDone();
        }}
      />
    </>
  );
}

function LayoutCard({
  style,
  playerCount,
  selected,
  onPress,
}: {
  style: TableLayoutStyle;
  playerCount: number;
  selected: boolean;
  onPress: () => void;
}) {
  const info = TABLE_LAYOUT_INFO[style];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${info.title} layout`}
      accessibilityHint={info.subtitle}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        selected && styles.cardSelected,
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.cardHeader}>
        <View style={styles.cardText}>
          <Text maxFontSizeMultiplier={maxFontScale} style={[type.rowTitle, styles.title]}>
            {info.title}
          </Text>
          <Text maxFontSizeMultiplier={maxFontScale} style={[type.caption, styles.secondary]}>
            {info.subtitle}
          </Text>
        </View>
        {selected ? <Icon name="check" size={CHECK_SIZE} color={color.accent} /> : null}
      </View>
      <View style={styles.preview}>
        <LayoutPreview style={style} playerCount={playerCount} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: { gap: space.xs, alignItems: 'center' },
  title: { color: color.text.primary },
  secondary: { color: color.text.secondary },
  list: { gap: space.l },
  card: {
    padding: space.m,
    gap: space.m,
    borderRadius: radius.large,
    borderCurve: 'continuous',
    borderWidth: stroke.hairline,
    borderColor: color.line.standard,
  },
  cardSelected: { borderWidth: stroke.selected, borderColor: color.line.strong },
  pressed: { opacity: opacity.pressed },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: space.s },
  cardText: { flex: 1, gap: space.xxs },
  preview: {
    height: PREVIEW_HEIGHT,
    padding: space.s,
    borderRadius: radius.medium,
    borderCurve: 'continuous',
    borderWidth: stroke.hairline,
    borderColor: color.line.subtle,
  },
});
