/**
 * A JS copy of the native splash (black, logo centered, `layout.splashLogo` wide) drawn over
 * the app. Once its logo is on screen the native splash hides, so the swap is invisible. Then
 * the logo moves up and shrinks onto the launch screen's logo while the black fades away,
 * revealing the launch screen around it. Reduce Motion: no move, the copy just fades out.
 *
 * Decorative only: hidden from screen readers and never takes touches.
 */
import { Image } from 'expo-image';
import * as SplashScreen from 'expo-splash-screen';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { color, motion } from '../theme';
import {
  logoFlight,
  markLogoLanded,
  splashLogoSize,
  useLaunchLogoMeasurer,
  type LogoFlight,
} from './splashHandoff';

/** Hide the native splash by now even if the logo copy never reports it is drawn. */
const SPLASH_MAX_MS = 2000;
/** Fade out without the move if no launch logo shows up (opened on another screen). */
const TARGET_WAIT_MS = 1000;

const LOGO = require('../../../assets/images/logo.png');
const FLIGHT = { duration: motion.fadeSlow.duration, easing: Easing.inOut(Easing.ease) };
const FADE = { duration: motion.fade.duration, easing: Easing.inOut(Easing.ease) };
/**
 * The native splash hides with a fade on Android (its length is set in app/_layout.tsx) and
 * at once on iOS. Start moving after that fade, so the native logo is gone first.
 */
export const NATIVE_SPLASH_FADE_MS = Platform.OS === 'android' ? motion.fade.duration : 0;
const NO_FLIGHT: LogoFlight = { translateX: 0, translateY: 0, scale: 1 };

type Size = { width: number; height: number };

export function SplashHandoff() {
  const reduceMotion = useReducedMotion();
  const measureLogo = useLaunchLogoMeasurer();
  const [overlay, setOverlay] = useState<Size>();
  const [revealed, setRevealed] = useState(false);
  const [gone, setGone] = useState(false);
  const started = useRef(false);

  const progress = useSharedValue(0);
  const backdrop = useSharedValue(1);
  const whole = useSharedValue(1);
  const route = useSharedValue<LogoFlight>(NO_FLIGHT);

  const reveal = useCallback(() => {
    setRevealed((was) => {
      if (!was) SplashScreen.hide();
      return true;
    });
  }, []);

  // Never leave the native splash up, even if the image never reports it is drawn.
  useEffect(() => {
    const t = setTimeout(reveal, SPLASH_MAX_MS);
    return () => clearTimeout(t);
  }, [reveal]);

  // The launch logo is visible from the next frame on, so remove the copy one frame later:
  // both sit at the same spot for that frame, never neither.
  const land = useCallback(() => {
    markLogoLanded();
    requestAnimationFrame(() => setGone(true));
  }, []);

  const fadeOut = useCallback(() => {
    markLogoLanded();
    whole.set(
      withTiming(0, FADE, (finished) => {
        if (finished) scheduleOnRN(setGone, true);
      }),
    );
  }, [whole]);

  const fly = useCallback(
    (target: LogoFlight) => {
      route.set(target);
      backdrop.set(withDelay(NATIVE_SPLASH_FADE_MS, withTiming(0, FLIGHT)));
      progress.set(
        withDelay(
          NATIVE_SPLASH_FADE_MS,
          withTiming(1, FLIGHT, (finished) => {
            if (finished) scheduleOnRN(land);
          }),
        ),
      );
    },
    [route, backdrop, progress, land],
  );

  useEffect(() => {
    if (!revealed || started.current) return;
    if (reduceMotion) {
      started.current = true;
      fadeOut();
      return;
    }
    if (!measureLogo || !overlay) {
      const t = setTimeout(() => {
        if (started.current) return;
        started.current = true;
        fadeOut();
      }, TARGET_WAIT_MS);
      return () => clearTimeout(t);
    }
    started.current = true;
    measureLogo().then((target) => {
      if (!target || target.width === 0) {
        fadeOut();
        return;
      }
      fly(logoFlight(overlay, target));
    });
  }, [revealed, reduceMotion, measureLogo, overlay, fadeOut, fly]);

  const wholeStyle = useAnimatedStyle(() => ({ opacity: whole.get() }));
  const backdropStyle = useAnimatedStyle(() => ({ opacity: backdrop.get() }));
  const logoStyle = useAnimatedStyle(() => {
    const p = progress.get();
    const flight = route.get();
    return {
      transform: [
        { translateX: flight.translateX * p },
        { translateY: flight.translateY * p },
        { scale: 1 + (flight.scale - 1) * p },
      ],
    };
  });

  const onLayout = useCallback((e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setOverlay((was) => (was?.width === width && was.height === height ? was : { width, height }));
  }, []);

  if (gone) return null;

  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, wholeStyle]}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      onLayout={onLayout}
      testID="splash-handoff"
    >
      <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, backdropStyle]} />
      <View style={styles.center}>
        <Animated.View style={[splashLogoSize(), logoStyle]}>
          <Image
            source={LOGO}
            style={StyleSheet.absoluteFill}
            contentFit="contain"
            onDisplay={reveal}
            accessible={false}
          />
        </Animated.View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  backdrop: { backgroundColor: color.field },
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
});
