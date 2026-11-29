/**
 * Words for Game History and the player editor's stats. Ported from `GameHistoryView.swift`
 * and `ProfileEditorSheet` in `ProfilePodEditors.swift`.
 */
import {
  isDrawMatch,
  resultKindOf,
  type CommanderCareerStat,
  type RecordedMatch,
} from './recording';

/** The winner's name: by player id, else by seat index, else "Unknown". */
export function matchWinnerName(match: RecordedMatch): string {
  const byId = match.seats.find((s) => s.playerId === match.winnerPlayerId);
  if (byId) return byId.displayName;
  const sorted = [...match.seats].sort((a, b) => a.sortIndex - b.sortIndex);
  return sorted[match.winnerSeatIndex]?.displayName ?? 'Unknown';
}

/** List row line: "Winner: Ana" or "Draw". */
export function matchResultLine(match: RecordedMatch): string {
  return isDrawMatch(match) ? 'Draw' : `Winner: ${matchWinnerName(match)}`;
}

/** Detail title: "Draw", the winner's name, or "Match". */
export function matchTitle(match: RecordedMatch): string {
  if (isDrawMatch(match)) return 'Draw';
  return match.seats.find((s) => s.playerId === match.winnerPlayerId)?.displayName ?? 'Match';
}

/** "45 sec", "52 min", "2 hr 5 min" (minutes up to 119, then hours). */
export function matchDurationLabel(match: Pick<RecordedMatch, 'startedAt' | 'endedAt'>): string {
  const seconds = Math.max(0, (match.endedAt - match.startedAt) / 1000);
  if (seconds < 60) return `${Math.floor(seconds)} sec`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 120) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} hr ${minutes % 60} min`;
}

/** Detail "Result" line for games ended early with "Who won?"; undefined for last standing. */
export function matchEarlyEndLabel(match: RecordedMatch): string | undefined {
  if (resultKindOf(match) === 'lastStanding') return undefined;
  return isDrawMatch(match) ? 'Draw, ended early' : 'Winner picked, ended early';
}

/** Most wins first, then most losses with, then most losses to, then A to Z. */
export function sortCommanderStats(stats: readonly CommanderCareerStat[]): CommanderCareerStat[] {
  return [...stats].sort(
    (a, b) =>
      b.winsWith - a.winsWith ||
      b.lossesWith - a.lossesWith ||
      b.lossesTo - a.lossesTo ||
      a.commanderName.localeCompare(b.commanderName, undefined, { sensitivity: 'base' }),
  );
}

/** "Your commanders" (played with) and "Commanders you lost to". */
export function splitCommanderStats(stats: readonly CommanderCareerStat[]): {
  played: CommanderCareerStat[];
  lostTo: CommanderCareerStat[];
} {
  const sorted = sortCommanderStats(stats);
  return {
    played: sorted.filter((s) => s.winsWith > 0 || s.lossesWith > 0),
    lostTo: sorted.filter((s) => s.lossesTo > 0),
  };
}
