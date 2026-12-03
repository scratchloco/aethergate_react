import * as Application from 'expo-application';
import Constants from 'expo-constants';
import { useRef } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, Text } from 'react-native';

import { updateSettingsNow, useSettings } from '../../state';
import { Badge } from '../components';
import { successFeedback } from '../feedback';
import { color, maxFontScale, space, tap, type } from '../theme';
import { countTap, NO_TAPS, togglesDevMode } from './devModeTaps';
import { versionLabel } from './versionLabel';

const { version, build, isBeta } = versionLabel(
  Constants.expoConfig?.version,
  Application.nativeBuildVersion,
);

/**
 * "Beta" pill (while the version starts with 0) and "0.1.0 (1)". Swift `SettingsVersionFooter`.
 * Tapping it 5 times in a row turns Dev Mode on, which shows Developer Settings, or back off
 * again (step 13).
 * No look or sound until it unlocks, so the secret does not give itself away.
 */
export function VersionFooter() {
  const devMode = useSettings((s) => s.devModeEnabled);
  const taps = useRef(NO_TAPS);

  const onPress = () => {
    taps.current = countTap(taps.current, Date.now());
    if (!togglesDevMode(taps.current)) return;
    taps.current = NO_TAPS;
    successFeedback();
    updateSettingsNow({ devModeEnabled: !devMode });
    AccessibilityInfo.announceForAccessibility(
      devMode
        ? 'Developer mode off. Developer Settings hidden.'
        : 'Developer mode on. Developer Settings added.',
    );
  };

  return (
    <Pressable
      onPress={onPress}
      style={styles.footer}
      accessible
      accessibilityLabel={`${isBeta ? 'Beta, version' : 'Version'} ${version}, build ${build}`}
    >
      {isBeta ? <Badge label="Beta" /> : null}
      <Text maxFontSizeMultiplier={maxFontScale} style={[type.caption, styles.text]}>
        {version} ({build})
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    gap: space.s,
    minHeight: tap.minimum,
    paddingHorizontal: space.m,
    marginTop: space.s,
  },
  text: { color: color.text.tertiary },
});
