/**
 * The grid that slides up from a seat (swipe up). Port of `SeatOptionsGridPanel.swift`.
 * Profile, Partner, Color / Resign, Toxic (step 13 swapped Toxic and Color). Icon only in distraction free. Swift added a
 * Commander cell for linked profiles; commander selection is not part of the rebuild.
 * Partner (step 11) splits the seat's commander damage into two trackers, or merges them back.
 */
import { Image } from 'expo-image';
import { memo, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Icon, type IconName } from '../components';
import { opacity, roundedFamily, space } from '../theme';
import { SeatButton } from './SeatButton';

const DIVIDER = 1.2;
const ICON = 30;
const LABEL = 12;

export type SeatOption = 'profile' | 'partner' | 'toxic' | 'resign' | 'color';

type Props = {
  textColor: string;
  strokeColor: string;
  iconOnly: boolean;
  linkedProfile: boolean;
  /** Buttons work only when the grid is fully open. */
  enabled: boolean;
  toxicDisabled: boolean;
  /** The seat already tracks two commanders, so the cell offers to remove the partner. */
  hasPartner: boolean;
  /** A partner card set the second commander; it cannot be removed here. */
  partnerDisabled: boolean;
  fontScale: number;
  onSelect: (option: SeatOption) => void;
};

function SeatOptionsPanelView({
  textColor,
  strokeColor,
  iconOnly,
  linkedProfile,
  enabled,
  toxicDisabled,
  hasPartner,
  partnerDisabled,
  fontScale,
  onSelect,
}: Props) {
  const iconSize = ICON * fontScale * (iconOnly ? 1.15 : 1);
  const labelSize = LABEL * fontScale;

  const cell = (
    option: SeatOption,
    label: string,
    icon: ReactNode,
    tint: string,
    a11y: { label: string; hint?: string },
    disabled = false,
  ) => (
    <SeatButton
      style={[styles.cell, disabled && { opacity: opacity.disabled }]}
      enabled={enabled && !disabled}
      onPress={() => onSelect(option)}
      accessibilityLabel={a11y.label}
      accessibilityHint={a11y.hint}
    >
      {icon}
      {iconOnly ? null : (
        <Text
          allowFontScaling={false}
          numberOfLines={2}
          adjustsFontSizeToFit
          minimumFontScale={0.72}
          style={[styles.label, { color: tint, fontSize: labelSize }]}
        >
          {label}
        </Text>
      )}
    </SeatButton>
  );
  const sf = (name: IconName, tint: string) => <Icon name={name} size={iconSize} color={tint} />;

  const profile = cell('profile', 'Profile', sf('profile', textColor), textColor, {
    label: 'Profile',
    hint: linkedProfile
      ? 'Open profile details and stats, or switch to a different player.'
      : 'Choose a saved player or create a new one.',
  });
  const partner = cell(
    'partner',
    hasPartner ? 'Remove Partner' : 'Add Partner',
    sf(hasPartner ? 'partnerRemove' : 'partner', textColor),
    textColor,
    hasPartner
      ? {
          label: 'Remove partner commander',
          hint: 'Goes back to one commander damage tracker. Partner damage is added to the first.',
        }
      : {
          label: 'Add partner commander',
          hint: 'Tracks commander damage from this seat per commander. Damage so far stays on the first.',
        },
    partnerDisabled,
  );
  const toxic = cell(
    'toxic',
    'Toxic',
    sf('toxic', textColor),
    textColor,
    { label: 'Toxic', hint: 'Opens toxic and poison counters for this seat.' },
    toxicDisabled,
  );
  const resign = cell(
    'resign',
    'Resign',
    <Image
      source={require('../../../assets/images/resign-skull.png')}
      style={{ width: iconSize * 1.1, height: iconSize * 1.1 }}
      tintColor={textColor}
      contentFit="contain"
      accessible={false}
    />,
    textColor,
    { label: 'Resign', hint: 'Concede and mark this player eliminated.' },
  );
  const colorCell = cell('color', 'Color', sf('color', strokeColor), strokeColor, {
    label: 'Change seat color',
  });
  const vLine = <View style={[styles.vLine, { backgroundColor: textColor }]} />;
  const hLine = <View style={[styles.hLine, { backgroundColor: textColor }]} />;

  return (
    <View style={styles.grid} pointerEvents={enabled ? 'auto' : 'none'}>
      <View style={styles.row}>
        {profile}
        {vLine}
        {partner}
        {vLine}
        {colorCell}
      </View>
      {hLine}
      <View style={styles.row}>
        {resign}
        {vLine}
        {toxic}
      </View>
    </View>
  );
}

export const SeatOptionsPanel = memo(SeatOptionsPanelView);

const styles = StyleSheet.create({
  grid: { flex: 1 },
  row: { flex: 1, flexDirection: 'row' },
  cell: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.s },
  label: {
    fontFamily: roundedFamily,
    fontWeight: '600',
    textAlign: 'center',
    paddingHorizontal: space.xs,
  },
  vLine: { width: DIVIDER },
  hLine: { height: DIVIDER },
});
