/**
 * New Game popup: players, table layout, hold style and distraction free. A stand-in until
 * the real New Game Setup arrives (blueprint step 8). Opens from the launch screen and from
 * the table's Menu (with the current player count).
 */
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useState } from 'react';

import { supportedLayoutStyles, TABLE_LAYOUT_INFO, type TableLayoutStyle } from '../rules';
import {
  layoutStyleFor,
  layoutStylePatch,
  LONG_PRESS_STEPS,
  settingsStore,
  updateSettingsNow,
  useSettings,
} from '../state';
import { Chip, Popup, PrimaryButton } from './components';
import { tapFeedback } from './feedback';
import { LayoutPreview } from './play/LayoutPreview';
import { color, maxFontScale, opacity, radius, space, stroke, type } from './theme';

const PLAYER_COUNTS = [2, 3, 4, 5, 6] as const;
/** Layout picture tiles: two to a row in the popup, sideways like the table. */
const LAYOUT_TILE_WIDTH = 96;
const LAYOUT_PREVIEW_HEIGHT = 52;

export function NewGamePopup({
  visible,
  onClose,
  onStart,
  initialPlayerCount = 4,
}: {
  visible: boolean;
  onClose: () => void;
  onStart: (playerCount: number) => void;
  initialPlayerCount?: number;
}) {
  const [count, setCount] = useState(initialPlayerCount);
  // Opening again starts from the count it was opened with.
  const [openedWith, setOpenedWith] = useState({ visible, initialPlayerCount });
  if (openedWith.visible !== visible || openedWith.initialPlayerCount !== initialPlayerCount) {
    setOpenedWith({ visible, initialPlayerCount });
    if (visible) setCount(initialPlayerCount);
  }
  const style = useSettings((s) => layoutStyleFor(s, count));
  const speedCount = useSettings((s) => s.longPressSpeedCount);
  const step = useSettings((s) => s.longPressStep);
  const distractionFree = useSettings((s) => s.distractionFree);

  return (
    <Popup visible={visible} onClose={onClose}>
      <Text maxFontSizeMultiplier={maxFontScale} style={[type.cardTitle, styles.title]}>
        New Game
      </Text>

      <Section title="Players">
        {PLAYER_COUNTS.map((n) => (
          <Chip key={n} label={String(n)} selected={n === count} onPress={() => setCount(n)} />
        ))}
      </Section>

      <Section title="Table layout">
        {supportedLayoutStyles(count).map((s) => (
          <LayoutTile
            key={s}
            style={s}
            playerCount={count}
            selected={s === style}
            onPress={() =>
              updateSettingsNow(layoutStylePatch(settingsStore.getState().settings, count, s))
            }
          />
        ))}
      </Section>

      <Section title="Touch and hold">
        <Chip
          label="Speed"
          selected={speedCount}
          onPress={() => updateSettingsNow({ longPressSpeedCount: true })}
        />
        {LONG_PRESS_STEPS.map((n) => (
          <Chip
            key={n}
            label={String(n)}
            accessibilityLabel={`Jump by ${n}`}
            selected={!speedCount && step === n}
            onPress={() => updateSettingsNow({ longPressSpeedCount: false, longPressStep: n })}
          />
        ))}
      </Section>

      <Section title="Distraction free">
        <Chip
          label="Off"
          selected={!distractionFree}
          onPress={() => updateSettingsNow({ distractionFree: false })}
        />
        <Chip
          label="On"
          selected={distractionFree}
          onPress={() => updateSettingsNow({ distractionFree: true })}
        />
      </Section>

      <PrimaryButton label="Start" onPress={() => onStart(count)} />
    </Popup>
  );
}

/** A layout choice: a small picture of the table with the style name under it. */
function LayoutTile({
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
      onPress={() => {
        tapFeedback();
        onPress();
      }}
      style={({ pressed }) => [
        styles.tile,
        selected && styles.tileSelected,
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.tilePreview}>
        <LayoutPreview style={style} playerCount={playerCount} selected={selected} />
      </View>
      <Text
        maxFontSizeMultiplier={maxFontScale}
        numberOfLines={1}
        style={[type.caption, selected ? styles.tileLabelSelected : styles.tileLabel]}
      >
        {info.title}
      </Text>
    </Pressable>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text maxFontSizeMultiplier={maxFontScale} style={[type.caption, styles.sectionTitle]}>
        {title}
      </Text>
      <View style={styles.chips}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { color: color.text.primary, textAlign: 'center' },
  section: { gap: space.xs },
  sectionTitle: { color: color.text.secondary },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s },
  tile: {
    width: LAYOUT_TILE_WIDTH,
    padding: space.s,
    gap: space.xs,
    borderRadius: radius.medium,
    borderCurve: 'continuous',
    borderWidth: stroke.hairline,
    borderColor: color.line.standard,
    alignItems: 'center',
  },
  tileSelected: { borderWidth: stroke.selected, borderColor: color.line.strong },
  pressed: { opacity: opacity.pressed },
  tilePreview: { alignSelf: 'stretch', height: LAYOUT_PREVIEW_HEIGHT },
  tileLabel: { color: color.text.secondary },
  tileLabelSelected: { color: color.text.primary },
});
