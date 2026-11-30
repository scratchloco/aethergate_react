/**
 * A sheet that slides up over the screen: black, a title bar with a back button on the left
 * (outlined circle, full-strength chevron) and an optional action on the right (Done, Save,
 * Start, +) drawn as a filled accent pill with black text, so neither blends into the black.
 * Bold 20 pt title. The bar keeps 16 pt from the sheet edges (step 13). Each sheet is
 * its own route, presented as a modal in `app/_layout.tsx`: iOS shows it as a page sheet
 * (swipe down to close), Android full screen (back button closes). Port of the SwiftUI
 * `.sheet` + `NavigationStack` toolbar used across the launch flow.
 *
 * Not an RN `Modal`: its native base view cannot be colored, so iOS drew a lighter edge at
 * the sheet's rounded corners. The route modals get an opaque black base view instead.
 */
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { tapFeedback } from '../feedback';
import { color, layout, maxFontScale, opacity, space, stroke, tap, type } from '../theme';
import { Icon, type IconName } from './Icon';

/**
 * Screen options for a route that opens as a sheet from the bottom (a separate task with
 * Done, Cancel or Save, and swipe down on iOS). Pages that go deeper in the same flow push
 * from the right instead. The sheet's own native view is see-through unless given a color,
 * so iOS drew a lighter edge at the rounded corners; an opaque black view matches the Swift
 * sheets. (`style` replaces the default, so it keeps the default full-screen fill.)
 */
export const sheetScreenOptions = {
  presentation: 'modal',
  animation: 'default',
  unstable_nativeProps: { style: [StyleSheet.absoluteFill, { backgroundColor: color.field }] },
} as const;

const BACK_ICON = 18;
const ACTION_ICON = 20;
/** Shrinks a long title (Developer Settings) before it truncates. */
const TITLE_MIN_SCALE = 0.8;

export type SheetAction = {
  label: string;
  onPress: () => void;
  /** Shows the icon instead of the label (the label stays the screen-reader name). */
  icon?: IconName;
  accessibilityHint?: string;
  disabled?: boolean;
};

/** The body of a sheet route: black and inside the safe area. */
export function Sheet({ children }: { children: ReactNode }) {
  return (
    <SafeAreaView style={styles.root} edges={['top', 'bottom', 'left', 'right']}>
      {children}
    </SafeAreaView>
  );
}

type PageProps = {
  title: string;
  /** Top-left back button. Left out on a screen whose only way out is the action (Settings: Done). */
  back?: { label: string; onPress: () => void };
  /** Tapping the title does this (the hidden way into the secret quip editor). */
  onTitlePress?: () => void;
  action?: SheetAction;
  /** Pinned under the scrolling content, like Create Pod. */
  footer?: ReactNode;
  /** false when the page brings its own list. */
  scroll?: boolean;
  children: ReactNode;
};

/** One page inside a sheet: title bar, scrolling body, optional pinned footer. */
export function SheetPage({
  title,
  back,
  onTitlePress,
  action,
  footer,
  scroll = true,
  children,
}: PageProps) {
  const titleText = (
    <Text
      accessibilityRole="header"
      maxFontSizeMultiplier={maxFontScale}
      numberOfLines={1}
      adjustsFontSizeToFit
      minimumFontScale={TITLE_MIN_SCALE}
      style={[type.sheetTitle, styles.title]}
    >
      {title}
    </Text>
  );
  return (
    <View style={styles.page}>
      <View style={styles.bar}>
        <View style={[styles.side, styles.left]}>
          {back ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={back.label}
              hitSlop={space.s}
              onPress={() => {
                tapFeedback();
                back.onPress();
              }}
              style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
            >
              <Icon name="chevronBack" size={BACK_ICON} color={color.text.primary} />
            </Pressable>
          ) : null}
        </View>
        {onTitlePress ? (
          // No feedback or pressed look: the secret should not give itself away.
          <Pressable onPress={onTitlePress} accessible={false} style={styles.titleHit}>
            {titleText}
          </Pressable>
        ) : (
          titleText
        )}
        <View style={[styles.side, styles.right]}>
          {action ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={action.label}
              accessibilityHint={action.accessibilityHint}
              accessibilityState={{ disabled: action.disabled }}
              disabled={action.disabled}
              hitSlop={space.s}
              onPress={() => {
                tapFeedback();
                action.onPress();
              }}
              style={({ pressed }) => [
                styles.actionButton,
                action.icon ? styles.actionIcon : styles.actionText,
                pressed && styles.pressed,
                action.disabled && styles.disabled,
              ]}
            >
              {action.icon ? (
                <Icon name={action.icon} size={ACTION_ICON} color={color.field} />
              ) : (
                <Text
                  maxFontSizeMultiplier={maxFontScale}
                  numberOfLines={1}
                  style={[type.button, styles.actionLabel]}
                >
                  {action.label}
                </Text>
              )}
            </Pressable>
          ) : null}
        </View>
      </View>
      {scroll ? (
        <ScrollView
          style={styles.body}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
      ) : (
        <View style={styles.body}>{children}</View>
      )}
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.field },
  page: { flex: 1 },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.s,
    minHeight: tap.row,
    paddingHorizontal: space.l,
    paddingTop: space.m,
    paddingBottom: space.s,
  },
  side: { flex: 1, flexDirection: 'row' },
  left: { justifyContent: 'flex-start' },
  right: { justifyContent: 'flex-end' },
  title: { flexShrink: 1, color: color.text.primary, textAlign: 'center' },
  titleHit: { flexShrink: 1, minHeight: tap.minimum, justifyContent: 'center' },
  backButton: {
    width: tap.minimum,
    height: tap.minimum,
    borderRadius: tap.minimum / 2,
    // Full-strength hairline: the outline itself passes 3:1 against black.
    borderWidth: stroke.hairline,
    borderColor: color.line.strong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionButton: {
    minHeight: tap.minimum,
    borderRadius: tap.minimum / 2,
    backgroundColor: color.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionText: { minWidth: tap.minimum, paddingHorizontal: space.l },
  actionIcon: { width: tap.minimum },
  actionLabel: { color: color.field },
  pressed: { opacity: opacity.pressed },
  disabled: { opacity: opacity.disabled },
  body: { flex: 1 },
  content: {
    width: '100%',
    maxWidth: layout.contentMaxWidth,
    alignSelf: 'center',
    paddingHorizontal: space.page,
    paddingVertical: space.l,
    gap: space.xl,
  },
  footer: {
    width: '100%',
    maxWidth: layout.contentMaxWidth,
    alignSelf: 'center',
    paddingHorizontal: space.l,
    paddingVertical: space.s,
  },
});
