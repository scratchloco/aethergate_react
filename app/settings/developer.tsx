import { router } from 'expo-router';

import { updateSettingsNow, useSettings } from '../../src/state';
import { Row, SettingsSection, Toggle } from '../../src/ui/components';
import { SettingsPage } from '../../src/ui/settings/SettingsPage';

/**
 * Settings > Developer Settings. Only listed once Dev Mode is on (tap the version 5 times).
 * Holds internal tools such as the style guide. Turning Dev Mode off hides it again.
 */
export default function DeveloperSettings() {
  const devMode = useSettings((s) => s.devModeEnabled);
  return (
    <SettingsPage title="Developer Settings">
      <SettingsSection title="Internal">
        <Row
          title="Style guide"
          subtitle="The colors, text and buttons the app uses."
          onPress={() => router.push('/settings/style')}
        />
      </SettingsSection>
      <SettingsSection
        title="Dev Mode"
        footer="Tapping the version number in Settings 5 times also turns it on or off."
      >
        <Toggle
          label="Developer mode"
          value={devMode}
          hint="Turning this off hides Developer Settings."
          onChange={(on) => {
            updateSettingsNow({ devModeEnabled: on });
            if (!on) router.back();
          }}
        />
      </SettingsSection>
    </SettingsPage>
  );
}
