import { SettingsSection, SubsectionDivider } from '../../src/ui/components';
import { HelpBullet, HelpTopic } from '../../src/ui/settings/Help';
import { SettingsPage } from '../../src/ui/settings/SettingsPage';

/** Help > At the table. Port of `HelpAtTableView.swift`, plus the life log. */
export default function HelpAtTable() {
  return (
    <SettingsPage title="At the table">
      <SettingsSection title="At the table">
        <HelpTopic title="Life totals">
          <HelpBullet emphasis="Tap" text="a seat's left or right half to change life by 1." />
          <HelpBullet
            emphasis="Touch and hold"
            text="a half to keep counting, faster the longer you hold. To jump by 5, 10, 15 or 20 instead, go to Settings > General."
          />
          <HelpBullet
            emphasis="Underlined 6 and 9:"
            text="a life total of 6 or 9 gets a small line underneath so they aren't mixed up across the table."
          />
          <HelpBullet
            emphasis="Life log:"
            text="the center menu lists recent life changes in this game (for example 34 → 29 (-5)), so a mistaken tap is easy to spot and fix."
          />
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
          <HelpBullet
            emphasis="Swipe up"
            text="for a grid of seat options: profile, toxic counters, resign, color, and commanders when a profile is linked."
          />
          <HelpBullet
            emphasis="Commander menu:"
            text="when a profile is linked, choose Add Commander to search Scryfall and save favorites for that player, then apply one to the seat."
          />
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
          <HelpBullet
            emphasis="Long-press"
            text="the center button for the shortcut wheel when enabled (Settings > Play shortcuts: dice, pace, rematch, countdown, go first). The wheel also shows how long this game has run."
          />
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
