/**
 * A seat's big number (life, a commander damage draft or the poison draft) with the tap total
 * chip beside it. Three columns: an empty slot, the number, the chip slot. Both slots are the
 * same width, so the number stays centered and never shifts when the chip shows.
 */
import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeInUp, ReduceMotion } from 'react-native-reanimated';

import {
  alpha,
  color,
  motion,
  numbers,
  opacity,
  radius,
  roundedFamily,
  space,
  stroke,
} from '../theme';
import { chipSlotSize, lifeFontToFit, lifeTextWidth } from './geometry';

/** How long a new number takes to roll in. */
const NUMBER_ROLL_MS = 140;
/** Space the chip takes around its text: gap to the number, side padding, outline. */
export const CHIP_CHROME = space.xs + space.xs * 2 + stroke.hairline * 2;
/** The chip's black fill lets a little of the seat show through. */
const CHIP_FILL_OPACITY = 0.94;

type Props = {
  value: number;
  /** Wanted size before fitting the seat width. */
  size: number;
  seatWidth: number;
  padding: number;
  textColor: string;
  /** Room for the chip (off where the number cannot be tapped). */
  withChip: boolean;
  chipBase: number;
  chipLabel: string;
  chipShown: boolean;
  /** Direction of the last change, so the new number rolls in from that side. */
  rollFrom?: 'below' | 'above';
  underline?: boolean;
};

function NumberRowView({
  value,
  size,
  seatWidth,
  padding,
  textColor,
  withChip,
  chipBase,
  chipLabel,
  chipShown,
  rollFrom,
  underline = false,
}: Props) {
  const chars = String(value).length;
  const fontSize = lifeFontToFit(size, chars, seatWidth, padding);
  const freeSide =
    seatWidth > 0 ? (seatWidth - padding * 2 - lifeTextWidth(fontSize, chars)) / 2 : chipBase * 4;
  const chip = chipSlotSize(chipBase, chipLabel.length, freeSide, CHIP_CHROME);

  return (
    <View style={styles.row}>
      {withChip ? <View style={{ width: chip.slotWidth }} /> : null}
      <Animated.Text
        key={value}
        entering={
          rollFrom === undefined
            ? undefined
            : (rollFrom === 'below' ? FadeInUp : FadeInDown)
                .duration(NUMBER_ROLL_MS)
                .reduceMotion(ReduceMotion.System)
        }
        allowFontScaling={false}
        numberOfLines={1}
        style={[
          styles.number,
          numbers,
          {
            color: textColor,
            fontSize,
            lineHeight: fontSize * 1.2,
            textDecorationLine: underline ? 'underline' : 'none',
            textDecorationColor: textColor,
          },
        ]}
      >
        {value}
      </Animated.Text>
      {withChip ? (
        <View style={[styles.chipSlot, { width: chip.slotWidth }]}>
          <Animated.View
            style={[
              styles.chip,
              {
                borderColor: alpha(textColor, opacity.lineStandard),
                opacity: chipShown ? 1 : 0,
                transitionProperty: 'opacity',
                transitionDuration: chipShown ? motion.press.duration : motion.fade.duration,
              },
            ]}
          >
            <Text
              allowFontScaling={false}
              numberOfLines={1}
              style={[styles.chipText, numbers, { color: textColor, fontSize: chip.fontSize }]}
            >
              {chipLabel}
            </Text>
          </Animated.View>
        </View>
      ) : null}
    </View>
  );
}

export const NumberRow = memo(NumberRowView);

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'center' },
  number: { fontFamily: roundedFamily, fontWeight: '700', textAlign: 'center' },
  chipSlot: { paddingLeft: space.xs, alignItems: 'flex-start' },
  chip: {
    paddingHorizontal: space.xs,
    paddingVertical: space.xs,
    borderRadius: radius.small,
    borderCurve: 'continuous',
    borderWidth: stroke.hairline,
    backgroundColor: alpha(color.field, CHIP_FILL_OPACITY),
  },
  chipText: { fontFamily: roundedFamily, fontWeight: '700' },
});
