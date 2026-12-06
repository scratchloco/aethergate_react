import { router } from 'expo-router';
import { useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { PACE_NUDGE_MINUTES, updateSettingsNow, useSettings } from '../../src/state';
import {
  Row,
  SectionFooter,
  SettingsSection,
  Stepper,
  SubsectionDivider,
  SubsectionTitle,
  Toggle,
} from '../../src/ui/components';
import { longPressFeedback } from '../../src/ui/feedback';
import { SettingsPage } from '../../src/ui/settings/SettingsPage';
import { color, maxFontScale, opacity, space, type } from '../../src/ui/theme';

/** Tapping the title this many times, each within 2 s of the last, opens the secret editor. */
const SECRET_TAPS = 10;
const SECRET_WINDOW_MS = 2000;

/**
 * Settings > Quips. Port of `SettingsQuipsView.swift`, without the Allow NSFW switch
 * (NSFW quips are left out for now).
 */
export default function QuipsSettings() {
  const paceOn = useSettings((s) => s.paceNudgeEnabled);
  const minutes = useSettings((s) => s.paceNudgeMinutes);
  const taps = useRef({ count: 0, deadline: 0 });

  const onTitlePress = () => {
    const now = Date.now();
    if (now > taps.current.deadline) taps.current.count = 0;
    taps.current = { count: taps.current.count + 1, deadline: now + SECRET_WINDOW_MS };
    if (taps.current.count >= SECRET_TAPS) {
      taps.current = { count: 0, deadline: 0 };
      longPressFeedback();
      router.push('/settings/quip-pool?pool=launchLogo');
    }
  };

  return (
    <SettingsPage title="Quips" onTitlePress={onTitlePress}>
      <SettingsSection title="Quips">
        <View style={styles.group}>
          <SubsectionTitle text="Pace" />
          <Toggle
            label="Pace reminders"
            value={paceOn}
            hint="Full-screen quip if nobody takes life, commander, or poison damage for a while. Double-tap to dismiss."
            onChange={(on) => updateSettingsNow({ paceNudgeEnabled: on })}
          />
          <View style={styles.group}>
            <Text
              maxFontSizeMultiplier={maxFontScale}
              style={[type.body, styles.primary, !paceOn && styles.dim]}
            >
              Idle time before reminder
            </Text>
            <Stepper
              label="Idle time before reminder"
              value={minutes}
              min={PACE_NUDGE_MINUTES.min}
              max={PACE_NUDGE_MINUTES.max}
              format={(n) => `${n} min`}
              disabled={!paceOn}
              onChange={(n) => updateSettingsNow({ paceNudgeMinutes: n })}
            />
          </View>
          <Row
            title="Edit pace quips"
            disabled={!paceOn}
            accessibilityHint="Lines chosen at random for the pace reminder."
            onPress={() => router.push('/settings/quip-pool?pool=pace')}
          />
        </View>

        <SubsectionDivider />
        <View style={styles.group}>
          <SubsectionTitle text="Elimination" />
          <Row
            title="Edit defeat quips"
            accessibilityHint="Lines chosen at random when a player is eliminated."
            onPress={() => router.push('/settings/quip-pool?pool=defeat')}
          />
        </View>

        <SubsectionDivider />
        <View style={styles.group}>
          <SubsectionTitle text="Starting player" />
          <Row
            title="Edit go-last quips"
            accessibilityHint="Lines shown when a seat is eliminated during the go-first roulette."
            onPress={() => router.push('/settings/quip-pool?pool=startingPlayer')}
          />
        </View>

        <SubsectionDivider />
        <View style={styles.group}>
          <SubsectionTitle text="Victory" />
          <Row
            title="Edit victory quips"
            accessibilityHint="Extra line under the winner on the victory screen."
            onPress={() => router.push('/settings/quip-pool?pool=victory')}
          />
        </View>
      </SettingsSection>
      <SectionFooter text="Each list picks a random line. Reset in an editor restores the included lines and keeps your custom ones." />
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  group: { gap: space.m },
  primary: { color: color.text.primary },
  dim: { opacity: opacity.disabled },
});
