import { useWindowDimensions } from 'react-native';

import { breakpoint } from './tokens';

/**
 * Screen size classes for large-screen layouts. Always from the current window, never the
 * device type, so a tablet in a narrow split screen or a folded phone gets the phone layout.
 *
 * - compact: under 600 wide. Every phone, foldable cover screens, narrow split screen.
 * - medium: 600 to 839 wide. Tablets held upright, unfolded foldables.
 * - expanded: 840 and wider. Tablets held sideways, the largest iPads either way.
 */
export type ScreenClass = 'compact' | 'medium' | 'expanded';

/** The size class for a window `width` wide. */
export function screenClassFor(width: number): ScreenClass {
  if (!Number.isFinite(width) || width < breakpoint.medium) return 'compact';
  return width < breakpoint.expanded ? 'medium' : 'expanded';
}

/**
 * True when the window's shorter side is at least 600: a tablet or an unfolded foldable.
 * Decides orientation policy (tablets rotate, phones stay upright). Matches Android's own
 * 600 dp large-screen rule.
 */
export function isLargeScreenWindow(width: number, height: number): boolean {
  const shorter = Math.min(width, height);
  return Number.isFinite(shorter) && shorter >= breakpoint.largeScreen;
}

export type ScreenSize = {
  screenClass: ScreenClass;
  largeScreen: boolean;
  width: number;
  height: number;
};

/** The window's size class, updated on rotate, fold and unfold, and split-screen resizing. */
export function useScreenClass(): ScreenSize {
  const { width, height } = useWindowDimensions();
  return {
    screenClass: screenClassFor(width),
    largeScreen: isLargeScreenWindow(width, height),
    width,
    height,
  };
}
