/**
 * The shortcut wheel from holding the hub button. Port of `HubActionWheelOverlay.swift`:
 * a dim, the shortcuts on a ring around the hub (first at the top, then clockwise), a
 * "Shortcuts" badge in the middle and the game clock above. Buttons fly out from the hub with
 * a playful spring, one after another. Tap outside to close.
 *
 * Drawn upright in portrait (not turned with the table), like the Swift app.
 */
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, {
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
} from 'react-native-reanimated';

import { formatGameClock } from '../../rules';
import { useVoiceText, type WheelShortcut } from '../../state';
import { Icon, type IconName } from '../components';
import { tapFeedback } from '../feedback';
import {
  alpha,
  color,
  maxFontScale,
  motion,
  numbers,
  opacity,
  radius,
  roundedFamily,
  space,
  springs,
  stroke,
  type,
} from '../theme';
import {
  WHEEL_BADGE,
  WHEEL_BUTTON,
  WHEEL_CLOCK_HEIGHT,
  wheelClockCenter,
  wheelPlacements,
  type Point,
} from './wheelGeometry';

/** Black at 72% (the hint preview uses 35%). */
const DIM = alpha(color.field, 0.72);
const PREVIEW_DIM = alpha(color.field, 0.35);
/** First button starts 30 ms after opening, then 50 ms apart (Swift). */
const STAGGER_START_MS = 30;
const STAGGER_STEP_MS = 50;

const SHORTCUTS: Record<WheelShortcut, { title: string; icon: IconName }> = {
  dice: { title: 'Dice', icon: 'dice' },
  pace: { title: 'Pace', icon: 'pace' },
  rematch: { title: 'Rematch', icon: 'rematch' },
  timer: { title: 'Timer', icon: 'timer' },
  goFirst: { title: 'Go first', icon: 'crown' },
};

type Props = {
  shortcuts: WheelShortcut[];
  center: Point | undefined;
  /** Game start (ms), for the clock. */
  startedAt: number;
  /** Not tappable, lighter dim, no clock (the first-time hint). */
  preview?: boolean;
  onSelect: (shortcut: WheelShortcut) => void;
  onClose: () => void;
};

export function ShortcutWheel({ shortcuts, center, startedAt, preview, onSelect, onClose }: Props) {
  const t = useVoiceText();
  const { width, height } = useWindowDimensions();
  const hub = center ?? { x: width / 2, y: height / 2 };
  const points = wheelPlacements(shortcuts.length, hub);
  const clock = wheelClockCenter(hub, height);

  return (
    <Animated.View
      entering={FadeIn.duration(motion.fade.duration)}
      exiting={FadeOut.duration(motion.fade.duration)}
      style={StyleSheet.absoluteFill}
      pointerEvents={preview ? 'none' : 'auto'}
      accessibilityLabel={preview ? 'Hub shortcut preview' : 'Shortcut wheel'}
    >
      <Pressable
        style={[StyleSheet.absoluteFill, { backgroundColor: preview ? PREVIEW_DIM : DIM }]}
        onPress={() => {
          tapFeedback();
          onClose();
        }}
        accessibilityRole="button"
        accessibilityLabel="Close shortcuts"
      />
      {shortcuts.length === 0 ? (
        <View style={[StyleSheet.absoluteFill, styles.centered]} pointerEvents="none">
          <Text maxFontSizeMultiplier={maxFontScale} style={[type.rowTitle, styles.secondary]}>
            {t.wheelEmpty}
          </Text>
        </View>
      ) : (
        <>
          {preview ? null : <GameClock startedAt={startedAt} center={clock} />}
          <Badge center={hub} />
          {shortcuts.map((s, i) => (
            <WheelButton
              key={s}
              shortcut={s}
              from={hub}
              to={points[i]}
              index={i}
              disabled={preview}
              onPress={() => {
                tapFeedback();
                onSelect(s);
              }}
            />
          ))}
        </>
      )}
    </Animated.View>
  );
}

