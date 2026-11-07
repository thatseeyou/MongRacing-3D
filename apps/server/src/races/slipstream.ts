import { BALANCE, isAirborne, type RacerView } from '@mong-racing/shared';

const drafting = (p: RacerView, others: RacerView[], tick: number) => !isAirborne(p, tick) && others.some(o => o !== p &&
  !isAirborne(o, tick) && o.s > p.s && o.s - p.s <= BALANCE.slipstream.rangeM && Math.abs(o.d - p.d) <= BALANCE.slipstream.lateralM);

export function updateDraft(players: RacerView[], tick: number): void {
  const active = players.filter(p => p.status === 'ACTIVE');
  const step = 1 / BALANCE.slipstream.chargeTicks;
  for (const p of active) p.draftCharge = Math.min(1, Math.max(0, p.draftCharge + (drafting(p, active, tick) ? step : -2 * step)));
}
