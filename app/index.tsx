import Constants from 'expo-constants';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Badge, Card, Popup, PrimaryButton, SecondaryButton } from '../src/ui/components';
import { color, layout, maxFontScale, space, type } from '../src/ui/theme';

const version = Constants.expoConfig?.version ?? '0.1.0';
const isBeta = version.startsWith('0.');

/** Launch screen. For now a starter that proves the app, theme and navigation work. */
export default function LaunchScreen() {
  const [showComingSoon, setShowComingSoon] = useState(false);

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
          title="The new app is running"
          subtitle="This is the starting point of the iPhone and Android rebuild. Game screens arrive in the next steps."
        />

        <View style={styles.actions}>
          <PrimaryButton label="New Game" onPress={() => setShowComingSoon(true)} />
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

      <Popup visible={showComingSoon} onClose={() => setShowComingSoon(false)}>
        <Text maxFontSizeMultiplier={maxFontScale} style={[type.cardTitle, styles.title]}>
          Coming soon
        </Text>
        <Text maxFontSizeMultiplier={maxFontScale} style={[type.body, styles.subtitle]}>
          The play table is built in a later step of the rebuild.
        </Text>
        <SecondaryButton label="OK" onPress={() => setShowComingSoon(false)} />
      </Popup>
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
