/**
 * The defeat quip on a knocked-out seat, revealed word by word. Port of `deathMessage` in
 * `PlayerSeat+Death.swift` and `QuipWordStaggerView.swift`: 92 ms per word, playful spring,
 * each word grows from 0.78 and rises 6 pt. Runs on the UI thread as mount animations.
 */
import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  ReduceMotion,
  withDelay,
  withSpring,
  withTiming,
  type EntryAnimationsValues,
} from 'react-native-reanimated';

import { roundedFamily, space, springs } from '../theme';
import { splitWords } from './textFit';

/** Time between words. */
export const QUIP_WORD_STEP_MS = 92;
const START_SCALE = 0.78;
const START_RISE = 6;

/** When the last word starts appearing, measured from the knockout. */
export function quipRevealMs(quip: string): number {
  return Math.max(0, splitWords(quip).length - 1) * QUIP_WORD_STEP_MS;
}

function wordEntering(delay: number) {
  return (_values: EntryAnimationsValues) => {
    'worklet';
    const spring = { ...springs.playful, reduceMotion: ReduceMotion.System };
    return {
      initialValues: {
        opacity: 0,
        transform: [{ translateY: START_RISE }, { scale: START_SCALE }],
      },
      animations: {
        opacity: withDelay(delay, withTiming(1, { duration: 160 })),
        transform: [
          { translateY: withDelay(delay, withSpring(0, spring)) },
          { scale: withDelay(delay, withSpring(1, spring)) },
        ],
      },
    };
  };
}

type Props = { quip: string; fontSize: number; color: string; animate: boolean };

function DeathQuipView({ quip, fontSize, color, animate }: Props) {
  const words = splitWords(quip);
  return (
    <View style={styles.words}>
      {words.map((word, i) => (
        <Animated.View
          key={`${i}-${word}`}
          entering={animate ? wordEntering(i * QUIP_WORD_STEP_MS) : undefined}
        >
          <Text
            allowFontScaling={false}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.5}
            style={[styles.word, { color, fontSize, lineHeight: fontSize * 1.2 }]}
          >
            {word}
          </Text>
        </Animated.View>
      ))}
    </View>
  );
}

export const DeathQuip = memo(DeathQuipView);

/** Space between words (Swift grid spacing). */
export const QUIP_WORD_GAP = space.s;

const styles = StyleSheet.create({
  words: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    columnGap: QUIP_WORD_GAP,
    rowGap: space.xxs,
  },
  word: { fontFamily: roundedFamily, fontWeight: '800', textAlign: 'center' },
});
