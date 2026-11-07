import { describe, expect, it } from 'vitest';
import { BALANCE, getCourse, type ItemId, type MemberView } from '@mong-racing/shared';
import { Race } from '../src/races/race.js';
import { drawItem, probabilityGroup } from '../src/races/items/lottery.js';
import { applyDamage } from '../src/races/items/damage.js';
import { GroundContacts } from '../src/races/items/ground.js';
import { wispTarget } from '../src/races/items/use.js';

export const members = (n: number): MemberView[] => Array.from({ length: n }, (_, i) => ({ memberId: `p${i}`, nickname: `참가자${i}`,
  vehicleId: 'car', displayNumber: i + 1, ready: true, connected: true, joinedOrder: i + 1, seatState: 'racer', reconnectDeadlineMs: null }));
const make = (n = 2, roll = 0) => new Race('party', 0, members(n), n === 1 ? 'practice' : 'race', cloudRoad, undefined, max => max - 1, () => roll);
const cloudRoad = getCourse('cloud-road');
export const tick = (r: Race, n = 1) => { for (let i = 0; i < n && !r.result; i++) r.advance((r.tick + 1) * 1000 / BALANCE.network.simulationHz); };
function held(r: Race, i: number, itemId: ItemId, instance = `instance-${i}-${r.tick}`) {
  r.party.inventories.get(r.players[i]!.memberId)!.heldItem = { itemId, itemInstanceId: instance }; return instance;
}
function use(r: Race, i: number, itemId: ItemId) {
  let code: string | null | undefined;
  r.queueItemUse(r.players[i]!.memberId, held(r, i, itemId), result => { code = result; }); tick(r); return code;
}
const damage = (cause: 'wisp' | 'ink' | 'obstacle' = 'wisp') => ({ cause, sourceId: 'other', multiplier: 0.65, duration: 36 });
function placeInk(r: Race, s: number, d: number, ownerId = 'p0', id = 'ink') {
  r.party.entities.inks.push({ entityId: id, ownerId, s, d, radiusM: BALANCE.items.ink.radiusM, createdTick: r.tick, expiresTick: r.tick + 180 });
}
function projectile(r: Race, targetId: string, impactTick: number, ownerId = 'p0') {
  r.party.entities.wisps.push({ entityId: 'wisp', ownerId, targetId, launchTick: r.tick, impactTick, launchS: 0, launchD: 0 });
}

