import Constants from 'expo-constants';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { supportedLayoutStyles, TABLE_LAYOUT_INFO, type TableLayoutStyle } from '../src/rules';
import {
  launchOptions,
  layoutStyleFor,
  layoutStylePatch,
  LONG_PRESS_STEPS,
  resumeSavedGame,
  settingsStore,
  startNewGame,
  updateSettingsNow,
  useSettings,
  type LaunchOptions,
} from '../src/state';
import { Badge, Card, Chip, Popup, PrimaryButton, SecondaryButton } from '../src/ui/components';
import { tapFeedback } from '../src/ui/feedback';
import { LayoutPreview } from '../src/ui/play/LayoutPreview';
import { color, layout, maxFontScale, opacity, radius, space, stroke, type } from '../src/ui/theme';

const version = Constants.expoConfig?.version ?? '0.1.0';
const isBeta = version.startsWith('0.');
const PLAYER_COUNTS = [2, 3, 4, 5, 6] as const;
/** Layout picture tiles: two to a row in the popup, sideways like the table. */
const LAYOUT_TILE_WIDTH = 96;
const LAYOUT_PREVIEW_HEIGHT = 52;

/**
 * Launch screen. Until the real launch screen and New Game Setup arrive (blueprint step 8),
 * New Game opens a short "try the table" setup: players, table layout, hold style and
 * distraction free.
 */
export default function LaunchScreen() {
  const [setupOpen, setSetupOpen] = useState(false);
  const [options, setOptions] = useState<LaunchOptions>({});

  useFocusEffect(
    useCallback(() => {
      setOptions(launchOptions());
    }, []),
  );

  const saved = options.savedGame;

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.page}>
        <View style={styles.hero}>
          <Image
            source={require('../assets/images/logo.png')}
            style={styles.logo}
            contentFit="contain"
            accessibilityLabel="AetherGate logo"
          />
          <Text maxFontSizeMultiplier={maxFontScale} style={[type.display, styles.title]}>
            AetherGate
          </Text>
          <Text maxFontSizeMultiplier={maxFontScale} style={[type.body, styles.subtitle]}>
            Commander life tracker
          </Text>
          {isBeta ? <Badge label="Beta" /> : null}
        </View>

        <Card
          hero
          title="Try the table"
          subtitle="Tap and hold to change life. Swipe sideways for commander damage taken, down for damage dealt, up for seat options (toxic, resign). The full menu comes next."
        />

        <View style={styles.actions}>
          <PrimaryButton label="New Game" onPress={() => setSetupOpen(true)} />
          {saved ? (
            <SecondaryButton
              label="Resume Game"
              accessibilityHint={`Continues the saved game with ${saved.playerNames.join(', ')}`}
              onPress={() => {
                if (resumeSavedGame()) router.push('/play');
                else setOptions(launchOptions());
              }}
            />
          ) : null}
          <SecondaryButton
            label="Style guide"
            accessibilityHint="Shows the colors, text and buttons the app uses"
            onPress={() => router.push('/style')}
          />
        </View>

        <Text maxFontSizeMultiplier={maxFontScale} style={[type.caption, styles.footer]}>
          Version {version}
        </Text>
      </ScrollView>

      <TrySetup
        visible={setupOpen}
        onClose={() => setSetupOpen(false)}
        onStart={(playerCount) => {
          setSetupOpen(false);
          startNewGame({ playerCount });
          router.push('/play');
        }}
      />
    </SafeAreaView>
  );
}

function TrySetup({
  visible,
  onClose,
  onStart,
}: {
  visible: boolean;
  onClose: () => void;
  onStart: (playerCount: number) => void;
}) {
  const [count, setCount] = useState(4);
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
  safe: { flex: 1, backgroundColor: color.field },
  page: {
    flexGrow: 1,
    justifyContent: 'center',
    gap: space.xl,
    padding: space.page,
    width: '100%',
    maxWidth: layout.contentMaxWidth,
    alignSelf: 'center',
  },
  hero: { alignItems: 'center', gap: space.s },
  logo: { width: '100%', height: layout.logoHero },
  title: { color: color.text.primary, textAlign: 'center' },
  subtitle: { color: color.text.secondary, textAlign: 'center' },
  actions: { gap: space.m },
  footer: { color: color.text.tertiary, textAlign: 'center' },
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
