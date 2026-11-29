/**
 * A popup over the play table (Menu, Who won?, Dice). Same look as `Popup` (black panel,
 * orange outline and glow, over a dim), but drawn inside the table screen instead of a system
 * modal, so it appears at once and stacks in the blueprint's order with the other overlays.
 * Tap outside, or the X, to close. Tall content scrolls.
 */
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { Icon } from '../components';
import { tapFeedback } from '../feedback';
import {
  color,
  glow,
  maxFontScale,
  motion,
  opacity,
  radius,
  space,
  stroke,
  tap,
  type,
} from '../theme';

type Props = {
  title: string;
  onClose: () => void;
  /** Screen reader label for the X and the dim ("Close", "Keep playing"). */
  closeLabel?: string;
  /** Shown beside the title, before the X (e.g. the dice loader). */
  accessory?: ReactNode;
  /** No X in the header (the dice popup has a Done button instead). */
  hideClose?: boolean;
  maxWidth?: number;
  children: ReactNode;
};

export function TablePopup({
  title,
  onClose,
  closeLabel = 'Close',
  accessory,
  hideClose,
  maxWidth = 360,
  children,
}: Props) {
  const close = () => {
    tapFeedback();
    onClose();
  };
  return (
    <Animated.View
      entering={FadeIn.duration(motion.fade.duration)}
      exiting={FadeOut.duration(motion.fade.duration)}
      style={StyleSheet.absoluteFill}
    >
      <Pressable
        style={[StyleSheet.absoluteFill, styles.scrim]}
        onPress={close}
        accessibilityRole="button"
        accessibilityLabel={closeLabel}
      />
      <View style={styles.center} pointerEvents="box-none">
        <View style={[styles.panel, { maxWidth }]}>
          <ScrollView
            bounces={false}
            contentContainerStyle={styles.content}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.header}>
              <Text
                maxFontSizeMultiplier={maxFontScale}
                accessibilityRole="header"
                style={[type.cardTitle, styles.title]}
              >
                {title}
              </Text>
              {accessory}
              {hideClose ? null : (
                <Pressable
                  onPress={close}
                  accessibilityRole="button"
                  accessibilityLabel={closeLabel}
                  hitSlop={space.xs}
                  style={({ pressed }) => [styles.close, pressed && styles.pressed]}
                >
                  <Icon name="close" size={26} color={color.accent} />
                </Pressable>
              )}
            </View>
            {children}
          </ScrollView>
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  scrim: { backgroundColor: color.scrim },
  center: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.xl,
  },
  panel: {
    width: '100%',
    maxHeight: '100%',
    backgroundColor: color.field,
    borderRadius: radius.large,
    borderCurve: 'continuous',
    borderWidth: stroke.standard,
    borderColor: color.line.strong,
    boxShadow: [
      { offsetX: 0, offsetY: glow.popup.y, blurRadius: glow.popup.radius, color: glow.popup.color },
    ],
  },
  content: { padding: space.page, gap: space.l },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.s, minHeight: tap.minimum },
  title: { flex: 1, color: color.text.primary },
  close: {
    width: tap.iconButton,
    height: tap.iconButton,
    marginRight: -space.m,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: opacity.pressed },
});
