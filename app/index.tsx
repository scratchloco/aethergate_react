import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { nextLaunchLogoLine } from '../src/rules';
import { sessionLaunchAction } from '../src/services/telemetry';
import {
  launchLogoSecretLines,
  launchOptions,
  resumeSavedGame,
  useQuipPool,
  type LaunchOptions,
} from '../src/state';
import { ActionCard } from '../src/ui/components';
import { longPressFeedback } from '../src/ui/feedback';
import { color, layout, maxFontScale, space, type } from '../src/ui/theme';

/** Swift: long-press the logo for 0.45 s to show the next hidden line. */
const LOGO_HOLD_MS = 450;

/**
 * Launch screen. Port of `SessionLaunchView.swift`: logo (hold it for hidden lines), title,
 * welcome text, then Resume Game, New Game and Settings. Resume Game puts the saved table
 * back exactly (blueprint decision 5). Quickstart from Pod lives in New Game Setup and Play
 * last pod is gone (step 13).
 */
export default function LaunchScreen() {
  const [launch, setLaunch] = useState<LaunchOptions>(launchOptions);
  const [secretIndex, setSecretIndex] = useState<number>();
  // The secret editor (Settings > Quips) sets the order and which lines are on.
  const secretPool = useQuipPool('launchLogo');
  const secretLines = useMemo(() => launchLogoSecretLines(secretPool), [secretPool]);

  useFocusEffect(
    useCallback(() => {
      setLaunch(launchOptions());
    }, []),
  );

  const saved = launch.savedGame;
  const secret = secretIndex === undefined ? undefined : secretLines[secretIndex];

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.page}>
        <View style={styles.hero}>
          <Pressable
            accessibilityLabel="AetherGate logo"
            accessibilityRole="image"
            delayLongPress={LOGO_HOLD_MS}
            onLongPress={() => {
              longPressFeedback();
              setSecretIndex((i) => nextLaunchLogoLine(i, secretLines.length));
            }}
            style={styles.logoHit}
          >
            <Image
              source={require('../assets/images/logo.png')}
              style={styles.logo}
              contentFit="contain"
              accessible={false}
            />
          </Pressable>
          <Text
            accessibilityRole="header"
            maxFontSizeMultiplier={maxFontScale}
            style={[type.largeTitle, styles.title]}
          >
            AetherGate
          </Text>
        </View>

        <Text maxFontSizeMultiplier={maxFontScale} style={[type.body, styles.text]}>
          Welcome to my kick-ass, life counting, app-thingy! Its a work in progress with plenty of
          bugs. Have fun giving it a try.
        </Text>
        {secret ? (
          <Text
            accessibilityLiveRegion="polite"
            maxFontSizeMultiplier={maxFontScale}
            style={[type.body, styles.text]}
          >
            {secret}
          </Text>
        ) : null}

        <View style={styles.cards}>
          {saved ? (
            <ActionCard
              icon="resume"
              title="Resume Game"
              subtitle="Continue from your past game session"
              accessibilityLabel={`Resume Game. Continues your saved game with ${saved.playerNames.join(', ')}.`}
              onPress={() => {
                if (resumeSavedGame()) router.push('/play');
                else setLaunch(launchOptions());
              }}
            />
          ) : null}
          <ActionCard
            icon="newGame"
            title="New Game"
            subtitle="Set up seats, or quickstart from a pod."
            onPress={() => router.push('/new-game')}
          />
          <ActionCard
            icon="settings"
            title="Settings"
            subtitle="Adjust app preferences and managers."
            accessibilityLabel="Settings. Open app preferences."
            onPress={() => {
              sessionLaunchAction('settings');
              router.push('/settings');
            }}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: color.field },
  page: {
    gap: space.xl,
    padding: space.xl,
    width: '100%',
    maxWidth: layout.contentMaxWidth,
    alignSelf: 'center',
  },
  hero: { alignItems: 'center', gap: space.l },
  logoHit: { width: '100%', alignItems: 'center' },
  logo: { width: '100%', height: layout.logoHero },
  title: { color: color.text.primary, textAlign: 'center' },
  text: { color: color.text.primary },
  cards: { gap: space.m },
});
