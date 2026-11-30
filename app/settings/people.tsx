import { router } from 'expo-router';

import { useVoiceText } from '../../src/state';
import { Row, SectionFooter, SettingsSection } from '../../src/ui/components';
import { SettingsPage } from '../../src/ui/settings/SettingsPage';

/** Settings > Pod People. Port of `SettingsPeoplePodsView.swift`. Game History moved to the Settings hub (step 13). */
export default function PodPeopleSettings() {
  const t = useVoiceText();
  return (
    <SettingsPage title="Pod People">
      <SettingsSection title="Pod People">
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
      </SettingsSection>
      <SectionFooter text={t.peopleFooter} />
    </SettingsPage>
  );
}
