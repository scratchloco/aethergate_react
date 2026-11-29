import {
  matchDurationLabel,
  matchEarlyEndLabel,
  matchResultLine,
  matchTitle,
  splitCommanderStats,
} from '../history';
import { NO_WINNER_PLAYER_ID, type CommanderCareerStat, type RecordedMatch } from '../recording';

function match(overrides: Partial<RecordedMatch> = {}): RecordedMatch {
  const seat = (i: number, name: string) => ({
    sortIndex: i,
    playerId: `p${i}`,
    displayName: name,
    startingLife: 40,
    finalLife: 0,
    toxicPoison: 0,
    lostToCommanderDamage: false,
    lostToToxicPoison: false,
  });
  return {
    id: 'm',
    sessionId: 's',
    startedAt: 0,
    endedAt: 60_000,
    winnerSeatIndex: 1,
    winnerPlayerId: 'p1',
    resultKind: 'lastStanding',
    seats: [seat(0, 'Ana'), seat(1, 'Bo')],
    ...overrides,
  };
}

describe('game history words', () => {
  it('formats durations like the Swift app', () => {
    const at = (s: number) => matchDurationLabel({ startedAt: 0, endedAt: s * 1000 });
    expect(at(45)).toBe('45 sec');
    expect(at(52 * 60)).toBe('52 min');
    expect(at(119 * 60)).toBe('119 min');
    expect(at(125 * 60)).toBe('2 hr 5 min');
  });

  it('names the winner, falling back to the seat index', () => {
    expect(matchResultLine(match())).toBe('Winner: Bo');
    expect(matchResultLine(match({ winnerPlayerId: 'gone' }))).toBe('Winner: Bo');
    expect(matchTitle(match({ winnerPlayerId: 'gone' }))).toBe('Match');
  });

  it('says Draw and explains early endings', () => {
    const draw = match({
      resultKind: 'draw',
      winnerSeatIndex: -1,
      winnerPlayerId: NO_WINNER_PLAYER_ID,
    });
    expect(matchResultLine(draw)).toBe('Draw');
    expect(matchTitle(draw)).toBe('Draw');
    expect(matchEarlyEndLabel(draw)).toBe('Draw, ended early');
    expect(matchEarlyEndLabel(match({ resultKind: 'chosenWinner' }))).toBe(
      'Winner picked, ended early',
    );
    expect(matchEarlyEndLabel(match())).toBeUndefined();
    expect(matchEarlyEndLabel(match({ resultKind: null }))).toBeUndefined();
  });

  it('splits commander stats into played with and lost to, best first', () => {
    const stat = (name: string, w: number, l: number, to: number): CommanderCareerStat => ({
      key: name,
      profileId: 'p',
      commanderCardId: name,
      commanderName: name,
      gamesPlayed: w + l,
      winsWith: w,
      lossesWith: l,
      lossesTo: to,
    });
    const { played, lostTo } = splitCommanderStats([
      stat('Zur', 1, 0, 0),
      stat('Atraxa', 3, 1, 0),
      stat('Krenko', 0, 0, 2),
    ]);
    expect(played.map((s) => s.commanderName)).toEqual(['Atraxa', 'Zur']);
    expect(lostTo.map((s) => s.commanderName)).toEqual(['Krenko']);
  });
});
