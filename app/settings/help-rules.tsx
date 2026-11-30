import { SettingsSection, SubsectionDivider } from '../../src/ui/components';
import { HelpBullet, HelpTopic } from '../../src/ui/settings/Help';
import { useVoiceText } from '../../src/state';
import { SettingsPage } from '../../src/ui/settings/SettingsPage';

/** Help > Rules. Port of `HelpRulesView.swift`. */
export default function HelpRules() {
  const t = useVoiceText();
  return (
    <SettingsPage title="Rules">
      <SettingsSection title="Rules">
        <HelpTopic title="Elimination">
          <HelpBullet
            emphasis="Commander damage"
            text="21+ from a single opponent eliminates that player. Partner commanders track separately."
          />
          <HelpBullet emphasis="Toxic / poison" text="10+ eliminates that player." />
        </HelpTopic>
        <SubsectionDivider />
        <HelpTopic title="Confirmations">
          <HelpBullet emphasis="Life at 0:" text={t.helpRulesLifeAtZero} />
          <HelpBullet
            emphasis="Commander 21+ and toxic 10+"
            text="always require Did you Die?, regardless of auto-death."
          />
        </HelpTopic>
      </SettingsSection>
    </SettingsPage>
  );
}
