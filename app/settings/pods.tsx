import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { podSeatCaption, savedPods, useVoiceText } from '../../src/state';
import { Row } from '../../src/ui/components';
import { SettingsPage } from '../../src/ui/settings/SettingsPage';
import { color, maxFontScale, space, type } from '../../src/ui/theme';

/**
 * Pod Manager: every saved pod ("Name", "N seats"); + adds one. Port of `PodEditorView` in
 * `ProfilePodEditors.swift`. Delete is in the pod editor (Swift: swipe to delete).
 */
export default function PodManager() {
  const [pods, setPods] = useState(savedPods);
  const t = useVoiceText();
  useFocusEffect(useCallback(() => setPods(savedPods()), []));

  return (
    <SettingsPage
      title="Pod Manager"
      action={{ label: 'Add pod', icon: 'plus', onPress: () => router.push('/settings/pod') }}
    >
      <View style={styles.list}>
        <Text
          accessibilityRole="header"
          maxFontSizeMultiplier={maxFontScale}
          style={[type.badge, styles.secondary]}
        >
          Saved pods
        </Text>
        {pods.map((pod) => (
          <Row
            key={pod.id}
            title={pod.name}
            subtitle={podSeatCaption(pod)}
            onPress={() => router.push(`/settings/pod?id=${encodeURIComponent(pod.id)}`)}
          />
        ))}
        {pods.length === 0 ? (
          <Text maxFontSizeMultiplier={maxFontScale} style={[type.body, styles.secondary]}>
            {t.podManagerEmpty}
          </Text>
        ) : null}
      </View>
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  list: { gap: space.s },
  secondary: { color: color.text.secondary },
});
