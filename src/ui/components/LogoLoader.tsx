/**
 * The logo with its four dots lighting one at a time. Port of `AnimatedLogoLoaderView.swift`.
 * Inline: random order (never the same dot twice in a row), 225 ms a frame, 28 pt tall.
 * Standard: in order, 450 ms, 48 pt. Launch hero: in order, 550 ms, 96 pt.
 * Reduce Motion shows the logo without dots.
 */
import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

const BASE = require('../../../assets/images/loader/logo-base.png');
const DOTS = [
  require('../../../assets/images/loader/logo-dot-1.png'),
  require('../../../assets/images/loader/logo-dot-2.png'),
  require('../../../assets/images/loader/logo-dot-3.png'),
  require('../../../assets/images/loader/logo-dot-4.png'),
];
/** Width over height of the logo art. */
const ASPECT = 383 / 300;

export const LOADER_STYLES = {
  inline: { random: true, frameMs: 225, height: 28 },
  standard: { random: false, frameMs: 450, height: 48 },
  launchHero: { random: false, frameMs: 550, height: 96 },
} as const;

type Props = { variant?: keyof typeof LOADER_STYLES; accessibilityLabel?: string };

export function LogoLoader({ variant = 'standard', accessibilityLabel = 'Loading' }: Props) {
  const { random, frameMs, height } = LOADER_STYLES[variant];
  const reduceMotion = useReducedMotion();
  const [dot, setDot] = useState(0);

  useEffect(() => {
    if (reduceMotion) return;
    const t = setInterval(() => {
      setDot((d) => {
        if (!random) return (d + 1) % DOTS.length;
        const next = Math.floor(Math.random() * (DOTS.length - 1));
        return next >= d ? next + 1 : next;
      });
    }, frameMs);
    return () => clearInterval(t);
  }, [reduceMotion, random, frameMs]);

  const size = { width: height * ASPECT, height };
  return (
    <View
      style={size}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
    >
      <Image source={BASE} style={StyleSheet.absoluteFill} contentFit="contain" />
      {reduceMotion
        ? null
        : DOTS.map((src, i) => (
            <Image
              key={i}
              source={src}
              style={[StyleSheet.absoluteFill, { opacity: i === dot ? 1 : 0 }]}
              contentFit="contain"
            />
          ))}
    </View>
  );
}
