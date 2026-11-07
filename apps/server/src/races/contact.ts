import { BALANCE, clampToRoad, type CourseSampler, type RacerView } from '@mong-racing/shared';

export function resolveContact(players: RacerView[], road: Pick<CourseSampler, 'widthAt'>): void {
  const active = players.filter(p => p.status === 'ACTIVE').sort((a, b) => a.slot - b.slot);
  const used = new Map(active.map(p => [p.memberId, 0]));
  const diameter = BALANCE.movement.collisionRadiusM * 2;
  for (let pass = 0; pass < BALANCE.movement.contactPasses; pass++) {
    for (let i = 0; i < active.length; i++) for (let j = i + 1; j < active.length; j++) {
      const a = active[i]!, b = active[j]!;
      const ds = Math.abs(a.s - b.s);
      if (ds >= diameter) continue;
      const overlap = Math.sqrt(diameter ** 2 - ds ** 2) - Math.abs(a.d - b.d);
      if (overlap <= 0) continue;
      const direction = b.d >= a.d ? 1 : -1;
      correct(a, -direction * overlap / 2, used, road);
      correct(b, direction * overlap / 2, used, road);
    }
  }
}

function correct(player: RacerView, delta: number, used: Map<string, number>, road: Pick<CourseSampler, 'widthAt'>): void {
  const spent = used.get(player.memberId)!;
  const amount = Math.min(Math.abs(delta), BALANCE.movement.contactMaxCorrectionPerPlayerPerTickM - spent);
  const before = player.d;
  Object.assign(player, clampToRoad(before + Math.sign(delta) * amount, player.vD, road.widthAt(player.s)));
  used.set(player.memberId, spent + Math.abs(player.d - before));
}
