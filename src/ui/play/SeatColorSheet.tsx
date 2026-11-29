/**
 * Seat color: "Same color for outline and text", the seat outline color, and the life and
 * name color when they differ. Top right says Confirm when something changed, else Close.
 * Port of `colorEditorSheet` in `PlayerSeat+SeatOptions.swift`, with a palette in place of
 * the iOS color wheel.
 */
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { setSeatColors, type Player, type RGB } from '../../rules';
import { applyGame } from '../../state';
import { Sheet, SheetPage, Toggle } from '../components';
import { tapFeedback } from '../feedback';
import { color, maxFontScale, opacity, SEAT_PALETTE, space, stroke, tap, type } from '../theme';
import { hexToRgb, rgbToHex, sameColor } from './seatColors';

const SWATCH = tap.iconButton;

type Props = { player: Player | undefined; seatIndex: number; onClose: () => void };

export function SeatColorSheet({ player, seatIndex, onClose }: Props) {
  return (
    <Sheet visible={player !== undefined} onClose={onClose}>
      {player ? <ColorEditor player={player} seatIndex={seatIndex} onClose={onClose} /> : null}
    </Sheet>
  );
}

function ColorEditor({
  player,
  seatIndex,
  onClose,
}: {
  player: Player;
  seatIndex: number;
  onClose: () => void;
}) {
  const [original] = useState(() => ({
    stroke: player.seatStroke,
    text: player.seatTextMatchesStroke ? player.seatStroke : player.seatText,
    unified: player.seatTextMatchesStroke,
  }));
  const [unified, setUnified] = useState(original.unified);
  const [strokeColor, setStrokeColor] = useState<RGB>(original.stroke);
  const [textColor, setTextColor] = useState<RGB>(original.text);

  const hasChanges =
    !sameColor(strokeColor, original.stroke) ||
    (!unified && !sameColor(textColor, original.text)) ||
    unified !== original.unified;

  const confirm = () => {
    applyGame((g) =>
      setSeatColors(g, seatIndex, strokeColor, unified ? strokeColor : textColor, unified),
    );
    onClose();
  };

  return (
    <SheetPage
      title="Seat color"
      back={{ label: 'Cancel', onPress: onClose }}
      action={
        hasChanges
          ? { label: 'Confirm', onPress: confirm, accessibilityHint: 'Saves the seat colors' }
          : { label: 'Close', onPress: onClose }
      }
    >
      <Toggle
        label="Same color for outline and text"
        value={unified}
        tint={rgbToHex(strokeColor)}
        onChange={(on) => {
          setUnified(on);
          setTextColor(strokeColor);
        }}
      />
      <Swatches
        title="Seat outline"
        value={strokeColor}
        onChange={(c) => {
          setStrokeColor(c);
          if (unified) setTextColor(c);
        }}
      />
      {unified ? null : <Swatches title="Life & name" value={textColor} onChange={setTextColor} />}
    </SheetPage>
  );
}

/** Palette picker for one seat color (also used by the player editor). */
export function Swatches({
  title,
  value,
  onChange,
}: {
  title: string;
  value: RGB;
  onChange: (c: RGB) => void;
}) {
  const current = rgbToHex(value);
  const inPalette = SEAT_PALETTE.some((p) => p.hex === current);
  // A color picked on the old app (or a profile color) that is not in the palette stays choosable.
  const options = inPalette
    ? SEAT_PALETTE
    : [{ name: 'Current color', hex: current }, ...SEAT_PALETTE];
  return (
    <View style={styles.group}>
      <Text maxFontSizeMultiplier={maxFontScale} style={[type.rowTitle, styles.title]}>
        {title}
      </Text>
      <View style={styles.grid} accessibilityRole="radiogroup" accessibilityLabel={title}>
        {options.map((o) => {
          const selected = o.hex === current;
          return (
            <Pressable
              key={o.hex}
              accessibilityRole="radio"
              accessibilityLabel={o.name}
              accessibilityState={{ checked: selected }}
              onPress={() => {
                tapFeedback();
                onChange(hexToRgb(o.hex));
              }}
              style={({ pressed }) => [
                styles.ring,
                selected && { borderColor: o.hex },
                pressed && styles.pressed,
              ]}
            >
              <View style={[styles.swatch, { backgroundColor: o.hex }]} />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: space.m },
  title: { color: color.text.primary },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s },
  ring: {
    width: SWATCH,
    height: SWATCH,
    borderRadius: SWATCH / 2,
    borderWidth: stroke.selected,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatch: {
    width: SWATCH - space.m,
    height: SWATCH - space.m,
    borderRadius: (SWATCH - space.m) / 2,
  },
  pressed: { opacity: opacity.pressed },
});
