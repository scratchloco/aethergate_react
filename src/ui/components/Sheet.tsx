/**
 * A sheet that slides up over the screen: black, a title bar with a back button on the left
 * (55% chevron) and an optional action on the right (Start, Confirm, Close, +). iOS shows it
 * as a page sheet (swipe down to close); Android shows it full screen (back button closes).
 * Port of the SwiftUI `.sheet` + `NavigationStack` toolbar used across the launch flow.
 */
import type { ReactNode } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { tapFeedback } from '../feedback';
import { color, layout, maxFontScale, opacity, space, tap, type } from '../theme';
import { Icon, type IconName } from './Icon';

const BACK_ICON = 17;
const ACTION_ICON = 20;

export type SheetAction = {
  label: string;
  onPress: () => void;
  /** Shows the icon instead of the label (the label stays the screen-reader name). */
  icon?: IconName;
  accessibilityHint?: string;
  disabled?: boolean;
};

type Props = {
  visible: boolean;
  /** Back button, swipe down (iOS) and the Android back button. */
  onClose: () => void;
  children: ReactNode;
};

export function Sheet({ visible, onClose, children }: Props) {
  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle={Platform.OS === 'ios' ? 'pageSheet' : 'fullScreen'}
      onRequestClose={onClose}
      // The modal's own base layer is white by default and shows at the rounded corners.
      backdropColor={color.field}
      statusBarTranslucent
    >
      <SafeAreaProvider>
        <SafeAreaView style={styles.root} edges={['top', 'bottom', 'left', 'right']}>
          {children}
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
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
      style={[type.cardTitle, styles.title]}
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
              style={({ pressed }) => [styles.barButton, pressed && styles.pressed]}
            >
              <Icon name="chevronBack" size={BACK_ICON} color={color.text.tertiary} />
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
                styles.barButton,
                pressed && styles.pressed,
                action.disabled && styles.disabled,
              ]}
            >
              {action.icon ? (
                <Icon name={action.icon} size={ACTION_ICON} color={color.text.primary} />
              ) : (
                <Text
                  maxFontSizeMultiplier={maxFontScale}
                  numberOfLines={1}
                  style={[type.rowTitle, styles.actionLabel]}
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
    minHeight: tap.row,
    paddingHorizontal: space.s,
  },
  side: { flex: 1, flexDirection: 'row' },
  left: { justifyContent: 'flex-start' },
  right: { justifyContent: 'flex-end' },
  title: { flexShrink: 1, color: color.text.primary, textAlign: 'center' },
  titleHit: { flexShrink: 1, minHeight: tap.minimum, justifyContent: 'center' },
  barButton: {
    minWidth: tap.minimum,
    minHeight: tap.minimum,
    paddingHorizontal: space.s,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionLabel: { color: color.text.primary },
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
