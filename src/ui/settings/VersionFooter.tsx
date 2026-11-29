import Constants from 'expo-constants';
import { StyleSheet, Text, View } from 'react-native';

import { Badge } from '../components';
import { color, maxFontScale, space, type } from '../theme';

const version = Constants.expoConfig?.version ?? '0.1.0';
const build = Constants.expoConfig?.ios?.buildNumber ?? '1';
const isBeta = version.split('.')[0] === '0';

/** "Beta" pill (while the version starts with 0) and "0.1.0 (1)". Swift `SettingsVersionFooter`. */
export function VersionFooter() {
  return (
    <View
      style={styles.footer}
      accessible
      accessibilityLabel={`${isBeta ? 'Beta, version' : 'Version'} ${version}, build ${build}`}
    >
      {isBeta ? <Badge label="Beta" /> : null}
      <Text maxFontSizeMultiplier={maxFontScale} style={[type.caption, styles.text]}>
        {version} ({build})
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.s,
    paddingTop: space.s,
  },
  text: { color: color.text.tertiary },
});
