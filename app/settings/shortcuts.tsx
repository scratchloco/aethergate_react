import { StyleSheet, Text, View } from 'react-native';

import {
  COUNTDOWN_OPTIONS_SECONDS,
  countdownOptionLabel,
  nearestCountdownOption,
} from '../../src/rules';
import { SHAKE_DICE_SIDES, updateSettingsNow, useSettings } from '../../src/state';
import { Chip, SectionFooter, SettingsSection, Toggle } from '../../src/ui/components';
import { SettingsPage } from '../../src/ui/settings/SettingsPage';
import { color, maxFontScale, opacity, space, type } from '../../src/ui/theme';

/** Settings > Play shortcuts. Port of `SettingsPlayShortcutsView.swift`. */
export default function PlayShortcutsSettings() {
  const s = useSettings((x) => x);
  const wheelOn = s.hubWheelLongPressEnabled;
  const timerEnabled = wheelOn && s.hubWheelShowCountdown;
  const timerSelected = nearestCountdownOption(s.hubWheelCountdownSeconds);

  return (
    <SettingsPage title="Play shortcuts">
      <SettingsSection title="Dice">
        <Toggle
          label="Shake to roll dice"
          value={s.shakeDiceEnabled}
          hint="Shake your phone during a game to open an animated dice roll."
          onChange={(on) => updateSettingsNow({ shakeDiceEnabled: on })}
        />
        <View style={styles.group}>
          <Text
            maxFontSizeMultiplier={maxFontScale}
            style={[type.rowTitle, styles.primary, !s.shakeDiceEnabled && styles.dim]}
          >
            Default die
          </Text>
          <View style={styles.chips}>
            {SHAKE_DICE_SIDES.map((sides) => (
              <Chip
                key={sides}
                label={`d${sides}`}
                accessibilityLabel={`Default die d${sides}`}
                fill
                disabled={!s.shakeDiceEnabled}
                selected={s.shakeDiceSides === sides}
                onPress={() => updateSettingsNow({ shakeDiceSides: sides })}
              />
            ))}
          </View>
        </View>
      </SettingsSection>

      <SettingsSection title="Shortcut wheel">
        <Toggle
          label="Long-press game menu"
          value={wheelOn}
          hint="During play, long-press the center button for a shortcut wheel when at least one action below is on."
          onChange={(on) => updateSettingsNow({ hubWheelLongPressEnabled: on })}
        />
        <Toggle
          label="Dice roll"
          value={s.hubWheelShowDice}
          disabled={!wheelOn}
          hint="Uses your default die from above. Works even if shake to roll is off."
          onChange={(on) => updateSettingsNow({ hubWheelShowDice: on })}
        />
        <Toggle
          label="Pace quip"
          value={s.hubWheelShowPaceMessage}
          disabled={!wheelOn}
          onChange={(on) => updateSettingsNow({ hubWheelShowPaceMessage: on })}
        />
        <Toggle
          label="Rematch"
          value={s.hubWheelShowResetLife}
          disabled={!wheelOn}
          hint="Restart the current table at starting life and clear commander damage and poison counters."
          onChange={(on) => updateSettingsNow({ hubWheelShowResetLife: on })}
        />
        <Toggle
          label="Countdown timer"
          value={s.hubWheelShowCountdown}
          disabled={!wheelOn}
          onChange={(on) => updateSettingsNow({ hubWheelShowCountdown: on })}
        />
        <Toggle
          label="Go first"
          value={s.hubWheelShowStartingPlayer}
          disabled={!wheelOn}
          hint="Elimination roulette to pick who goes first. Ceremonial only, it does not change life totals."
          onChange={(on) => updateSettingsNow({ hubWheelShowStartingPlayer: on })}
        />
        <View style={styles.group}>
          <Text
            maxFontSizeMultiplier={maxFontScale}
            style={[type.rowTitle, styles.primary, !timerEnabled && styles.dim]}
          >
            Timer length
          </Text>
          <View style={styles.wrap}>
            {COUNTDOWN_OPTIONS_SECONDS.map((seconds) => (
              <View key={seconds} style={styles.third}>
                <Chip
                  label={countdownOptionLabel(seconds)}
                  accessibilityLabel={`Timer length ${countdownOptionLabel(seconds)}`}
                  fill
                  disabled={!timerEnabled}
                  selected={timerSelected === seconds}
                  onPress={() => updateSettingsNow({ hubWheelCountdownSeconds: seconds })}
                />
              </View>
            ))}
          </View>
        </View>
      </SettingsSection>

      <SectionFooter text="Long-press the center button during play. Not available while applying commander damage or poison changes." />
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  group: { gap: space.s },
  chips: { flexDirection: 'row', gap: space.s },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s },
  // Three timer chips per row; the gaps take the rest.
  third: { flexBasis: '30%', flexGrow: 1, flexDirection: 'row' },
  primary: { color: color.text.primary },
  dim: { opacity: opacity.disabled },
});
