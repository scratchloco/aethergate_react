/**
 * The win moment when one player is left. Port of `VictoryCelebrationOverlay.swift`:
 * a breathing orange glow, 12 sparkles circling, a bouncing crown, "Victory", the winner,
 * a victory quip and "Saved to match history". Tap anywhere, or it closes after 6 s.
 * Loops run as UI-thread CSS animations and stop with Reduce Motion.
 */
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { GestureDetector, useTapGesture } from 'react-native-gesture-handler';
import Animated, {
  FadeIn,
  ReduceMotion,
  useReducedMotion,
  ZoomIn,
  type CSSAnimationKeyframes,
  type CSSAnimationProperties,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { useVoiceText } from '../../state';
import { Icon } from '../components';
import { alpha, color, maxFontScale, opacity, space, type } from '../theme';

/** Closes by itself after this long (Swift: 6 s). */
export const VICTORY_AUTO_CLOSE_MS = 6000;
const SPARKLES = 12;
const GLOW_SIZE = 320;
/** Black at 92%. */
const BACKDROP = alpha(color.field, 0.92);

type Props = { winnerName: string; quip: string; onClose: () => void };

export function VictoryOverlay({ winnerName, quip, onClose }: Props) {
  const t = useVoiceText();
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const t = setTimeout(onClose, VICTORY_AUTO_CLOSE_MS);
    return () => clearTimeout(t);
  }, [onClose]);

  const tap = useTapGesture({
    onActivate: () => {
      'worklet';
      scheduleOnRN(onClose);
    },
  });

  const loop = (
    name: CSSAnimationKeyframes,
    ms: number,
    alternate = true,
  ): CSSAnimationProperties | undefined =>
    reduceMotion
      ? undefined
      : {
          animationName: name,
          animationDuration: `${ms}ms`,
          animationIterationCount: 'infinite' as const,
          animationDirection: alternate ? ('alternate' as const) : ('normal' as const),
          animationTimingFunction: alternate ? ('ease-in-out' as const) : ('linear' as const),
        };

  return (
    <GestureDetector gesture={tap}>
      <Animated.View
        entering={FadeIn.duration(220)}
        style={[StyleSheet.absoluteFill, styles.backdrop]}
        accessible
        accessibilityRole="button"
        accessibilityLabel={`Victory. Winner: ${winnerName}. ${quip} Tap to dismiss.`}
        onAccessibilityTap={onClose}
      >
        <Animated.View
          style={[
            styles.glow,
            loop(
              { from: { transform: [{ scale: 0.95 }] }, to: { transform: [{ scale: 1.08 }] } },
              1600,
            ),
          ]}
        />
        <Animated.View
          pointerEvents="none"
          style={[
            styles.ring,
            loop(
              {
                from: { transform: [{ rotate: '0deg' }] },
                to: { transform: [{ rotate: '360deg' }] },
              },
              9000,
              false,
            ),
          ]}
        >
          {Array.from({ length: SPARKLES }, (_, i) => {
            const angle = (i / SPARKLES) * Math.PI * 2;
            const r = 120 + (i % 3) * 28;
            return (
              <View
                key={i}
                style={[
                  styles.sparkle,
                  {
                    opacity: 0.2 + (i % 4) * 0.12,
                    transform: [
                      { translateX: Math.cos(angle) * r },
                      { translateY: Math.sin(angle) * r * 0.85 },
                    ],
                  },
                ]}
              >
                <Icon name="sparkle" size={12} color={color.accent} />
              </View>
            );
          })}
        </Animated.View>

        <View style={styles.copy}>
          <Animated.View
            style={[
              styles.crown,
              loop(
                { from: { transform: [{ scale: 1 }] }, to: { transform: [{ scale: 1.12 }] } },
                900,
              ),
            ]}
          >
            <Icon name="crown" size={52} color={color.accent} />
          </Animated.View>
          <Animated.Text
            entering={ZoomIn.springify().reduceMotion(ReduceMotion.System)}
            maxFontSizeMultiplier={maxFontScale}
            style={styles.headline}
          >
            Victory
          </Animated.Text>
          <Text maxFontSizeMultiplier={maxFontScale} style={[type.screenTitle, styles.primary]}>
            {winnerName}
          </Text>
          {quip.length > 0 ? (
            <Text maxFontSizeMultiplier={maxFontScale} style={[styles.quip, styles.primary]}>
              {quip}
            </Text>
          ) : null}
          <Text maxFontSizeMultiplier={maxFontScale} style={[type.body, styles.tertiary]}>
            {t.victorySaved}
          </Text>
          <Text maxFontSizeMultiplier={maxFontScale} style={[type.caption, styles.hint]}>
            {t.victoryDismiss}
          </Text>
        </View>
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  backdrop: { backgroundColor: BACKDROP, alignItems: 'center', justifyContent: 'center' },
  glow: {
    position: 'absolute',
    width: GLOW_SIZE,
    height: GLOW_SIZE,
    borderRadius: GLOW_SIZE / 2,
    backgroundColor: color.fillFaint,
    boxShadow: [
      { offsetX: 0, offsetY: 0, blurRadius: 80, spreadDistance: 20, color: color.line.subtle },
    ],
  },
  ring: {
    position: 'absolute',
    width: 0,
    height: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sparkle: { position: 'absolute' },
  copy: { alignItems: 'center', gap: space.xl, padding: space.xxl },
  crown: {},
  headline: { fontSize: 38, fontWeight: '800', color: color.accent, textAlign: 'center' },
  primary: { color: color.text.primary, textAlign: 'center' },
  quip: { fontSize: 20, fontWeight: '600' },
  tertiary: { color: color.text.tertiary, fontWeight: '500' },
  hint: {
    color: color.text.disabled,
    fontWeight: '600',
    marginTop: space.xl,
    opacity: opacity.primary,
  },
});