describe('ITEM-01..15 authoritative party rules', () => {
  it('ITEM-01/02 sweeps eight independent gate opportunities, keeps a full slot and never grants the same gate twice', () => {
    const r = make(8); r.players.forEach(p => { p.s = 117; p.d = 0; p.windUntilTick = 500; });
    held(r, 0, 'cloud', 'preserved');
    tick(r, 6);
    expect(r.snapshot(0, 'p0').self?.heldItem?.itemInstanceId).toBe('preserved');
    expect(r.snapshot(0, 'p0').self?.consumedGateIds).toEqual([]);
    for (let i = 1; i < 8; i++) expect(r.snapshot(0, `p${i}`).self?.consumedGateIds).toEqual(['gate-01']);
    expect(r.drainEvents().filter(e => e.event.kind === 'ITEM_GRANTED')).toHaveLength(7);
    r.players.forEach(p => { p.s = 119; p.d = 0; });
    r.party.inventories.forEach(i => { i.heldItem = null; }); tick(r);
    expect(r.drainEvents().filter(e => e.event.kind === 'ITEM_GRANTED')).toHaveLength(1);
    expect(r.snapshot(0, 'p0').self?.consumedGateIds).toEqual(['gate-01']);
  });

  it('uses swept segment distance at high speed and selects only one of overlapping gate markers', () => {
    const r = new Race('fast', 0, members(1), 'practice', cloudRoad, { speedMps: 180, hardLimitTicks: 5400 }, undefined, () => 0);
    r.players[0]!.s = 117; tick(r);
    expect(r.snapshot(0, 'p0').self?.consumedGateIds).toEqual(['gate-01']);
    expect(r.drainEvents().filter(e => e.event.kind === 'ITEM_GRANTED')).toHaveLength(1);
  });

  it('overlapping bridge gate markers produce only one grant and one consumed gate ID', () => {
    const r = make(1); r.players[0]!.s = 599; r.players[0]!.d = 1.17; tick(r);
    expect(r.snapshot(0, 'p0').self?.consumedGateIds).toEqual(['gate-05']);
    expect(r.drainEvents().filter(e => e.event.kind === 'ITEM_GRANTED')).toHaveLength(1);
  });

  it.each(['wind', 'cloud', 'talisman'] as const)('%s starts on the use tick and expires exactly at its configured boundary', item => {
    const r = make(1), p = r.players[0]!;
    const duration = BALANCE.items[item].durationTicks;
    expect(use(r, 0, item)).toBeNull();
    const until = () => item === 'wind' ? p.windUntilTick : item === 'cloud' ? p.cloudUntilTick : p.shieldUntilTick;
    expect(until()).toBe(duration); tick(r, duration - 2); expect(r.tick).toBe(duration - 1); expect(until()).toBe(duration);
    tick(r); expect(r.tick).toBe(duration); expect(until()).toBe(0);
    if (item === 'wind') { expect(p.s).toBeCloseTo(12 * BALANCE.items.wind.speedMultiplier * duration / 30); expect(p.vS).toBe(12); }
  });

  it.each([[0.1, 18], [54, 18], [54.01, 19], [180, 60]])('wisp distance %s schedules tick %s and never hits early', (distance, delay) => {
    const r = make(); r.players[1]!.s = distance!;
    expect(use(r, 0, 'wisp')).toBeNull(); expect(r.party.entities.wisps[0]?.impactTick).toBe(delay);
    tick(r, delay! - 2); expect(r.players[1]!.slowUntilTick).toBe(0);
    tick(r); expect(r.players[1]!.slowUntilTick).toBe(delay! + BALANCE.items.wisp.slowTicks);
    expect(r.party.entities.wisps).toEqual([]);
  });

  it('reclaims expiring ink before validating the cap and keeps a finished owner projectile alive', () => {
    const r = make(); r.players[1]!.s = 10;
    for (let i = 0; i < BALANCE.items.maxRoomInk; i++) placeInk(r, 0, 0, 'p0', `ink-${i}`);
    r.party.entities.inks.forEach(i => { i.expiresTick = 0; });
    expect(use(r, 0, 'ink')).toBeNull(); expect(r.party.entities.inks).toHaveLength(1);
    projectile(r, 'p1', r.tick + 2); r.players[0]!.s = 1799.9; tick(r);
    expect(r.players[0]!.status).toBe('FINISHED'); expect(r.party.entities.wisps).toHaveLength(1);
    tick(r); expect(r.players[1]!.slowMultiplier).toBe(BALANCE.items.wisp.slowMultiplier);
  });

  it('sweeps entirely through an obstacle even with both endpoints outside', () => {
    const straight = { ...BALANCE.movement, driftScale: 0, edgeSpeedRatio: 1 };
    const r = new Race('fast-ground', 0, members(1), 'practice', cloudRoad, { speedMps: 240, hardLimitTicks: 5400, movement: straight });
    r.players[0]!.s = 266; r.players[0]!.d = 3; tick(r);
    expect(r.players[0]!.s).toBe(274); expect(r.players[0]!.slowUntilTick).toBe(31);
  });

  it('ITEM-03 consumes one instance once, rejects stale instance without consuming a newer item, and uses before acquiring', () => {
    const r = make(1), p = r.players[0]!;
    p.s = 118.4;
    const id = held(r, 0, 'wind'); const codes: (string | null)[] = [];
    r.queueItemUse('p0', id, c => codes.push(c)); r.queueItemUse('p0', id, c => codes.push(c)); tick(r);
    expect(codes).toEqual([null, 'EMPTY_ITEM']);
    expect(r.snapshot(0, 'p0').self?.heldItem?.itemId).toBe('wind');
    const next = r.snapshot(0, 'p0').self?.heldItem;
    r.queueItemUse('p0', id, c => codes.push(c)); tick(r);
    expect(codes.at(-1)).toBe('ITEM_MISMATCH'); expect(r.snapshot(0, 'p0').self?.heldItem).toEqual(next);
    expect(p.windUntilTick).toBe(90);
  });

  it('ITEM-04/05 keeps a targetless wisp; picks closest positive distance, then slot; excludes finished/DNF and range overflow', () => {
    const r = make(5), p = r.players[0]!; p.s = 100;
    r.players.slice(1).forEach(other => { other.s = 100; });
    expect(use(r, 0, 'wisp')).toBe('NO_TARGET'); expect(r.snapshot(0, 'p0').self?.heldItem?.itemId).toBe('wisp');
    r.players[1]!.s = 150; r.players[2]!.s = 120; r.players[3]!.s = 120; r.players[4]!.s = 110; r.players[4]!.status = 'DNF';
    expect(wispTarget(p, r.players)?.memberId).toBe('p2'); r.players[2]!.status = 'FINISHED';
    expect(wispTarget(p, r.players)?.memberId).toBe('p3');
    r.players[3]!.s = p.s + 180.001; r.players[1]!.s = p.s + 180;
    expect(wispTarget(p, r.players)?.memberId).toBe('p1');
  });

  it.each(['FINISHED', 'DNF'] as const)('ITEM-06 destroys a %s target without retarget or refund; owner departure keeps traps and shots', status => {
    const r = make(3); r.players[1]!.s = 10; r.players[2]!.s = 30;
    expect(use(r, 0, 'wisp')).toBeNull(); expect(r.party.entities.wisps[0]?.targetId).toBe('p1');
    const id = r.party.entities.wisps[0]!.entityId;
    r.players[1]!.status = status; tick(r);
    expect(r.party.entities.wisps).toEqual([]); expect(r.snapshot(0, 'p0').self?.heldItem).toBeNull();
    expect(r.drainEvents().some(e => e.event.kind === 'HIT')).toBe(false);
    placeInk(r, 15, 0); projectile(r, 'p2', r.tick + 2); r.dnf('p0', 'LEFT'); tick(r, 2);
    expect(r.party.entities.inks).toHaveLength(1); expect(r.players[2]!.slowMultiplier).toBe(0.65);
    expect(r.party.entities.wisps.some(w => w.entityId === id)).toBe(false);
  });

  it('ITEM-07 cloud ignores ground before shield, while wisp bypasses cloud', () => {
    const r = make(), p = r.players[1]!; p.cloudUntilTick = 90; p.shieldUntilTick = 240; p.shieldCharges = 1;
    expect(applyDamage(p, damage('ink'), 1)).toBeNull(); expect(p.shieldCharges).toBe(1);
    expect(applyDamage(p, damage('obstacle'), 1)).toBeNull();
    expect(applyDamage(p, damage(), 1)?.kind).toBe('BLOCKED'); expect(p.shieldCharges).toBe(0);
  });

  it('ITEM-08 same boundary prioritizes wisp then ink then obstacle, blocking once with 15 ticks protection', () => {
    const r = make(), p = r.players[1]!; p.s = 569; p.d = 0; p.shieldCharges = 1; p.shieldUntilTick = 100;
    projectile(r, 'p1', 1); placeInk(r, 570, 0); tick(r);
    expect(r.drainEvents().map(e => e.event)).toEqual([{ kind: 'BLOCKED', targetId: 'p1', cause: 'wisp', protectedUntilTick: 16 }]);
    expect(p.slowUntilTick).toBe(0); expect(applyDamage(p, damage(), 15)).toBeNull();
    expect(applyDamage(p, damage(), 16)?.kind).toBe('HIT');
  });

  it('prioritizes ink over obstacle and uses creation tick then ID for equal kind', () => {
    const r = make(), p = r.players[1]!; p.s = 569; p.d = 0;
    placeInk(r, 570, 0, 'owner-z', 'z'); placeInk(r, 570, 0, 'owner-a', 'a'); tick(r);
    expect(r.drainEvents().filter(e => e.event.kind === 'HIT').map(e => e.event)).toMatchObject([{ cause: 'ink', sourceId: 'owner-a' }]);
    expect(p.slowUntilTick).toBe(37);
  });

  it('ITEM-09 60 tick protection prevents refresh, expires exactly, and slowing preserves steering', () => {
    const slow = make(1), plain = make(1), p = slow.players[0]!;
    expect(applyDamage(p, damage(), 0)?.kind).toBe('HIT');
    expect(applyDamage(p, damage('ink'), 59)).toBeNull(); expect(p.slowUntilTick).toBe(36);
    for (let i = 0; i < 36; i++) for (const r of [slow, plain]) { r.input('p0', { axis: 1, throttle: 0, jump: false }, i + 1, i * 1000 / 30); tick(r); }
    expect(p.d).toBe(plain.players[0]!.d); expect(p.vD).toBe(plain.players[0]!.vD);
    expect(p.s).toBeCloseTo(12 * 0.65 * 36 / 30); expect(p.slowUntilTick).toBe(0); expect(p.slowMultiplier).toBe(1);
    expect(applyDamage(p, damage('ink'), 60)?.kind).toBe('HIT');
  });

  it('ITEM-10/11 refreshes wind/cloud/shield without stacking; combines wind × slow and leaves prior slow under cloud', () => {
    const r = make(1), p = r.players[0]!; applyDamage(p, damage(), 0);
    expect(use(r, 0, 'wind')).toBeNull(); expect(p.s).toBeCloseTo(12 * 1.35 * 0.65 / 30);
    tick(r, 8); expect(use(r, 0, 'wind')).toBeNull(); expect(p.windUntilTick).toBe(99);
    tick(r, 8); expect(use(r, 0, 'cloud')).toBeNull(); expect(p.slowUntilTick).toBe(36); expect(p.slowMultiplier).toBe(0.65);
    tick(r, 8); expect(use(r, 0, 'cloud')).toBeNull(); expect(p.cloudUntilTick).toBe(117);
    tick(r, 8); expect(use(r, 0, 'talisman')).toBeNull(); tick(r, 8); expect(use(r, 0, 'talisman')).toBeNull();
    expect(p.shieldCharges).toBe(1); expect(p.shieldUntilTick).toBe(285);
    tick(r, 54); expect(r.tick).toBe(100); expect(p.windUntilTick).toBe(0);
    tick(r, 17); expect(p.cloudUntilTick).toBe(0);
    tick(r, 168); expect(p.shieldUntilTick).toBe(0); expect(p.shieldCharges).toBe(0);
  });

  it('ITEM-12 records immune entry, never hits while remaining inside, and allows actual reentry', () => {
    const contacts = new GroundContacts(), r = make(), p = r.players[1]!;
    p.s = 10; p.d = 0; p.cloudUntilTick = 2;
    const objects = [{ id: 'trap', s: 10, d: 0, radiusM: 1 }];
    const entered = contacts.entries(p, { s: 8, d: 0 }, objects, 'ink'); expect(entered).toHaveLength(1);
    expect(applyDamage(p, entered[0]!, 1)).toBeNull();
    expect(contacts.entries(p, p, objects, 'ink')).toEqual([]);
    expect(contacts.entries(p, p, objects, 'ink')).toEqual([]);
    p.s = 15; contacts.entries(p, { s: 10, d: 0 }, objects, 'ink');
    const again = contacts.entries({ ...p, s: 10 }, p, objects, 'ink'); expect(again).toHaveLength(1);
    expect(applyDamage(p, again[0]!, 2)?.kind).toBe('HIT');
  });

  it('obstacle swept entry slows for 30 ticks; ink excludes owner, survives multiple targets, expires at 180', () => {
    const r = make(3), p = r.players[1]!; p.s = 1299; p.d = 0; tick(r);
    expect(p.slowMultiplier).toBe(0.7); expect(p.slowUntilTick).toBe(31);
    tick(r, 30); expect(p.slowUntilTick).toBe(0);
    r.players.forEach(p => { p.s = 40; p.d = 0; p.protectedUntilTick = 0; });
    placeInk(r, 40, 0); tick(r);
    expect(r.players[0]!.slowUntilTick).toBe(0); expect(r.players.slice(1).every(p => p.slowUntilTick > 0)).toBe(true);
    expect(r.party.entities.inks).toHaveLength(1); tick(r, 179); expect(r.party.entities.inks).toEqual([]);
  });

  it.each(['ink', 'wisp'] as const)('ITEM-13 rejects %s cap without consuming slot or adding entities', item => {
    const r = make(); r.players[1]!.s = 10;
    if (item === 'ink') for (let i = 0; i < BALANCE.items.maxRoomInk; i++) placeInk(r, 0, 0, 'p0', `i${i}`);
    else for (let i = 0; i < BALANCE.items.maxRoomWisps; i++) projectile(r, 'p1', 60);
    expect(use(r, 0, item)).toBe('ENTITY_LIMIT');
    expect(r.snapshot(0, 'p0').self?.heldItem?.itemId).toBe(item);
    expect(item === 'ink' ? r.party.entities.inks.length : r.party.entities.wisps.length).toBe(item === 'ink' ? 32 : 16);
  });

  it('rejects cooldown while retaining item; uses slot order and connection receive order', () => {
    const r = make(); r.players[1]!.s = 10; expect(use(r, 0, 'wind')).toBeNull();
    expect(use(r, 0, 'cloud')).toBe('COOLDOWN'); expect(r.snapshot(0, 'p0').self?.heldItem?.itemId).toBe('cloud');
    tick(r, 7); expect(use(r, 0, 'cloud')).toBeNull();
    const order = make(3); const observed: number[] = [];
    for (const i of [2, 0, 1]) order.queueItemUse(`p${i}`, held(order, i, 'wind'), () => observed.push(i));
    tick(order); expect(observed).toEqual([0, 1, 2]);
  });

  it.each(['front', 'middle', 'back', 'solo'] as const)('ITEM-14/15 every 0..99 interval exactly matches %s weights', group => {
    const counts = { wind: 0, ink: 0, talisman: 0, wisp: 0, cloud: 0 };
    for (let roll = 0; roll < 100; roll++) counts[drawItem(group, roll)]++;
    expect(counts).toEqual(BALANCE.items.weightsPercent[group]);
  });

  it('ITEM-15 ranks only ACTIVE with slot tie breaks, uses solo weights for last survivor and practice', () => {
    const r = make(4); r.players.forEach(p => { p.s = 120; p.d = 0; });
    expect(r.players.map(p => probabilityGroup(p, r.players))).toEqual(['front', 'front', 'middle', 'back']);
    r.players.slice(1).forEach(p => { p.status = 'FINISHED'; });
    expect(probabilityGroup(r.players[0]!, r.players)).toBe('solo');
    expect(probabilityGroup(make(1).players[0]!, make(1).players)).toBe('solo');
  });

  it('finish crossing uses actual boosted/slowed velocity and precedes same-boundary projectile damage', () => {
    const r = make(), p = r.players[1]!; p.s = 1799.8; p.windUntilTick = 90; p.slowUntilTick = 36; p.slowMultiplier = 0.65;
    projectile(r, 'p1', 1); tick(r);
    expect(p.status).toBe('FINISHED'); expect(p.finishTimeMs).toBeCloseTo(0.2 / (12 * 1.35 * 0.65) * 1000);
    expect(p.windUntilTick).toBe(0); expect(p.slowUntilTick).toBe(0); expect(p.protectedUntilTick).toBe(0);
    expect(r.drainEvents().some(e => e.event.kind === 'HIT')).toBe(false); expect(r.party.entities.wisps).toEqual([]);
  });

  it('does not apply impact or ground damage beyond a partial-tick deadline', () => {
    const r = make(); r.deadlineElapsedMs = 10;
    r.players[1]!.s = 569; r.players[1]!.d = 0; projectile(r, 'p1', 1); tick(r);
    expect(r.players[1]!.s).toBeCloseTo(569.12); expect(r.result?.entries.every(e => e.status === 'DNF')).toBe(true);
    expect(r.drainEvents().some(e => e.event.kind === 'HIT')).toBe(false);
  });

  it('snapshot restores private inventory and complete public state without aliasing; ten races start clean', () => {
    const r = make(); r.players[1]!.s = 10; use(r, 0, 'wind'); tick(r, 8); use(r, 0, 'wisp');
    placeInk(r, 20, 0); held(r, 0, 'cloud'); r.party.inventories.get('p0')!.consumed.add('gate-01');
    applyDamage(r.players[1]!, damage(), r.tick);
    const s = r.snapshot(0, 'p0'); expect(s.self?.heldItem?.itemId).toBe('cloud'); expect(s.inks).toHaveLength(1); expect(s.wisps).toHaveLength(1);
    expect(r.snapshot(0, 'p1').self?.heldItem).toBeNull(); expect(JSON.stringify(s.players)).not.toContain('heldItem');
    s.players[0]!.windUntilTick = 0; s.inks[0]!.s = 900; s.self!.heldItem!.itemId = 'ink';
    expect(r.players[0]!.windUntilTick).toBe(90); expect(r.party.entities.inks[0]!.s).toBe(20); expect(r.snapshot(0, 'p0').self?.heldItem?.itemId).toBe('cloud');
    for (let i = 0; i < 10; i++) {
      const fresh = make(); const snap = fresh.snapshot(0, 'p0');
      expect(snap.self).toMatchObject({ heldItem: null, consumedGateIds: [], nextItemUseTick: 0 }); expect(snap.inks).toEqual([]); expect(snap.wisps).toEqual([]);
      expect(snap.players.every(p => p.windUntilTick === 0 && p.slowUntilTick === 0 && p.cloudUntilTick === 0 && p.shieldCharges === 0 && p.protectedUntilTick === 0)).toBe(true);
    }
  });
});