function WheelButton({
  shortcut,
  from,
  to,
  index,
  disabled,
  onPress,
}: {
  shortcut: WheelShortcut;
  from: Point;
  to: Point;
  index: number;
  disabled?: boolean;
  onPress: () => void;
}) {
  const reduceMotion = useReducedMotion();
  const open = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => {
    if (reduceMotion) return;
    open.set(withDelay(STAGGER_START_MS + index * STAGGER_STEP_MS, withSpring(1, springs.playful)));
  }, [open, index, reduceMotion]);
  const dx = from.x - to.x;
  const dy = from.y - to.y;
  const fly = useAnimatedStyle(() => {
    const p = open.get();
    return {
      opacity: Math.min(1, Math.max(0, p)),
      transform: [
        { translateX: dx * (1 - p) },
        { translateY: dy * (1 - p) },
        { scale: 0.12 + 0.88 * p },
      ],
    };
  });
  const info = SHORTCUTS[shortcut];
  return (
    <Animated.View
      style={[
        styles.buttonSlot,
        { left: to.x - WHEEL_BUTTON.width / 2, top: to.y - WHEEL_BUTTON.height / 2 },
        fly,
      ]}
    >
      <Pressable
        disabled={disabled}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={info.title}
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}
      >
        <Icon name={info.icon} size={26} color={color.accent} />
        <Text
          maxFontSizeMultiplier={1.2}
          numberOfLines={1}
          adjustsFontSizeToFit
          style={[type.caption, styles.buttonLabel]}
        >
          {info.title}
        </Text>
      </Pressable>
    </Animated.View>
  );
}

function Badge({ center }: { center: Point }) {
  return (
    <Animated.View
      entering={FadeIn.duration(motion.fade.duration)}
      pointerEvents="none"
      style={[styles.badge, { left: center.x - WHEEL_BADGE / 2, top: center.y - WHEEL_BADGE / 2 }]}
    >
      <Icon name="shortcuts" size={26} color={color.accent} />
      <Text
        maxFontSizeMultiplier={1.2}
        numberOfLines={1}
        adjustsFontSizeToFit
        style={[type.caption, styles.badgeLabel]}
      >
        Shortcuts
      </Text>
    </Animated.View>
  );
}

function GameClock({ startedAt, center }: { startedAt: number; center: Point }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const text = formatGameClock((now - startedAt) / 1000);
  return (
    <Animated.View
      entering={FadeIn.duration(motion.fade.duration)}
      pointerEvents="none"
      style={[styles.clock, { top: center.y - WHEEL_CLOCK_HEIGHT / 2 }]}
      accessible
      accessibilityLabel={`Game time ${text}`}
    >
      <Text maxFontSizeMultiplier={1.2} style={[type.badge, styles.secondary]}>
        Game time
      </Text>
      <Text
        allowFontScaling={false}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.6}
        style={[styles.clockText, numbers]}
      >
        {text}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  centered: { alignItems: 'center', justifyContent: 'center' },
  secondary: { color: color.text.secondary },
  buttonSlot: { position: 'absolute', width: WHEEL_BUTTON.width, height: WHEEL_BUTTON.height },
  button: {
    flex: 1,
    gap: space.s,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.xs,
    borderRadius: radius.large,
    borderCurve: 'continuous',
    borderWidth: stroke.standard,
    borderColor: color.line.standard,
    backgroundColor: color.field,
  },
  pressed: { opacity: opacity.pressed },
  buttonLabel: { color: color.accent, fontWeight: '700' },
  badge: {
    position: 'absolute',
    width: WHEEL_BADGE,
    height: WHEEL_BADGE,
    borderRadius: WHEEL_BADGE / 2,
    borderWidth: stroke.standard,
    borderColor: color.line.standard,
    backgroundColor: alpha(color.field, 0.92),
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xs,
    paddingHorizontal: space.s,
  },
  badgeLabel: { color: color.text.secondary, fontWeight: '700' },
  clock: {
    position: 'absolute',
    left: space.l,
    right: space.l,
    height: WHEEL_CLOCK_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xxs,
  },
  clockText: {
    fontFamily: roundedFamily,
    fontSize: 34,
    fontWeight: '800',
    color: color.accent,
  },
});
