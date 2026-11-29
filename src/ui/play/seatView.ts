/**
 * What one seat shows, read from the table in one go. Port of the seat state checks in
 * `PlayerSeat+CommanderDamage.swift`, `PlayerSeat+Toxic.swift` and `PlayerSeat+Death.swift`
 * (03-screens-and-flows.md, "Seat content by state").
 *
 * Every field is a plain value (or the player object, which only changes when that player
 * does), so a seat can subscribe with a shallow compare and skip redraws when another seat
 * changes.
 */
import {
  canMergeCommanderDamage,
  canRevive,
  commanderDamageDraftSlot,
  FALLBACK_DEATH_QUIP,
  hasPartnerCommander,
  isEliminated,
  type GameState,
  type Player,
} from '../../rules';
import type { SeatRoleKind } from './swipe';

export type SeatView = {
  player: Player | undefined;
  role: SeatRoleKind;
  commanderModeOpen: boolean;
  toxicModeOpen: boolean;
  optionsOpen: boolean;
  /** Commander editor: the source has a partner, so two bands show. */
  partner: boolean;
  /** Commander editor: the seat whose commander damage this is (what the + splits). */
  sourceIndex: number;
  /** Commander editor: the source was split with the +, so a − can merge it back. */
  canMerge: boolean;
  /** Draft numbers (commander slots, or the poison draft in slot0). */
  slot0: number;
  slot1: number;
  slot0Label: string;
  slot1Label: string;
  /** Commander editor: "-> Target" or "Source dealing damage to Target". */
  caption: string;
  /** Knocked out (not waiting on "Did you Die?"). */
  knockedOut: boolean;
  lostForGood: boolean;
  quip: string;
  canRevive: boolean;
  playerCount: number;
};

function cardLabel(name: string | undefined, fallback: string): string {
  const t = name?.trim() ?? '';
  return t.length > 0 ? t : fallback;
}

export function seatView(game: GameState | undefined, index: number): SeatView {
  const player = game?.players[index];
  const base: SeatView = {
    player,
    role: 'normal',
    commanderModeOpen: false,
    toxicModeOpen: false,
    optionsOpen: false,
    partner: false,
    sourceIndex: -1,
    canMerge: false,
    slot0: 0,
    slot1: 0,
    slot0Label: '',
    slot1Label: '',
    caption: '',
    knockedOut: false,
    lostForGood: false,
    quip: '',
    canRevive: false,
    playerCount: game?.players.length ?? 0,
  };
  if (!game || !player) return base;

  const mode = game.commanderDamageMode;
  const toxicSeat = game.toxicModeSeatIndex;
  base.commanderModeOpen = mode !== undefined;
  base.toxicModeOpen = toxicSeat !== undefined;
  base.optionsOpen = game.expandedSeatOptionsIndex === index;
  base.lostForGood = player.lostToCommanderDamage || player.lostToToxicPoison;
  base.knockedOut = isEliminated(player);
  if (base.knockedOut) {
    base.quip = game.deathQuips[player.id] ?? FALLBACK_DEATH_QUIP;
    base.canRevive = canRevive(game, player.id);
  }

  if (mode) {
    const focus = mode.kind === 'incoming' ? mode.targetIndex : mode.sourceIndex;
    if (focus === index) {
      base.role = mode.kind === 'incoming' ? 'incomingFocus' : 'outgoingFocus';
      return base;
    }
    const source = mode.kind === 'incoming' ? player : game.players[mode.sourceIndex];
    const focusPlayer = game.players[focus];
    if (!source || !focusPlayer) return base;
    base.role = 'commanderEditor';
    base.partner = hasPartnerCommander(source);
    base.sourceIndex = mode.kind === 'incoming' ? index : mode.sourceIndex;
    base.canMerge = canMergeCommanderDamage(source);
    base.slot0 = commanderDamageDraftSlot(game, index, 0);
    base.slot1 = base.partner ? commanderDamageDraftSlot(game, index, 1) : 0;
    base.slot0Label = cardLabel(source.commander?.name, 'Commander');
    base.slot1Label = cardLabel(source.partner?.name, 'Partner');
    base.caption =
      mode.kind === 'incoming'
        ? `→ ${focusPlayer.name}`
        : `${source.name} dealing damage to ${player.name}`;
    return base;
  }

  if (toxicSeat !== undefined) {
    if (toxicSeat === index) {
      base.role = 'toxicEditor';
      base.slot0 = game.toxicDraft;
    } else {
      base.role = 'otherDuringToxic';
    }
  }
  return base;
}
