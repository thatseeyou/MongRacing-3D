import { randomUUID } from 'node:crypto';
import { BALANCE, touches, type HeldItem, type PickupGate, type RacerView, type RaceEvent, type Position } from '@mong-racing/shared';
import { drawItem, probabilityGroup } from './lottery.js';

export class Inventory {
  heldItem: HeldItem | null = null;
  readonly consumed = new Set<string>();
  nextUseTick = 0;

  constructor(private gates: PickupGate[]) {}

  acquire(player: RacerView, previous: Position, players: RacerView[], roll: () => number): RaceEvent | null {
    if (player.status !== 'ACTIVE' || this.heldItem) return null;
    const gate = this.gates.find(g => !this.consumed.has(g.id) && g.markers.some(m =>
      touches(previous, player, m, BALANCE.pickup.radiusM + BALANCE.movement.collisionRadiusM)));
    if (!gate) return null;
    this.heldItem = { itemInstanceId: randomUUID(), itemId: drawItem(probabilityGroup(player, players), roll()) };
    this.consumed.add(gate.id);
    return { kind: 'ITEM_GRANTED', memberId: player.memberId, heldItem: { ...this.heldItem }, gateId: gate.id };
  }

  view() {
    return { heldItem: this.heldItem ? { ...this.heldItem } : null,
      consumedGateIds: [...this.consumed], nextItemUseTick: this.nextUseTick };
  }

  validate(instance: string, tick: number): string | null {
    if (!this.heldItem) return 'EMPTY_ITEM';
    if (this.heldItem.itemInstanceId !== instance) return 'ITEM_MISMATCH';
    return tick < this.nextUseTick ? 'COOLDOWN' : null;
  }
  consume(tick: number): void { this.heldItem = null; this.nextUseTick = tick + BALANCE.items.useCooldownTicks; }
}
