import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type HostInstance } from 'react-native';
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
import { registerLaunchLogo, useLogoLanded, type Rect } from '../src/ui/launch/splashHandoff';
import { longPressFeedback } from '../src/ui/feedback';
import { color, layout, maxFontScale, space, type } from '../src/ui/theme';

/** Swift: long-press the logo for 0.45 s to show the next hidden line. */
const LOGO_HOLD_MS = 450;

/**
 * Launch screen. Port of `SessionLaunchView.swift`: logo (hold it for hidden lines), title,
 * then Resume Game, New Game and Settings (step 15.5 removed the welcome text). Resume Game
 * puts the saved table back exactly (blueprint decision 5). Quickstart from Pod lives in New Game Setup and Play
 * last pod is gone (step 13).
 */
export default function LaunchScreen() {
  const [launch, setLaunch] = useState<LaunchOptions>(launchOptions);
  const [secretIndex, setSecretIndex] = useState<number>();
  // The secret editor (Settings > Quips) sets the order and which lines are on.
  const secretPool = useQuipPool('launchLogo');
  const secretLines = useMemo(() => launchLogoSecretLines(secretPool), [secretPool]);
  // At app start the splash logo flies onto this one; it stays hidden until it lands.
  const logoLanded = useLogoLanded();
  const logoRef = useRef<HostInstance>(null);
  useEffect(() => {
    if (logoLanded) return;
    return registerLaunchLogo(
      () =>
        new Promise<Rect | undefined>((resolve) => {
          const logo = logoRef.current;
          if (!logo) resolve(undefined);
          else logo.measureInWindow((x, y, width, height) => resolve({ x, y, width, height }));
        }),
    );
  }, [logoLanded]);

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
            ref={logoRef}
          >
            <Image
              source={require('../assets/images/logo.png')}
              style={[styles.logo, !logoLanded && styles.hidden]}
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
            subtitle="Create a fresh game or select a Pod"
            onPress={() => router.push('/new-game')}
          />
          <ActionCard
            icon="settings"
            title="Settings"
            subtitle="Adjust app preferences and behavior"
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
  hidden: { opacity: 0 },
  title: { color: color.text.primary, textAlign: 'center' },
  text: { color: color.text.primary },
  cards: { gap: space.m },
});
