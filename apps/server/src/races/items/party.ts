import { randomInt } from 'node:crypto';
import { BALANCE, isAirborne, type CourseConfig, type PickupGate, type RacerView, type RaceEvent, type Position } from '@mong-racing/shared';
import { Inventory } from './inventory.js';
import { expireEffects } from './effects.js';
import { activate, type Entities } from './use.js';
import { applyDamage } from './damage.js';
import { GroundContacts } from './ground.js';

type Use = { memberId: string; instanceId: string; done: (code: string | null) => void };
export class PartyRules {
  readonly inventories = new Map<string, Inventory>();
  readonly entities: Entities = { inks: [], wisps: [] };
  private ground = new GroundContacts();
  private uses: Use[] = [];
  constructor(private players: RacerView[], private emit: (event: RaceEvent, tick: number) => void,
    gates: PickupGate[], private obstacles: CourseConfig['obstacles'], private roll: () => number = () => randomInt(100)) {
    players.forEach(p => this.inventories.set(p.memberId, new Inventory(gates)));
  }
  queue(memberId: string, instanceId: string, done: Use['done']): void { this.uses.push({ memberId, instanceId, done }); }
  rejectPending(): void { this.uses.splice(0).forEach(u => u.done('NOT_RACING')); }
  begin(tick: number): void {
    this.expire(tick);
    const uses = this.uses.splice(0).sort((a, b) => this.player(a.memberId)!.slot - this.player(b.memberId)!.slot);
    for (const use of uses) use.done(this.use(use, tick));
  }
  expire(tick: number): void {
    this.players.forEach(p => expireEffects(p, tick));
    this.entities.inks = this.entities.inks.filter(i => tick < i.expiresTick);
    this.entities.wisps = this.entities.wisps.filter(w => this.player(w.targetId)?.status === 'ACTIVE');
  }
  private player(id: string): RacerView | undefined { return this.players.find(p => p.memberId === id); }
  private use(use: Use, tick: number): string | null {
    const player = this.player(use.memberId);
    if (!player || player.status !== 'ACTIVE' || !player.connected) return 'NOT_RACING';
    const inventory = this.inventories.get(player.memberId)!;
    const error = inventory.validate(use.instanceId, tick);
    if (error) return error;
    const event = activate(inventory.heldItem!.itemId, player, this.players, this.entities, tick);
    if (typeof event === 'string') return event;
    inventory.consume(tick); this.emit(event, tick); return null;
  }
  boundary(previous: Map<string, Position>, tick: number, damageAllowed: boolean): void {
    const due = this.entities.wisps.filter(w => w.impactTick <= tick)
      .sort((a, b) => a.launchTick - b.launchTick || a.entityId.localeCompare(b.entityId));
    this.entities.wisps = this.entities.wisps.filter(w => w.impactTick > tick && this.player(w.targetId)?.status === 'ACTIVE');
    const inks = [...this.entities.inks].sort((a, b) => a.createdTick - b.createdTick || a.entityId.localeCompare(b.entityId));
    for (const player of this.players.filter(p => p.status === 'ACTIVE')) {
      if (damageAllowed) this.damage(player, previous.get(player.memberId)!, tick, due, inks);
      const event = this.inventories.get(player.memberId)!.acquire(player, previous.get(player.memberId)!, this.players, this.roll);
      if (event) this.emit(event, tick);
    }
  }
  private damage(player: RacerView, previous: Position, tick: number, due: Entities['wisps'], inks: Entities['inks']): void {
    const candidates = [
      ...due.filter(w => w.targetId === player.memberId).map(w => ({ cause: 'wisp' as const, sourceId: w.ownerId,
        multiplier: BALANCE.items.wisp.slowMultiplier, duration: BALANCE.items.wisp.slowTicks })),
      ...(isAirborne(player, tick) ? [] : [
        ...this.ground.entries(player, previous, inks.map(i => ({ ...i, id: i.entityId })), 'ink'),
        ...this.ground.entries(player, previous, [...this.obstacles].sort((a, b) => a.id.localeCompare(b.id)), 'obstacle'),
      ]),
    ];
    for (const candidate of candidates) {
      const event = applyDamage(player, candidate, tick);
      if (event) this.emit(event, tick);
    }
  }
}
