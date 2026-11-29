import type { WithSpringConfig } from 'react-native-reanimated';

import { motion } from './tokens';

type SpringToken = { type: 'spring'; response: number; damping: number };

/** A SwiftUI-style spring token (response in seconds, damping ratio) as a Reanimated spring. */
export function spring(token: SpringToken): WithSpringConfig {
  return { duration: token.response * 1000, dampingRatio: token.damping };
}

export const springs = {
  quick: spring(motion.quick),
  standard: spring(motion.standard),
  playful: spring(motion.playful),
} as const;
