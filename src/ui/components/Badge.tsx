import { StyleSheet, Text, View } from 'react-native';

import { color, maxFontScale, space, stroke, type } from '../theme';

/** Small pill tag, like the BETA badge. */
export function Badge({ label }: { label: string }) {
  return (
    <View style={styles.pill}>
      <Text maxFontSizeMultiplier={maxFontScale} style={[type.badge, styles.label]}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    paddingHorizontal: space.s,
    paddingVertical: space.xs,
    borderRadius: 999, // capsule: always fully round, not a corner token
    borderWidth: stroke.hairline,
    borderColor: color.line.standard,
    alignSelf: 'center',
  },
  label: { color: color.text.primary },
});
