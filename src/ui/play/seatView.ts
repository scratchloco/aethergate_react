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
  canRevive,
  commanderDamageDraftSlot,
  FALLBACK_DEATH_QUIP,
  hasPartnerCommander,
  isEliminated,
  isLostForGood,
  isToxicModeOpen,
  isTwoHeadedGiant,
  sideName,
  sideOf,
  teamIndexOf,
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
  /** Two-Headed Giant: "Team 1, Ana & Ben", for the screen reader. Empty otherwise. */
  teamLabel: string;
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
    teamLabel: '',
  };
  if (!game || !player) return base;

  const mode = game.commanderDamageMode;
  const toxicDraft = game.toxicDrafts[index];
  base.commanderModeOpen = mode !== undefined;
  base.toxicModeOpen = isToxicModeOpen(game);
  base.optionsOpen = game.expandedSeatOptionsIndices.includes(index);
  base.lostForGood = isLostForGood(player);
  if (isTwoHeadedGiant(game)) {
    base.teamLabel = `Team ${teamIndexOf(index) + 1}, ${sideName(game, sideOf(game, index))}`;
  }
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

  if (toxicDraft !== undefined) {
    base.role = 'toxicEditor';
    base.slot0 = toxicDraft;
  } else if (base.toxicModeOpen) {
    base.role = 'otherDuringToxic';
  }
  return base;
}

export type SeatControls = {
  /** The left and right halves take taps. */
  halvesEnabled: boolean;
  /** The tap chip shows. */
  showGlyphs: boolean;
  /** The faint - and + marks show. */
  showSigns: boolean;
};

/**
 * Which tap controls a seat shows. Life, commander damage and poison editors all show the
 * - and + marks; distraction free hides them on life seats only.
 */
export function seatControls(
  view: Pick<SeatView, 'role' | 'optionsOpen' | 'lostForGood'>,
  distractionFree: boolean,
): SeatControls {
  const editing = view.role === 'commanderEditor' || view.role === 'toxicEditor';
  const isFocus = view.role === 'incomingFocus' || view.role === 'outgoingFocus';
  const lifeHalves = !isFocus && !editing && !view.lostForGood;
  const halvesEnabled = !view.optionsOpen && (editing || lifeHalves);
  const showGlyphs = halvesEnabled && (editing || !distractionFree);
  return { halvesEnabled, showGlyphs, showSigns: showGlyphs };
}
