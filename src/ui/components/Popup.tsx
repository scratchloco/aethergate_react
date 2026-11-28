import type { ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { color, glow, layout, radius, space, stroke } from '../theme';

type Props = {
  visible: boolean;
  onClose: () => void;
  children: ReactNode;
};

/** Black panel, orange outline, soft orange glow, over a dim. Tap outside to close. */
export function Popup({ visible, onClose, children }: Props) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable
        style={styles.scrim}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel="Close"
      >
        {/* Inner Pressable swallows taps so tapping the panel does not close it. */}
        <Pressable style={styles.panel} onPress={() => {}} accessible={false}>
          <View style={styles.content}>{children}</View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: {
    flex: 1,
    backgroundColor: color.scrim,
    alignItems: 'center',
    justifyContent: 'center',
    padding: space.page,
  },
  panel: {
    width: '100%',
    maxWidth: layout.popupMaxWidth,
    backgroundColor: color.field,
    borderRadius: radius.large,
    borderCurve: 'continuous',
    borderWidth: stroke.standard,
    borderColor: color.line.strong,
    boxShadow: [
      { offsetX: 0, offsetY: glow.popup.y, blurRadius: glow.popup.radius, color: glow.popup.color },
    ],
  },
  content: { padding: space.page, gap: space.m },
});
