import { router } from 'expo-router';

import { Row, SectionFooter, SettingsSection } from '../../src/ui/components';
import { SettingsPage } from '../../src/ui/settings/SettingsPage';

/** Settings > People and Pods. Port of `SettingsPeoplePodsView.swift`. Game History lives here again (step 15.5, Casper). */
export default function PodPeopleSettings() {
  return (
    <SettingsPage title="People and Pods">
      <SettingsSection title="People and Pods">
        <Row
          title="Player Manager"
          accessibilityHint="Saved player profiles, colors, and stats."
          onPress={() => router.push('/settings/players')}
        />
        <Row
          title="Pod Manager"
          accessibilityHint="Named groups of players and seat order."
          onPress={() => router.push('/settings/pods')}
        />
        <Row
          title="Game History"
          accessibilityHint="Finished games and who won them."
          onPress={() => router.push('/settings/history')}
        />
      </SettingsSection>
      <SectionFooter text="Editing a profile does not change games already in progress." />
    </SettingsPage>
  );
}
