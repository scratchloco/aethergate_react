/**
 * Full-screen overlays over the table: the countdown timer, the pace nudge and the tap catcher
 * for the go-first roulette. Ports of `HubCountdownOverlay` (`HubActionWheelOverlay.swift`),
 * `PaceNudgeOverlay.swift` and the roulette tap layer in `ContentView.swift`.
 * White text on a dim: the only place white is used (06-design-system.md).
 */
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { GestureDetector, useTapGesture } from 'react-native-gesture-handler';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { formatCountdownRemaining } from '../../rules';
import { useVoiceText } from '../../state';
import { successFeedback, tapFeedback } from '../feedback';
import {
  alpha,
  color,
  maxFontScale,
  motion,
  numbers,
  opacity,
  roundedFamily,
  space,
  type,
} from '../theme';

const HINT = alpha(color.overlayText, opacity.overlayHint);

// ---- Countdown ----

/** Why the countdown closed (analytics), and how many whole seconds it ran. */
export type CountdownCloseReason = 'completed' | 'tap_early';

type CountdownProps = {
  seconds: number;
  onClose: (reason: CountdownCloseReason, elapsedSeconds: number) => void;
};

/** "TIMER", the time left, "Tap anywhere to stop". At zero: success buzz and it closes. */
export function CountdownOverlay({ seconds, onClose }: CountdownProps) {
  const t = useVoiceText();
  const total = Math.max(1, seconds);
  const [remaining, setRemaining] = useState(total);
  const done = useRef(false);
  const startedAt = useRef(0);

  useEffect(() => {
    const started = Date.now();
    startedAt.current = started;
    const t = setInterval(() => {
      // Counted from the start, so a late tick never makes the timer run slow.
      const left = total - Math.floor((Date.now() - started) / 1000);
      setRemaining(left);
      if (left <= 0 && !done.current) {
        done.current = true;
        clearInterval(t);
        successFeedback();
        onClose('completed', total);
      }
    }, 250);
    return () => clearInterval(t);
  }, [total, onClose]);

  const tap = useTapGesture({
    onActivate: () => {
      'worklet';
      scheduleOnRN(stop);
    },
  });
  function stop() {
    if (done.current) return;
    done.current = true;
    tapFeedback();
    const elapsed = Math.floor((Date.now() - startedAt.current) / 1000);
    onClose('tap_early', Math.min(total, Math.max(0, elapsed)));
  }

  return (
    <GestureDetector gesture={tap}>
      <Animated.View
        entering={FadeIn.duration(motion.fade.duration)}
        exiting={FadeOut.duration(motion.fade.duration)}
        style={[StyleSheet.absoluteFill, styles.scrim, styles.centered]}
        accessible
        accessibilityRole="button"
        accessibilityLabel={`Timer, ${Math.max(0, remaining)} seconds remaining`}
        accessibilityHint="Tap to stop the timer"
        onAccessibilityTap={stop}
      >
        <View style={styles.countdown}>
          <Text maxFontSizeMultiplier={maxFontScale} style={[type.caption, styles.timerLabel]}>
            TIMER
          </Text>
          <Text
            allowFontScaling={false}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.4}
            style={[styles.time, numbers]}
          >
            {formatCountdownRemaining(Math.max(0, remaining))}
          </Text>
          <Text maxFontSizeMultiplier={maxFontScale} style={[type.caption, styles.hint]}>
            {t.timerDismiss}
          </Text>
        </View>
      </Animated.View>
    </GestureDetector>
  );
}

// ---- Pace nudge ----

type PaceProps = { quip: string; onClose: () => void };

/** A big white pace quip. Double-tap anywhere to dismiss. */
export function PaceNudgeOverlay({ quip, onClose }: PaceProps) {
  const t = useVoiceText();
  const doubleTap = useTapGesture({
    numberOfTaps: 2,
    onActivate: () => {
      'worklet';
      scheduleOnRN(dismiss);
    },
  });
  function dismiss() {
    tapFeedback();
    onClose();
  }
  return (
    <GestureDetector gesture={doubleTap}>
      <Animated.View
        entering={FadeIn.duration(motion.fade.duration)}
        exiting={FadeOut.duration(motion.fade.duration)}
        style={[StyleSheet.absoluteFill, styles.scrim]}
        accessible
        accessibilityRole="button"
        accessibilityLabel={`${quip}. Double tap to dismiss.`}
        onAccessibilityTap={dismiss}
      >
        <View style={[styles.flex, styles.centered]}>
          <Text
            allowFontScaling={false}
            adjustsFontSizeToFit
            minimumFontScale={0.35}
            style={styles.pace}
          >
            {quip}
          </Text>
        </View>
        <Text
          maxFontSizeMultiplier={maxFontScale}
          style={[type.caption, styles.hint, styles.paceHint]}
        >
          {t.paceDismiss}
        </Text>
      </Animated.View>
    </GestureDetector>
  );
}

// ---- Roulette tap catcher ----

type CatcherProps = { finished: boolean; onTap: () => void };

/** Clear layer over the table during the roulette: a tap skips the round, or closes at the end. */
export function RouletteTapCatcher({ finished, onTap }: CatcherProps) {
  const tap = useTapGesture({
    onActivate: () => {
      'worklet';
      scheduleOnRN(onTap);
    },
  });
  return (
    <GestureDetector gesture={tap}>
      <View
        style={StyleSheet.absoluteFill}
        accessible
        accessibilityRole="button"
        accessibilityLabel={finished ? 'Tap to begin game' : 'Skip to result'}
        onAccessibilityTap={onTap}
      />
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scrim: { backgroundColor: color.scrim },
  centered: { alignItems: 'center', justifyContent: 'center' },
  countdown: { alignItems: 'center', gap: space.l, padding: space.xxl, alignSelf: 'stretch' },
  timerLabel: { color: HINT, fontWeight: '800' },
  time: {
    fontFamily: roundedFamily,
    fontSize: 56,
    fontWeight: '800',
    color: color.overlayText,
    textAlign: 'center',
  },
  hint: { color: HINT, fontWeight: '600', textAlign: 'center' },
  pace: {
    fontFamily: roundedFamily,
    fontSize: 32,
    lineHeight: 38,
    fontWeight: '800',
    color: color.overlayText,
    textAlign: 'center',
    paddingHorizontal: space.xxl,
  },
  paceHint: { paddingBottom: space.xxl },
});
