/**
 * Table Layout: one card per layout style for a player count, with a picture of the table and
 * a check on the chosen one. Choosing saves it for that player count right away.
 * Port of `TableLayoutPickerSheet.swift` (opened from New Game Setup with a fixed count).
 * Selections are saved per player count.
 */
import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  supportedLayoutStyles,
  TABLE_LAYOUT_INFO,
  type TableLayoutStyle,
  type VoiceLineKey,
} from '../rules';
import {
  layoutStyleFor,
  layoutStylePatch,
  settingsStore,
  updateSettingsNow,
  useSettings,
  useVoiceText,
} from '../state';
import { Icon, SheetPage } from './components';
import { tapFeedback } from './feedback';
import { LayoutPreview } from './play/LayoutPreview';
import { color, maxFontScale, opacity, radius, space, stroke, type } from './theme';

/** Swift: the table picture is 132 tall. */
const PREVIEW_HEIGHT = 132;
const CHECK_SIZE = 22;

type Props = { playerCount: number; onDone: () => void };

/** A page inside New Game Setup's sheet: back and Done both return to setup. */
export function TableLayoutPicker({ playerCount, onDone }: Props) {
  const selected = useSettings((s) => layoutStyleFor(s, playerCount));
  return (
    <SheetPage
      title="Table Layout"
      back={{ label: 'Back', onPress: onDone }}
      action={{ label: 'Done', onPress: onDone }}
    >
      <Text maxFontSizeMultiplier={maxFontScale} style={[type.caption, styles.secondary]}>
        Showing layouts for {playerCount} players
      </Text>
      <View style={styles.list}>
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
      </View>
    </SheetPage>
  );
}

/** Layout descriptions follow the voice; layout names do not. */
const LAYOUT_SUBTITLE: Record<TableLayoutStyle, VoiceLineKey> = {
  classic: 'layoutClassic',
  splitBands: 'layoutSplitBands',
  focusCenter: 'layoutFocusCenter',
  onePlusMany: 'layoutOnePlusMany',
  edhrec: 'layoutEdhrec',
};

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
  const subtitle = useVoiceText()[LAYOUT_SUBTITLE[style]];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${info.title} layout`}
      accessibilityHint={subtitle}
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
            {subtitle}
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
