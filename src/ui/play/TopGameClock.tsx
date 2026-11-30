/**
 * Game time in the strip above the table that Avoid Dynamic Island leaves free: "Game Time"
 * on the left of the island and the running clock on the right.
 */
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { formatGameClock } from '../../rules';
import { color, numbers, roundedFamily, space, type } from '../theme';

/** Room kept clear in the middle for the Dynamic Island (about 126 pt wide) plus a margin. */
export const ISLAND_GAP = 150;
/** Text in the strip stays small enough to fit beside the island. */
const MAX_FONT_SCALE = 1.2;

type Props = { startedAt: number; height: number };

export function TopGameClock({ startedAt, height }: Props) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const text = formatGameClock((now - startedAt) / 1000);
  return (
    <View
      pointerEvents="none"
      style={[styles.strip, { height }]}
      accessible
      accessibilityLabel={`Game time ${text}`}
    >
      <View style={[styles.side, styles.left]}>
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE}
          numberOfLines={1}
          style={[type.badge, styles.label]}
        >
          Game Time
        </Text>
      </View>
      <View style={styles.island} />
      <View style={[styles.side, styles.right]}>
        <Text
          maxFontSizeMultiplier={MAX_FONT_SCALE}
          numberOfLines={1}
          style={[styles.clock, numbers]}
        >
          {text}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  strip: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
  },
  side: { flex: 1, paddingHorizontal: space.m },
  left: { alignItems: 'flex-end' },
  right: { alignItems: 'flex-start' },
  island: { width: ISLAND_GAP },
  label: { color: color.text.secondary },
  clock: { fontFamily: roundedFamily, fontSize: 17, fontWeight: '800', color: color.accent },
});
