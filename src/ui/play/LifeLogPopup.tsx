/**
 * Menu > Life log: recent life changes in this game, newest first ("Ana  34 → 29 (-5)"), so a
 * mistaken tap or a wrong total is easy to spot. New in the rebuild (no Swift screen).
 */
import { StyleSheet, Text, View } from 'react-native';

import { lifeLogChange } from '../../rules';
import { useLifeLog, useVoiceText } from '../../state';
import { formatClockTime } from '../settings/dates';
import { color, maxFontScale, numbers, space, stroke, type } from '../theme';
import { TablePopup } from './TablePopup';

type Props = { onClose: () => void };

export function LifeLogPopup({ onClose }: Props) {
  const t = useVoiceText();
  const log = useLifeLog();
  const newestFirst = [...log].reverse();
  return (
    <TablePopup title="Life log" onClose={onClose} maxWidth={340}>
      {newestFirst.length === 0 ? (
        <Text maxFontSizeMultiplier={maxFontScale} style={[type.body, styles.secondary]}>
          {t.lifeLogEmpty}
        </Text>
      ) : (
        <View>
          {newestFirst.map((e) => {
            const change = lifeLogChange(e);
            const time = formatClockTime(e.updatedAt);
            return (
              <View
                key={e.id}
                style={styles.row}
                accessible
                accessibilityLabel={`${e.name}, ${e.from} to ${e.to}, ${time}`}
              >
                <View style={styles.text}>
                  <Text
                    maxFontSizeMultiplier={maxFontScale}
                    numberOfLines={1}
                    style={[type.rowTitle, styles.primary]}
                  >
                    {e.name}
                  </Text>
                  <Text
                    maxFontSizeMultiplier={maxFontScale}
                    style={[type.body, numbers, styles.primary]}
                  >
                    {change}
                  </Text>
                </View>
                <Text
                  maxFontSizeMultiplier={maxFontScale}
                  style={[type.caption, numbers, styles.tertiary]}
                >
                  {time}
                </Text>
              </View>
            );
          })}
        </View>
      )}
      <Text maxFontSizeMultiplier={maxFontScale} style={[type.caption, styles.tertiary]}>
        {t.lifeLogFooter}
      </Text>
    </TablePopup>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.m,
    paddingVertical: space.s,
    borderBottomWidth: stroke.hairline,
    borderBottomColor: color.line.subtle,
  },
  text: { flex: 1, gap: space.xxs },
  primary: { color: color.text.primary },
  secondary: { color: color.text.secondary },
  tertiary: { color: color.text.tertiary },
});
