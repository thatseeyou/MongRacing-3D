import { BALANCE, type ItemId, type RacerView } from '@mong-racing/shared';

export function probabilityGroup(player: RacerView, players: RacerView[]): keyof typeof BALANCE.items.weightsPercent {
  const active = players.filter(p => p.status === 'ACTIVE').sort((a, b) => b.s - a.s || a.slot - b.slot);
  if (active.length <= 1) return 'solo';
  const q = active.findIndex(p => p.memberId === player.memberId) / (active.length - 1);
  return q <= 1 / 3 ? 'front' : q <= 2 / 3 ? 'middle' : 'back';
}

export function drawItem(group: keyof typeof BALANCE.items.weightsPercent, roll: number): ItemId {
  if (!Number.isInteger(roll) || roll < 0 || roll >= 100) throw new RangeError('Item roll must be 0..99');
  let threshold = 0;
  for (const [item, weight] of Object.entries(BALANCE.items.weightsPercent[group])) {
    threshold += weight;
    if (roll < threshold) return item as ItemId;
  }
  throw new RangeError('Invalid item weights');
}
