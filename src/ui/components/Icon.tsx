/**
 * One icon name list (06-design-system.md, "Icon"). iOS draws the SF Symbol through
 * expo-image. Android gets its Material Symbols with the Android step; until then it shows a
 * plain text stand-in so nothing is left blank.
 */
import { Image } from 'expo-image';
import { Platform, Text } from 'react-native';

const ICONS = {
  profile: { sf: 'person.crop.rectangle', fallback: '☺' },
  toxic: { sf: 'leaf.fill', fallback: '☘' },
  color: { sf: 'paintpalette.fill', fallback: '◐' },
  star: { sf: 'star.fill', fallback: '★' },
  starSlash: { sf: 'star.slash', fallback: '☆' },
  back: { sf: 'arrow.uturn.backward', fallback: '↩' },
  crown: { sf: 'crown.fill', fallback: '♛' },
  sparkle: { sf: 'sparkle', fallback: '✦' },
} as const;

export type IconName = keyof typeof ICONS;

type Props = { name: IconName; size: number; color: string };

export function Icon({ name, size, color }: Props) {
  const icon = ICONS[name];
  if (Platform.OS === 'ios') {
    return (
      <Image
        source={`sf:${icon.sf}`}
        style={{ width: size, height: size }}
        tintColor={color}
        contentFit="contain"
        accessible={false}
      />
    );
  }
  return (
    <Text
      allowFontScaling={false}
      style={{ fontSize: size * 0.85, lineHeight: size, color, textAlign: 'center', width: size }}
    >
      {icon.fallback}
    </Text>
  );
}
