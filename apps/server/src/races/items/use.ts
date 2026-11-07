import { randomUUID } from 'node:crypto';
import { BALANCE, type ItemId, type RacerView, type InkView, type WispView, type RaceEvent } from '@mong-racing/shared';

export type Entities = { inks: InkView[]; wisps: WispView[] };
export function wispTarget(player: RacerView, players: RacerView[]): RacerView | undefined {
  return players.filter(p => p.status === 'ACTIVE' && p.s > player.s && p.s - player.s <= BALANCE.items.wisp.rangeM)
    .sort((a, b) => a.s - b.s || a.slot - b.slot)[0];
}

export function activate(item: ItemId, player: RacerView, players: RacerView[], entities: Entities, tick: number): RaceEvent | string {
  let entityId: string | null = null, targetId: string | null = null;
  switch (item) {
    case 'wind': player.windUntilTick = tick + BALANCE.items.wind.durationTicks; break;
    case 'cloud': player.cloudUntilTick = tick + BALANCE.items.cloud.durationTicks; break;
    case 'talisman': player.shieldUntilTick = tick + BALANCE.items.talisman.durationTicks; player.shieldCharges = BALANCE.items.talisman.charges; break;
    case 'ink':
      if (entities.inks.length >= BALANCE.items.maxRoomInk) return 'ENTITY_LIMIT';
      entityId = randomUUID();
      entities.inks.push({ entityId, ownerId: player.memberId, s: Math.max(0, player.s - BALANCE.items.ink.spawnBehindM),
        d: player.d, radiusM: BALANCE.items.ink.radiusM, createdTick: tick, expiresTick: tick + BALANCE.items.ink.lifetimeTicks }); break;
    case 'wisp': {
      const target = wispTarget(player, players);
      if (!target) return 'NO_TARGET';
      if (entities.wisps.length >= BALANCE.items.maxRoomWisps) return 'ENTITY_LIMIT';
      entityId = randomUUID(); targetId = target.memberId;
      const delay = Math.min(BALANCE.items.wisp.maxTravelTicks, Math.max(BALANCE.items.wisp.minTravelTicks,
        Math.ceil((target.s - player.s) / BALANCE.items.wisp.travelSpeedMps * BALANCE.network.simulationHz)));
      entities.wisps.push({ entityId, ownerId: player.memberId, targetId, launchTick: tick, impactTick: tick + delay,
        launchS: player.s, launchD: player.d }); break;
    }
  }
  return { kind: 'ITEM_USED', memberId: player.memberId, itemId: item, entityId, targetId };
}
