/**
 * Saved players, pods and finished games: lists for the pickers and managers, the player and
 * pod editors, linking a seat at the table to a saved player, and Game History.
 */
import { applySavedProfileToSeat, type CommanderCareerStat, type RecordedMatch } from '../rules';
import { getMatch, listCommanderStats, listMatches } from '../storage/matches';
import {
  deleteProfile,
  getProfile,
  listProfiles,
  saveProfile,
  type PlayerProfile,
  type PlayerProfileInput,
} from '../storage/profiles';
import { deletePod, getPod, listPods, savePod, type Pod, type PodInput } from '../storage/pods';
import { getLastPodId, setLastPodId } from '../storage/sessionPrefs';
import { profileLinkedToSeat } from '../services/telemetry';
import { applyGame } from './gameStore';
import { services } from './services';
import { syncUserPropertiesNow } from './telemetryWiring';

export function savedPlayers(): PlayerProfile[] {
  return listProfiles(services().db);
}

export function savedPods(): Pod[] {
  return listPods(services().db);
}

/** Adds a player with just a name (default colors). Undefined when the name is empty. */
export function addPlayer(name: string): PlayerProfile | undefined {
  const saved = saveProfile(services().db, { displayName: name });
  syncUserPropertiesNow();
  return saved;
}

/** Saves a pod. Like the Swift pod editor, a saved pod also becomes the last pod. */
export function savePodAndRemember(input: PodInput): Pod {
  const { db, kv } = services();
  const pod = savePod(db, input);
  setLastPodId(kv, pod.id);
  syncUserPropertiesNow();
  return pod;
}

/** Seat options > Profile: the seat takes the saved player's name, link and colors. */
export function linkSeatToPlayer(seatIndex: number, profileId: string): boolean {
  const profile = getProfile(services().db, profileId);
  if (!profile) return false;
  applyGame((g) => applySavedProfileToSeat(g, seatIndex, profile), {
    after: (_, next) => profileLinkedToSeat(seatIndex, next, 'seat_options'),
  });
  return true;
}

/** Seat count line for a pod: "4 seats", "1 seat". Counts only seats with a player. */
export function podSeatCaption(pod: Pod): string {
  const n = pod.seatProfileIds.filter((id) => id !== undefined).length;
  return `${n} ${n === 1 ? 'seat' : 'seats'}`;
}

export type { PlayerProfile, PlayerProfileInput, Pod };

// ---- Player Manager and Pod Manager (Settings > People and Pods) ----

export function savedPlayer(id: string): PlayerProfile | undefined {
  return getProfile(services().db, id);
}

/** Player editor Save. Never changes career numbers. Undefined when the name is empty. */
export function savePlayer(input: PlayerProfileInput): PlayerProfile | undefined {
  const saved = saveProfile(services().db, input);
  syncUserPropertiesNow();
  return saved;
}

/** Deletes a saved player (not the core "Me" player). Their pod seats become empty. */
export function deletePlayer(id: string): boolean {
  const deleted = deleteProfile(services().db, id);
  syncUserPropertiesNow();
  return deleted;
}

/** A player's commander stats for the editor's "Recorded games". */
export function playerCommanderStats(profileId: string): CommanderCareerStat[] {
  return listCommanderStats(services().db, profileId);
}

export function savedPod(id: string): Pod | undefined {
  return getPod(services().db, id);
}

/** Deletes a pod; forgets it as the last pod if it was. */
export function deletePodAndForget(id: string): void {
  const { db, kv } = services();
  deletePod(db, id);
  if (getLastPodId(kv) === id) setLastPodId(kv, undefined);
  syncUserPropertiesNow();
}

// ---- Game History ----

export function finishedGames(): RecordedMatch[] {
  return listMatches(services().db);
}

export function finishedGame(id: string): RecordedMatch | undefined {
  return getMatch(services().db, id);
}
