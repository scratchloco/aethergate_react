/**
 * The grid that slides up from a seat (swipe up). Port of `SeatOptionsGridPanel.swift`.
 * No linked profile: Profile, Toxic / Resign, Color. Linked profile: Profile, Toxic, Resign /
 * Color, Commander, (empty). Icon only in distraction free.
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

export type SeatOption = 'profile' | 'toxic' | 'resign' | 'color' | 'commander';

type Props = {
  textColor: string;
  strokeColor: string;
  iconOnly: boolean;
  linkedProfile: boolean;
  commanderName?: string;
  /** Buttons work only when the grid is fully open. */
  enabled: boolean;
  toxicDisabled: boolean;
  fontScale: number;
  onSelect: (option: SeatOption) => void;
};

function SeatOptionsPanelView({
  textColor,
  strokeColor,
  iconOnly,
  linkedProfile,
  commanderName,
  enabled,
  toxicDisabled,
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
  const commanderTitle = commanderName?.trim() ? commanderName.trim() : 'Commander';
  const commander = cell('commander', commanderTitle, sf('starSlash', textColor), textColor, {
    label: 'Commander',
    hint: 'Add a favorite commander, or clear the current commander.',
  });

  const vLine = <View style={[styles.vLine, { backgroundColor: textColor }]} />;
  const hLine = <View style={[styles.hLine, { backgroundColor: textColor }]} />;

  return (
    <View style={styles.grid} pointerEvents={enabled ? 'auto' : 'none'}>
      {linkedProfile ? (
        <>
          <View style={styles.row}>
            {profile}
            {vLine}
            {toxic}
            {vLine}
            {resign}
          </View>
          {hLine}
          <View style={styles.row}>
            {colorCell}
            {vLine}
            {commander}
            {vLine}
            <View style={styles.cell} />
          </View>
        </>
      ) : (
        <>
          <View style={styles.row}>
            {profile}
            {vLine}
            {toxic}
          </View>
          {hLine}
          <View style={styles.row}>
            {resign}
            {vLine}
            {colorCell}
          </View>
        </>
      )}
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
