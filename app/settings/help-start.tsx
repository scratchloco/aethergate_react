import { SectionFooter, SettingsSection, SubsectionDivider } from '../../src/ui/components';
import { HelpBullet, HelpTopic } from '../../src/ui/settings/Help';
import { SettingsPage } from '../../src/ui/settings/SettingsPage';

/** Help > Start a game. Port of `HelpStartGameView.swift`, updated for Resume Game and Play last pod. */
export default function HelpStartGame() {
  return (
    <SettingsPage title="Start a game">
      <SettingsSection title="Start a game">
        <HelpTopic title="Launch">
          <HelpBullet
            emphasis="Resume Game"
            text="picks up the game you left, exactly where it was."
          />
          <HelpBullet
            emphasis="Play last pod"
            text="starts a fresh game with the pod you used last."
          />
          <HelpBullet
            emphasis="New Game"
            text="pick the player count, starting life, layout, and who sits where before the table opens."
          />
          <HelpBullet
            emphasis="Quickstart from Pod"
            text="pick a saved pod, then start with that group's seating and linked profiles."
          />
        </HelpTopic>
        <SubsectionDivider />
        <HelpTopic title="Saved setup">
          <HelpBullet
            emphasis="People and Pods"
            text="create players and pods in Settings > People and Pods (Player Manager and Pod Manager)."
          />
          <HelpBullet
            emphasis="Quips"
            text="edit defeat, pace, victory, and go-last lines in Settings > Quips."
          />
        </HelpTopic>
      </SettingsSection>
      <SectionFooter text="Match stats are recorded when one player remains. View them in Game History from the game menu." />
    </SettingsPage>
  );
}
