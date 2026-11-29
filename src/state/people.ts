/**
 * Saved players and pods as the launch flow needs them: lists for the pickers, adding a
 * player by name, saving a pod, and linking a seat at the table to a saved player.
 * The full Player and Pod editors arrive with the settings step.
 */
import { applySavedProfileToSeat } from '../rules';
import { getProfile, listProfiles, saveProfile, type PlayerProfile } from '../storage/profiles';
import { listPods, savePod, type Pod, type PodInput } from '../storage/pods';
import { setLastPodId } from '../storage/sessionPrefs';
import { applyGame } from './gameStore';
import { services } from './services';

export function savedPlayers(): PlayerProfile[] {
  return listProfiles(services().db);
}

export function savedPods(): Pod[] {
  return listPods(services().db);
}

/** Adds a player with just a name (default colors). Undefined when the name is empty. */
export function addPlayer(name: string): PlayerProfile | undefined {
  return saveProfile(services().db, { displayName: name });
}

/** Saves a pod. Like the Swift pod editor, a saved pod also becomes the last pod. */
export function savePodAndRemember(input: PodInput): Pod {
  const { db, kv } = services();
  const pod = savePod(db, input);
  setLastPodId(kv, pod.id);
  return pod;
}

/** Seat options > Profile: the seat takes the saved player's name, link and colors. */
export function linkSeatToPlayer(seatIndex: number, profileId: string): boolean {
  const profile = getProfile(services().db, profileId);
  if (!profile) return false;
  applyGame((g) => applySavedProfileToSeat(g, seatIndex, profile));
  return true;
}

/** Seat count line for a pod: "4 seats", "1 seat". Counts only seats with a player. */
export function podSeatCaption(pod: Pod): string {
  const n = pod.seatProfileIds.filter((id) => id !== undefined).length;
  return `${n} ${n === 1 ? 'seat' : 'seats'}`;
}

export type { PlayerProfile, Pod };
