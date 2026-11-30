/**
 * Dice Roll popup. Port of `DiceRollOverlay.swift`, `GraphicDieViews.swift` and
 * `DiceShakeModifier.swift`: d6 / d20 buttons (changing it rolls again and becomes the default
 * die), the die art, 16 random faces 55 ms apart while the die wobbles for 0.88 s, then a
 * medium buzz. Roll again and Done. Shaking the phone while it is open rolls again.
 */
import { Image } from 'expo-image';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { SHAKE_DICE_SIDES, updateSettingsNow, useSettings } from '../../state';
import { Chip, LogoLoader, PrimaryButton, SecondaryButton } from '../components';
import { longPressFeedback } from '../feedback';
import { color, numbers, roundedFamily, space } from '../theme';
import { TablePopup } from './TablePopup';

export const DIE_SIZE = 168;
export const ROLL_TICKS = 16;
export const ROLL_TICK_MS = 55;
export const WOBBLE_MS = 880;
/** Swift: 27.2 pt, nudged up 8 pt to sit in the d20's middle triangle. */
const D20_NUMBER = { size: 27.2, offsetY: -8 };

const D20 = require('../../../assets/images/dice/d20.png');
const D6_BACKGROUND = require('../../../assets/images/dice/d6-background.png');
const D6_FACES = [
  require('../../../assets/images/dice/d6-face-1.png'),
  require('../../../assets/images/dice/d6-face-2.png'),
  require('../../../assets/images/dice/d6-face-3.png'),
  require('../../../assets/images/dice/d6-face-4.png'),
  require('../../../assets/images/dice/d6-face-5.png'),
  require('../../../assets/images/dice/d6-face-6.png'),
];

const randomFace = (sides: number) => 1 + Math.floor(Math.random() * sides);

/** Why the popup closed (analytics): the Done button or a tap on the dim around it. */
export type DiceCloseReason = 'done_button' | 'tap_outside';

type Props = { rerollTick: number; onClose: (reason: DiceCloseReason) => void };

export function DicePopup({ rerollTick, onClose }: Props) {
  const sides = useSettings((s) => s.shakeDiceSides);
  const reduceMotion = useReducedMotion();
  const [value, setValue] = useState(1);
  const [rolling, setRolling] = useState(false);
  const rollingRef = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const wobble = useSharedValue(0);

  const roll = useCallback(
    (dieSides: number) => {
      if (rollingRef.current) return;
      rollingRef.current = true;
      setRolling(true);
      wobble.set(0);
      if (!reduceMotion) {
        wobble.set(withTiming(1, { duration: WOBBLE_MS, easing: Easing.linear }));
      }
      let tick = 0;
      const step = () => {
        setValue(randomFace(dieSides));
        tick += 1;
        if (tick <= ROLL_TICKS) {
          timer.current = setTimeout(step, ROLL_TICK_MS);
        } else {
          rollingRef.current = false;
          setRolling(false);
          wobble.set(0);
          longPressFeedback();
        }
      };
      step();
    },
    [reduceMotion, wobble],
  );

  // Rolls when it opens, and again on each shake.
  useEffect(() => {
    roll(sides);
    // Only the shake count should trigger this, not a change of die.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rerollTick]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const wobbleStyle = useAnimatedStyle(() => {
    const p = wobble.get();
    const w = Math.sin(p * Math.PI * 16);
    return {
      transform: [
        { translateX: w * 5 },
        { translateY: Math.sin(p * Math.PI * 12) * 2 },
        { rotate: `${w * 0.06}rad` },
      ],
    };
  });

  const face = Math.min(sides, Math.max(1, value));
  return (
    <TablePopup
      title="Dice Roll"
      onClose={() => onClose('tap_outside')}
      hideClose
      maxWidth={420}
      accessory={
        <View style={styles.loaderSlot}>
          {rolling ? <LogoLoader variant="inline" accessibilityLabel="Rolling" /> : null}
        </View>
      }
    >
      <View style={styles.segmented}>
        {SHAKE_DICE_SIDES.map((n) => (
          <Chip
            key={n}
            fill
            label={`d${n}`}
            accessibilityLabel={`d${n} die`}
            selected={sides === n}
            disabled={rolling}
            onPress={() => {
              if (n === sides) return;
              updateSettingsNow({ shakeDiceSides: n });
              roll(n);
            }}
          />
        ))}
      </View>

      <Animated.View
        style={[styles.die, wobbleStyle]}
        accessible
        accessibilityLabel={rolling ? 'Rolling' : `Die showing ${face}`}
      >
        {sides === 20 ? (
          <>
            <Image source={D20} style={StyleSheet.absoluteFill} contentFit="contain" />
            <Text allowFontScaling={false} style={[styles.d20Number, numbers]}>
              {face}
            </Text>
          </>
        ) : (
          <>
            <Image source={D6_BACKGROUND} style={StyleSheet.absoluteFill} contentFit="contain" />
            <Image
              source={D6_FACES[Math.min(6, face) - 1]}
              style={StyleSheet.absoluteFill}
              contentFit="contain"
            />
          </>
        )}
      </Animated.View>

      <View style={styles.buttons}>
        <SecondaryButton
          compact
          label="Roll again"
          disabled={rolling}
          onPress={() => roll(sides)}
        />
        <PrimaryButton compact label="Done" onPress={() => onClose('done_button')} />
      </View>
    </TablePopup>
  );
}

const styles = StyleSheet.create({
  loaderSlot: { width: 36, height: 28, alignItems: 'center', justifyContent: 'center' },
  segmented: { flexDirection: 'row', gap: space.s },
  die: {
    width: DIE_SIZE,
    height: DIE_SIZE,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
  },
  d20Number: {
    fontFamily: roundedFamily,
    fontSize: D20_NUMBER.size,
    fontWeight: '700',
    color: color.accent,
    transform: [{ translateY: D20_NUMBER.offsetY }],
  },
  buttons: { flexDirection: 'row', justifyContent: 'space-between', gap: space.m },
});
