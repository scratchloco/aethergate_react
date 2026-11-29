import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { nextLaunchLogoLine } from '../src/rules';
import {
  launchLogoSecretLines,
  launchOptions,
  resumeSavedGame,
  savedPods,
  startFromPod,
  startFromSetup,
  useQuipPool,
  type LaunchOptions,
} from '../src/state';
import { ActionCard } from '../src/ui/components';
import { longPressFeedback } from '../src/ui/feedback';
import { NewGameSetup } from '../src/ui/setup/NewGameSetup';
import { SelectPodSheet } from '../src/ui/setup/SelectPodSheet';
import { color, layout, maxFontScale, space, type } from '../src/ui/theme';

/** Swift: long-press the logo for 0.45 s to show the next hidden line. */
const LOGO_HOLD_MS = 450;

type Launch = LaunchOptions & { hasPods: boolean };

function readLaunch(): Launch {
  return { ...launchOptions(), hasPods: savedPods().length > 0 };
}

/**
 * Launch screen. Port of `SessionLaunchView.swift`: logo (hold it for hidden lines), title,
 * welcome text, then Resume Game, Play last pod, New Game, Quickstart from Pod and Settings.
 * Resume Game puts the saved table back exactly (blueprint decision 5); Play last pod keeps
 * the Swift app's old "fresh game with the last pod" behavior.
 */
export default function LaunchScreen() {
  const [launch, setLaunch] = useState<Launch>(readLaunch);
  const [setupOpen, setSetupOpen] = useState(false);
  const [podsOpen, setPodsOpen] = useState(false);
  const [error, setError] = useState<string>();
  const [secretIndex, setSecretIndex] = useState<number>();
  // The secret editor (Settings > Quips) sets the order and which lines are on.
  const secretPool = useQuipPool('launchLogo');
  const secretLines = useMemo(() => launchLogoSecretLines(secretPool), [secretPool]);

  useFocusEffect(
    useCallback(() => {
      setLaunch(readLaunch());
    }, []),
  );

  const startPod = (podId: string) => {
    const problem = startFromPod(podId);
    if (problem) {
      setError(problem);
      setLaunch(readLaunch());
      return;
    }
    setError(undefined);
    router.push('/play');
  };

  const saved = launch.savedGame;
  const lastPod = launch.lastPod;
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
                if (resumeSavedGame()) {
                  setError(undefined);
                  router.push('/play');
                } else {
                  setLaunch(readLaunch());
                }
              }}
            />
          ) : null}
          {lastPod ? (
            <ActionCard
              icon="playPod"
              title="Play last pod"
              subtitle={`Start a fresh game with ${lastPod.name}`}
              accessibilityLabel={`Play last pod. Starts a fresh game with ${lastPod.name}.`}
              onPress={() => startPod(lastPod.id)}
            />
          ) : null}
          <ActionCard
            icon="newGame"
            title="New Game"
            subtitle="Configure seats on the next screen."
            onPress={() => {
              setError(undefined);
              setSetupOpen(true);
            }}
          />
          {launch.hasPods ? (
            <ActionCard
              icon="pod"
              title="Quickstart from Pod"
              subtitle="Select pod on the next screen."
              accessibilityLabel="Quickstart from Pod. Opens pod selection."
              onPress={() => setPodsOpen(true)}
            />
          ) : (
            <ActionCard
              icon="podEmpty"
              title="Quickstart from Pod"
              subtitle="Select pod on the next screen."
              accessibilityLabel="Quickstart from Pod. Unavailable until you create a saved pod."
              disabled
              onPress={() => {}}
            />
          )}
          <ActionCard
            icon="settings"
            title="Settings"
            subtitle="Adjust app preferences and managers."
            accessibilityLabel="Settings. Open app preferences."
            onPress={() => router.push('/settings')}
          />
        </View>

        {error ? (
          <Text
            accessibilityRole="alert"
            maxFontSizeMultiplier={maxFontScale}
            style={[type.caption, styles.text]}
          >
            {error}
          </Text>
        ) : null}
      </ScrollView>

      <NewGameSetup
        visible={setupOpen}
        onClose={() => setSetupOpen(false)}
        onStart={(setup) => {
          setSetupOpen(false);
          startFromSetup(setup);
          router.push('/play');
        }}
      />
      <SelectPodSheet
        visible={podsOpen}
        onClose={() => {
          setPodsOpen(false);
          setLaunch(readLaunch());
        }}
        onPick={(pod) => {
          setPodsOpen(false);
          startPod(pod.id);
        }}
      />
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
