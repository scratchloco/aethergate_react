import { router } from 'expo-router';

import { Row, SectionFooter, SettingsSection } from '../../src/ui/components';
import { SettingsPage } from '../../src/ui/settings/SettingsPage';

/** Settings > Pod People. Port of `SettingsPeoplePodsView.swift`. */
export default function PodPeopleSettings() {
  return (
    <SettingsPage title="Pod People">
      <SettingsSection title="Pod People">
        <Row
          title="Player Manager"
          accessibilityHint="Saved player profiles, colors, and favorite commanders."
          onPress={() => router.push('/settings/players')}
        />
        <Row
          title="Pod Manager"
          accessibilityHint="Named groups of players and seat order."
          onPress={() => router.push('/settings/pods')}
        />
        <Row
          title="Game stats"
          accessibilityHint="Review completed matches and career stats on this device."
          onPress={() => router.push('/history')}
        />
      </SettingsSection>
      <SectionFooter text="Editing a profile does not change games already in progress." />
    </SettingsPage>
  );
}
