/**
 * The picked-up seat while it is being dragged to a new place: a copy of the seat (outline,
 * life and name) that follows the finger above the other seats.
 *
 * The real seat stays where it is (faded) because the finger's gesture lives on it: moving it
 * up the stack or re-mounting it mid-drag makes the phone cancel the touch. Swift moves the
 * seat itself (`PlayView.swift`); this looks the same to the player.
 */
import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { FACING_DEGREES, type SeatFacing, type SeatFrame } from '../../rules';
import { useGame, useSettings } from '../../state';
import { color, roundedFamily, stroke } from '../theme';
import { seatTextSizes } from './geometry';
import { reorderLifted, reorderOffsetX, reorderOffsetY } from './reorder';
import { seatStrokeHex, seatTextHex } from './seatColors';

/** The lifted copy is a touch bigger than the seat, like it was picked up. */
const LIFT_SCALE = 1.03;
/** The life number and name never fill more than this share of the copy's width. */
const TEXT_WIDTH_SHARE = 0.8;

type Props = {
  /** Seat being dragged, once JavaScript knows (undefined otherwise). */
  index: number | undefined;
  frame: SeatFrame | undefined;
  /** Which way the seat being dragged reads. */
  facing: SeatFacing;
  cornerRadius: number;
  fontScale: number;
};

function ReorderGhostView({ index, frame, facing, cornerRadius, fontScale }: Props) {
  const player = useGame((g) => (index === undefined ? undefined : g?.players[index]));
  const distractionFree = useSettings((s) => s.distractionFree);
  const target = index ?? -2;
  const follow = useAnimatedStyle(() => {
    const shown = reorderLifted.get() === target;
    return {
      opacity: shown ? 1 : 0,
      transform: [
        { translateX: reorderOffsetX.get() },
        { translateY: reorderOffsetY.get() },
        { scale: shown ? LIFT_SCALE : 1 },
      ],
    };
  }, [target]);

  if (!frame || !player) return null;
  // A seat facing a short end reads across its height.
  const sideways = facing === 'left' || facing === 'right';
  const across = sideways ? frame.height : frame.width;
  const tall = sideways ? frame.width : frame.height;
  const sizes = seatTextSizes(tall, fontScale, !distractionFree, distractionFree);
  const textColor = seatTextHex(player);
  const life = String(player.currentLife);
  const lifeSize = Math.min(sizes.life, (across * TEXT_WIDTH_SHARE) / (life.length * 0.62));

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.ghost,
        {
          left: frame.x,
          top: frame.y,
          width: frame.width,
          height: frame.height,
          borderRadius: cornerRadius,
          borderColor: seatStrokeHex(player),
        },
        follow,
      ]}
    >
      <View
        style={[
          styles.center,
          { gap: sizes.spacing, transform: [{ rotate: `${FACING_DEGREES[facing]}deg` }] },
        ]}
      >
        <Text
          allowFontScaling={false}
          style={[
            styles.life,
            { color: textColor, fontSize: lifeSize, lineHeight: lifeSize * 1.1 },
          ]}
        >
          {life}
        </Text>
        {distractionFree ? null : (
          <Text
            allowFontScaling={false}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.5}
            style={[
              styles.name,
              { color: textColor, fontSize: sizes.name, maxWidth: across * TEXT_WIDTH_SHARE },
            ]}
          >
            {player.name}
          </Text>
        )}
      </View>
    </Animated.View>
  );
}

export const ReorderGhost = memo(ReorderGhostView);

const styles = StyleSheet.create({
  ghost: {
    position: 'absolute',
    backgroundColor: color.field,
    borderWidth: stroke.standard,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  life: { fontFamily: roundedFamily, fontWeight: '700', textAlign: 'center' },
  name: { fontFamily: roundedFamily, fontWeight: '500', textAlign: 'center' },
});
