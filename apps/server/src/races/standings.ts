import { BALANCE, type RacerView, type ResultEntry } from '@mong-racing/shared';

export function orderPlayers(players: RacerView[]): RacerView[] {
  const finished = players.filter(p => p.status === 'FINISHED').sort((a, b) => a.finishTimeMs! - b.finishTimeMs! || a.slot - b.slot);
  let groupTime = -Infinity, rank = 0;
  finished.forEach((p, index) => {
    if (p.finishTimeMs! - groupTime > BALANCE.race.finishTieToleranceMs) { groupTime = p.finishTimeMs!; rank = index + 1; }
    p.finishRank = rank;
  });
  finished.sort((a, b) => a.finishRank! - b.finishRank! || a.slot - b.slot);
  const rest = players.filter(p => p.status !== 'FINISHED').sort((a, b) =>
    Number(a.status === 'DNF') - Number(b.status === 'DNF') || b.s - a.s || a.slot - b.slot);
  const ordered = [...finished, ...rest];
  ordered.forEach((p, i) => { p.liveOrder = i + 1; });
  return ordered;
}

export function resultEntries(players: RacerView[]): ResultEntry[] {
  return orderPlayers(players).map(p => ({ memberId: p.memberId, displayNumber: p.displayNumber,
    nickname: p.nickname, vehicleId: p.vehicleId, characterId: p.characterId, rank: p.finishRank, finishTimeMs: p.finishTimeMs,
    finalS: p.s, status: p.status as 'FINISHED' | 'DNF', dnfReason: p.dnfReason }));
}
