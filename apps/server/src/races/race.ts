import { randomInt } from 'node:crypto';
import { BALANCE, isAirborne, type BalanceConfig, type Course, type CourseConfig, type MemberView, type RacerView,
  type Snapshot, type RaceResult, type RaceEvent, type DnfReason } from '@mong-racing/shared';
import { PartyRules } from './items/party.js';
import { clearEffects } from './items/effects.js';
import { resolveContact } from './contact.js';
import { drive, groundSpeed, startJump, type Intent } from './handling.js';
import { updateDraft } from './slipstream.js';
import { orderPlayers, resultEntries } from './standings.js';

export type DriveInput = Intent & { jump: boolean };
type Input = DriveInput & { sequence: number; receivedAt: number; processed: number };
const idle: Intent = { axis: 0, throttle: 0 };
export type RaceRules = { speedMps: number; hardLimitTicks: number; obstacles?: CourseConfig['obstacles']; movement?: BalanceConfig['movement'] };
const defaultRules = { speedMps: BALANCE.movement.baseSpeedMps, hardLimitTicks: BALANCE.race.hardLimitTicks };

export class Race {
  readonly players: RacerView[];
  tick = 0;
  result: RaceResult | null = null;
  deadlineElapsedMs: number;
  private snapshotId = 0;
  private inputs = new Map<string, Input>();
  private engines = new Map<string, number>();
  private events: { event: RaceEvent; tick: number }[] = [];
  readonly party: PartyRules;

  constructor(readonly raceId: string, readonly startAtMs: number, members: MemberView[],
    readonly mode: 'practice' | 'race', readonly course: Course, private rules: RaceRules = defaultRules, rng: (max: number) => number = randomInt, itemRoll?: () => number) {
    const shuffled = [...members];
    for (let i = shuffled.length - 1; i > 0; i--) { const j = rng(i + 1); [shuffled[i], shuffled[j]] = [shuffled[j]!, shuffled[i]!]; }
    this.players = shuffled.map((member, slot) => createPlayer(member, slot, members.length));
    this.players.forEach(p => { this.resetInput(p.memberId); this.engines.set(p.memberId, rules.speedMps); });
    this.party = new PartyRules(this.players, (event, tick) => this.events.push({ event, tick }), course.gates,
      rules.obstacles ?? course.config.obstacles, itemRoll);
    this.deadlineElapsedMs = rules.hardLimitTicks * 1000 / BALANCE.network.simulationHz;
  }

  input(memberId: string, intent: DriveInput, sequence: number, receivedAt: number): void {
    const input = this.inputs.get(memberId);
    if (!input || sequence <= input.sequence || this.result) return;
    // Jump is a press, not a hold: latch it until a tick consumes it so a 20Hz input can't be missed.
    Object.assign(input, { axis: intent.axis, throttle: intent.throttle, jump: input.jump || intent.jump, sequence, receivedAt });
  }

  resetInput(memberId: string): void {
    if (!this.players.some(p => p.memberId === memberId)) return;
    this.inputs.set(memberId, { axis: 0, throttle: 0, jump: false, sequence: 0, receivedAt: -Infinity, processed: 0 });
  }
  processedInput(memberId: string): number { return this.inputs.get(memberId)?.processed ?? 0; }
  setConnected(memberId: string, connected: boolean): void {
    const player = this.players.find(p => p.memberId === memberId);
    if (player) player.connected = connected;
    if (!connected && this.inputs.has(memberId)) Object.assign(this.inputs.get(memberId)!, { ...idle, jump: false });
  }
  drainEvents(): { event: RaceEvent; tick: number }[] { return this.events.splice(0); }

  queueItemUse(memberId: string, instanceId: string, done: (code: string | null) => void): void {
    if (this.result || !this.inputs.has(memberId)) { done('NOT_RACING'); return; }
    this.party.queue(memberId, instanceId, done);
  }

  advance(now: number): number {
    if (this.result || now < this.startAtMs) return 0;
    const target = Math.floor((now - this.startAtMs) * BALANCE.network.simulationHz / 1000 + 1e-7);
    if (target - this.tick > BALANCE.network.simulationHz * 2) { this.cancel('ABORTED', 'SERVER_OVERLOAD'); return 0; }
    const count = Math.min(5, target - this.tick);
    for (let i = 0; i < count && !this.result; i++) this.step();
    return count;
  }

  private step(): void {
    this.party.begin(this.tick);
    const elapsed = this.tick * 1000 / BALANCE.network.simulationHz;
    const end = Math.min((this.tick + 1) * 1000 / BALANCE.network.simulationHz, this.deadlineElapsedMs);
    const previous = new Map(this.players.map(p => [p.memberId, { ...p }]));
    updateDraft(this.players, this.tick);
    this.moveAndFinish(elapsed, end, previous);
    const boundary = (this.tick + 1) * 1000 / BALANCE.network.simulationHz;
    const mark = this.events.length;
    this.party.boundary(previous, this.tick + 1, boundary <= this.deadlineElapsedMs + 1e-7);
    this.cutOnObstacleHits(this.events.slice(mark));
    this.tick++;
    this.party.expire(this.tick);
    for (const p of this.players.filter(p => p.status === 'ACTIVE')) p.vS = groundSpeed(p, this.engines.get(p.memberId)!, this.rules.speedMps, this.tick);
    this.checkCompletion(end);
    orderPlayers(this.players);
  }

