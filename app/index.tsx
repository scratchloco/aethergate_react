import Constants from 'expo-constants';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { launchOptions, resumeSavedGame, startNewGame, type LaunchOptions } from '../src/state';
import { Badge, Card, PrimaryButton, SecondaryButton } from '../src/ui/components';
import { NewGamePopup } from '../src/ui/NewGamePopup';
import { color, layout, maxFontScale, space, type } from '../src/ui/theme';

const version = Constants.expoConfig?.version ?? '0.1.0';
const isBeta = version.startsWith('0.');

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
          subtitle="Tap and hold to change life. Swipe sideways for commander damage taken, down for damage dealt, up for seat options. Tap the middle button for the menu, hold it for shortcuts."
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

      <NewGamePopup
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
});
