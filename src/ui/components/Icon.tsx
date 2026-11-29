/**
 * One icon name list (06-design-system.md, "Icon"). iOS draws the SF Symbol through
 * expo-image. Android gets its Material Symbols with the Android step; until then it shows a
 * plain text stand-in so nothing is left blank. A few icons are our own SVGs (`asset`), drawn
 * on both platforms and tinted like the rest.
 */
import { Image } from 'expo-image';
import { Platform, Text } from 'react-native';

const ICONS = {
  profile: { sf: 'person.crop.rectangle', fallback: '☺' },
  /** Casper's poison drop (step 13), 600 x 1059.7: drawn at the full height, narrower. */
  toxic: { asset: require('../../../assets/icons/poison.svg'), aspect: 600 / 1059.7 },
  color: { sf: 'paintpalette.fill', fallback: '◐' },
  star: { sf: 'star.fill', fallback: '★' },
  starSlash: { sf: 'star.slash', fallback: '☆' },
  back: { sf: 'arrow.uturn.backward', fallback: '↩' },
  crown: { sf: 'crown.fill', fallback: '♛' },
  sparkle: { sf: 'sparkle', fallback: '✦' },
  close: { sf: 'xmark.circle.fill', fallback: '✕' },
  draw: { sf: 'equal.circle.fill', fallback: '=' },
  skip: { sf: 'forward.fill', fallback: '»' },
  dice: { sf: 'dice.fill', fallback: '⚄' },
  pace: { sf: 'bubble.left.and.bubble.right.fill', fallback: '❝' },
  rematch: { sf: 'arrow.counterclockwise.circle.fill', fallback: '↺' },
  timer: { sf: 'timer', fallback: '◷' },
  chevron: { sf: 'chevron.right', fallback: '›' },
  check: { sf: 'checkmark.circle.fill', fallback: '✓' },
  reorder: { sf: 'arrow.up.arrow.down.circle.fill', fallback: '⇅' },
  shortcuts: { sf: 'circle.grid.cross.fill', fallback: '✚' },
  chevronBack: { sf: 'chevron.left', fallback: '‹' },
  resume: { sf: 'arrow.counterclockwise.circle.fill', fallback: '↺' },
  playPod: { sf: 'play.circle.fill', fallback: '▶' },
  newGame: { sf: 'slider.horizontal.3', fallback: '☰' },
  pod: { sf: 'rectangle.stack.person.crop', fallback: '☷' },
  podEmpty: { sf: 'person.3.fill', fallback: '☷' },
  settings: { sf: 'gearshape.fill', fallback: '⚙' },
  pencil: { sf: 'pencil', fallback: '✎' },
  plus: { sf: 'plus', fallback: '+' },
  minus: { sf: 'minus', fallback: '−' },
  addPerson: { sf: 'person.crop.circle.badge.plus', fallback: '+' },
  selected: { sf: 'checkmark', fallback: '✓' },
  trash: { sf: 'trash', fallback: '✕' },
  moveUp: { sf: 'arrow.up', fallback: '↑' },
  moveDown: { sf: 'arrow.down', fallback: '↓' },
  players: { sf: 'person.3.fill', fallback: '☷' },
  history: { sf: 'clock.arrow.circlepath', fallback: '◷' },
  partner: { sf: 'person.2.fill', fallback: '⚇' },
  partnerRemove: { sf: 'person.2.slash', fallback: '⚇' },
} as const satisfies Record<string, SymbolIcon | AssetIcon>;

type SymbolIcon = { sf: string; fallback: string };
type AssetIcon = { asset: number; aspect: number };

export type IconName = keyof typeof ICONS;

type Props = { name: IconName; size: number; color: string };

export function Icon({ name, size, color }: Props) {
  const icon: SymbolIcon | AssetIcon = ICONS[name];
  if ('asset' in icon) {
    return (
      <Image
        source={icon.asset}
        style={{ width: size * icon.aspect, height: size }}
        tintColor={color}
        contentFit="contain"
        accessible={false}
      />
    );
  }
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
