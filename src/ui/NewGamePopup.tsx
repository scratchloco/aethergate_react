/**
 * New Game popup: players, table layout, hold style and distraction free. A stand-in until
 * the real New Game Setup arrives (blueprint step 8). Opens from the launch screen and from
 * the table's Menu (with the current player count).
 */
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useState } from 'react';

import { TABLE_LAYOUT_INFO } from '../rules';
import { layoutStyleFor, LONG_PRESS_STEPS, updateSettingsNow, useSettings } from '../state';
import { Chip, Icon, Popup, PrimaryButton } from './components';
import { tapFeedback } from './feedback';
import { TableLayoutPicker } from './TableLayoutPicker';
import { color, maxFontScale, opacity, radius, space, stroke, type } from './theme';

const PLAYER_COUNTS = [2, 3, 4, 5, 6] as const;
const CHEVRON_SIZE = 14;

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
  const [pickingLayout, setPickingLayout] = useState(false);
  // Opening again starts from the count it was opened with.
  const [openedWith, setOpenedWith] = useState({ visible, initialPlayerCount });
  if (openedWith.visible !== visible || openedWith.initialPlayerCount !== initialPlayerCount) {
    setOpenedWith({ visible, initialPlayerCount });
    if (visible) setCount(initialPlayerCount);
    setPickingLayout(false);
  }
  const style = useSettings((s) => layoutStyleFor(s, count));
  const speedCount = useSettings((s) => s.longPressSpeedCount);
  const step = useSettings((s) => s.longPressStep);
  const distractionFree = useSettings((s) => s.distractionFree);

  if (pickingLayout) {
    return (
      <Popup visible={visible} onClose={() => setPickingLayout(false)}>
        <TableLayoutPicker playerCount={count} onDone={() => setPickingLayout(false)} />
      </Popup>
    );
  }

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
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Table layout, ${count} players: ${TABLE_LAYOUT_INFO[style].title}`}
          accessibilityHint="Choose how seats are arranged for this player count."
          onPress={() => {
            tapFeedback();
            setPickingLayout(true);
          }}
          style={({ pressed }) => [styles.layoutRow, pressed && styles.pressed]}
        >
          <Text
            maxFontSizeMultiplier={maxFontScale}
            numberOfLines={1}
            style={[type.rowTitle, styles.layoutRowText]}
          >
            {count} players: {TABLE_LAYOUT_INFO[style].title}
          </Text>
          <Icon name="chevron" size={CHEVRON_SIZE} color={color.text.secondary} />
        </Pressable>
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
  layoutRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.s,
    paddingVertical: space.m,
    paddingHorizontal: space.l,
    borderRadius: radius.medium,
    borderCurve: 'continuous',
    borderWidth: stroke.hairline,
    borderColor: color.line.standard,
  },
  layoutRowText: { flex: 1, color: color.text.primary },
  pressed: { opacity: opacity.pressed },
});
