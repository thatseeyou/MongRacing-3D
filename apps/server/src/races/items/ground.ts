import { BALANCE, touches, type RacerView, type Position } from '@mong-racing/shared';
import type { Damage } from './damage.js';

export type GroundObject = Position & { id: string; radiusM: number; ownerId?: string };
export class GroundContacts {
  private contacts = new Map<string, Set<string>>();

  entries(player: RacerView, previous: Position, objects: GroundObject[], kind: 'ink' | 'obstacle'): Damage[] {
    const key = `${player.memberId}:${kind}`;
    const old = this.contacts.get(key) ?? new Set<string>();
    const current = new Set<string>();
    const hits: Damage[] = [];
    for (const object of objects) {
      const radius = object.radiusM + BALANCE.movement.collisionRadiusM;
      if (touches(player, player, object, radius)) current.add(object.id);
      if (old.has(object.id) || object.ownerId === player.memberId || !touches(previous, player, object, radius)) continue;
      hits.push({ cause: kind, sourceId: object.ownerId ?? null,
        multiplier: kind === 'ink' ? BALANCE.items.ink.slowMultiplier : BALANCE.damage.obstacleSlowMultiplier,
        duration: kind === 'ink' ? BALANCE.items.ink.slowTicks : BALANCE.damage.obstacleSlowTicks });
    }
    this.contacts.set(key, current);
    return hits;
  }
}
