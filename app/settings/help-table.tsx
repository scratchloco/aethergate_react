import { SettingsSection, SubsectionDivider } from '../../src/ui/components';
import { HelpBullet, HelpTopic } from '../../src/ui/settings/Help';
import { useVoiceText } from '../../src/state';
import { SettingsPage } from '../../src/ui/settings/SettingsPage';

/** Help > At the table. Port of `HelpAtTableView.swift`, plus the life log. */
export default function HelpAtTable() {
  const t = useVoiceText();
  return (
    <SettingsPage title="At the table">
      <SettingsSection title="At the table">
        <HelpTopic title="Life totals">
          <HelpBullet emphasis="Tap" text="a seat's left or right half to change life by 1." />
          <HelpBullet
            emphasis="Touch and hold"
            text="a half to keep counting, faster the longer you hold. To jump by 5, 10 or 20 instead, go to Settings > General."
          />
          <HelpBullet emphasis="Underlined 6 and 9:" text={t.helpTableUnderline} />
          <HelpBullet emphasis="Life log:" text={t.helpTableLifeLog} />
        </HelpTopic>
        <SubsectionDivider />
        <HelpTopic title="Seat modes">
          <HelpBullet
            emphasis="Swipe left or right"
            text="to edit commander damage taken by that player from each opponent."
          />
          <HelpBullet
            emphasis="Swipe down"
            text="to see and edit commander damage that player has dealt to everyone else. Swipe back up to return."
          />
          <HelpBullet
            emphasis="While editing commander or toxic,"
            text="tap the center checkmark to apply your changes."
          />
          <HelpBullet emphasis="Swipe up" text={t.helpTableSwipeUp} />
        </HelpTopic>
        <SubsectionDivider />
        <HelpTopic title="Center menu">
          <HelpBullet
            emphasis="Tap"
            text="the center button for the game menu (Restart Game, New Game, Game History, Life log, Return Home, Settings)."
          />
          <HelpBullet
            emphasis="Restart, Rematch, New Game or Return Home mid-game:"
            text="pick who won, call it a draw, or skip. A winner or draw is saved to Game History and player stats."
          />
          <HelpBullet emphasis="Long-press" text={t.helpTableLongPress} />
          <HelpBullet
            emphasis="Go first:"
            text="elimination roulette on the shortcut wheel picks who goes first. Ceremonial only; life totals stay unchanged."
          />
        </HelpTopic>
        <SubsectionDivider />
        <HelpTopic title="Seat order">
          <HelpBullet
            emphasis="Long-press"
            text="a reorder handle and drag to another seat to swap positions."
          />
        </HelpTopic>
      </SettingsSection>
    </SettingsPage>
  );
}