  private moveAndFinish(elapsed: number, end: number, previous: Map<string, RacerView>): void {
    const dt = Math.max(0, end - elapsed) / 1000;
    const crossings: { player: RacerView; time: number }[] = [];
    const engines = new Map(this.engines);
    for (const player of this.players.filter(p => p.status === 'ACTIVE')) {
      const previousS = player.s;
      this.move(player, elapsed, dt);
      if (player.s >= this.course.config.lengthM - 1e-8) crossings.push({ player,
        time: elapsed + (this.course.config.lengthM - previousS) / player.vS * 1000 });
    }
    if (this.tick >= BALANCE.race.spawnContactGraceTicks) resolveContact(this.players.filter(p => !isAirborne(p, this.tick)), this.course.road);
    crossings.sort((a, b) => a.time - b.time || a.player.slot - b.player.slot);
    for (const { player, time } of crossings) this.finish(player, time);
    if (this.deadlineElapsedMs < end) {
      for (const p of this.players.filter(p => p.status === 'ACTIVE')) {
        Object.assign(p, previous.get(p.memberId));
        this.engines.set(p.memberId, engines.get(p.memberId)!);
        this.move(p, elapsed, Math.max(0, this.deadlineElapsedMs - elapsed) / 1000);
      }
    }
  }

  private checkCompletion(end: number): void {
    if (end >= this.deadlineElapsedMs - 1e-7) {
      const reason = this.deadlineElapsedMs < this.rules.hardLimitTicks * 1000 / BALANCE.network.simulationHz ? 'FINISH_WINDOW' : 'TIME_LIMIT';
      this.players.filter(p => p.status === 'ACTIVE').forEach(p => this.markDnf(p, reason));
      this.complete(reason);
    } else if (this.players.every(p => p.status !== 'ACTIVE')) this.complete('ALL_DONE');
  }

  private move(player: RacerView, elapsed: number, dt: number): void {
    const input = this.inputs.get(player.memberId)!;
    const live = player.connected && this.startAtMs + elapsed - input.receivedAt < BALANCE.network.inputStaleMs;
    if (live && input.jump) startJump(player, this.tick);
    input.jump = false;
    const handling = { cruise: this.rules.speedMps, movement: this.rules.movement ?? BALANCE.movement, road: this.course.road };
    const engine = drive(player, live ? input : idle, this.engines.get(player.memberId)!, handling, this.tick, dt);
    this.engines.set(player.memberId, engine);
    input.processed = input.sequence;
  }

  private cutOnObstacleHits(events: { event: RaceEvent }[]): void {
    for (const { event } of events) {
      if (event.kind !== 'HIT' || event.cause !== 'obstacle') continue;
      this.engines.set(event.targetId, this.engines.get(event.targetId)! * BALANCE.damage.obstacleSpeedCut);
    }
  }

  private finish(player: RacerView, time: number): void {
    if (time > this.deadlineElapsedMs + 1e-7) return;
    this.deadlineElapsedMs = Math.min(this.deadlineElapsedMs, time + BALANCE.race.finishWindowTicks * 1000 / BALANCE.network.simulationHz);
    Object.assign(player, { status: 'FINISHED', s: this.course.config.lengthM, vS: 0, vD: 0, finishTimeMs: time });
    clearEffects(player);
    this.events.push({ tick: this.tick + 1, event: { kind: 'FINISHED', memberId: player.memberId, finishTimeMs: time } });
  }

  dnf(memberId: string, reason: DnfReason): void {
    const player = this.players.find(p => p.memberId === memberId);
    if (!player || player.status !== 'ACTIVE' || this.result) return;
    this.markDnf(player, reason);
    orderPlayers(this.players);
    if (this.players.every(p => p.status !== 'ACTIVE')) this.complete('ALL_DONE');
  }
  private markDnf(player: RacerView, reason: DnfReason): void {
    Object.assign(player, { status: 'DNF', dnfReason: reason, vS: 0, vD: 0 });
    clearEffects(player); this.party.expire(this.tick);
    this.events.push({ tick: this.tick, event: { kind: 'DNF', memberId: player.memberId, reason } });
  }
  private complete(reason: RaceResult['reason']): void {
    this.party.rejectPending();
    this.result = { raceId: this.raceId, mode: this.mode, outcome: 'COMPLETED', reason, entries: resultEntries(this.players) };
  }
  cancel(outcome: 'CANCELLED' | 'ABORTED', reason: 'PRACTICE_STOPPED' | 'SERVER_OVERLOAD'): void {
    this.party.rejectPending();
    this.result = { raceId: this.raceId, mode: this.mode, outcome, reason, entries: [] };
  }
  snapshot(now: number, memberId: string): Snapshot {
    const inventory = this.party.inventories.get(memberId);
    return { raceId: this.raceId, snapshotId: ++this.snapshotId, tick: this.tick, serverTimeMs: now,
      mode: this.mode, startAtMs: this.startAtMs, deadlineElapsedMs: this.deadlineElapsedMs,
      players: this.players.map(p => ({ ...p })), inks: this.party.entities.inks.map(i => ({ ...i })), wisps: this.party.entities.wisps.map(w => ({ ...w })),
      self: inventory ? { memberId, ...inventory.view(), lastProcessedInputSeq: this.processedInput(memberId) } : null };
  }
}

function createPlayer(member: MemberView, slot: number, count: number): RacerView {
  return { memberId: member.memberId, slot, displayNumber: member.displayNumber, nickname: member.nickname,
    vehicleId: member.vehicleId, characterId: member.characterId, connected: member.connected, status: 'ACTIVE', s: 0,
    d: (slot - (count - 1) / 2) * BALANCE.race.spawnSpacingM, vS: 0, vD: 0, liveOrder: slot + 1,
    finishTimeMs: null, finishRank: null, dnfReason: null, windUntilTick: 0, cloudUntilTick: 0,
    shieldUntilTick: 0, shieldCharges: 0, slowUntilTick: 0, slowMultiplier: 1, protectedUntilTick: 0,
    airUntilTick: 0, jumpReadyTick: 0, draftCharge: 0 };
}
