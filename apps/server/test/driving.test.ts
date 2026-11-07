import { describe, expect, it } from 'vitest';
import { BALANCE, getCourse, type CourseConfig, type MemberView } from '@mong-racing/shared';
import { Race, type DriveInput } from '../src/races/race.js';

const members = (n: number): MemberView[] => Array.from({ length: n }, (_, i) => ({ memberId: `p${i}`, nickname: `레이서${i}`,
  vehicleId: 'car', displayNumber: i + 1, ready: true, connected: true, joinedOrder: i + 1, seatState: 'racer', reconnectDeadlineMs: null }));
const straight = { ...BALANCE.movement, driftScale: 0, edgeSpeedRatio: 1 };
const make = (n = 1, movement = straight, obstacles: CourseConfig['obstacles'] = []) =>
  new Race('drive', 0, members(n), n === 1 ? 'practice' : 'race', getCourse('cloud-road'), { speedMps: 12, hardLimitTicks: 6300, obstacles, movement }, max => max - 1);
const press = (r: Race, id: string, intent: Partial<DriveInput>) =>
  r.input(id, { axis: 0, throttle: 0, jump: false, ...intent }, r.tick + 1, r.tick * 1000 / 30);
const step = (r: Race, intent: Partial<DriveInput> = {}, count = 1) => {
  for (let i = 0; i < count; i++) { press(r, 'p0', intent); r.advance((r.tick + 1) * 1000 / 30); }
};

describe('throttle', () => {
  it('↑ goes farther than cruise and ↓ falls behind', () => {
    const [up, idle, down] = [1, 0, -1].map(throttle => { const r = make(); step(r, { throttle: throttle as -1 | 0 | 1 }, 90); return r.players[0]!; });
    expect(up!.s).toBeGreaterThan(idle!.s);
    expect(idle!.s).toBeCloseTo(12 * 3);
    expect(down!.s).toBeLessThan(idle!.s);
    expect(up!.vS).toBeGreaterThan(12);
  });
});

describe('jump', () => {
  const obstacle = [{ id: 'o', s: 6, d: 0, radiusM: 0.9, visual: 'stone-basket' }];

  it('clears an obstacle while airborne and lands past it without a late hit', () => {
    const r = make(1, straight, obstacle);
    r.players[0]!.s = 2;
    step(r, { jump: true }); step(r, {}, 40);
    expect(r.drainEvents().some(e => e.event.kind === 'HIT')).toBe(false);
    expect(r.players[0]!.s).toBeGreaterThan(10);
  });

  it('without a jump the obstacle hit cuts engine speed', () => {
    const r = make(1, straight, obstacle);
    step(r, {}, 20);
    expect(r.drainEvents().some(e => e.event.kind === 'HIT' && e.event.cause === 'obstacle')).toBe(true);
    expect(r.players[0]!.vS).toBeLessThan(12 * BALANCE.damage.obstacleSpeedCut);
  });

  it('ignores steering in the air and respects the cooldown', () => {
    const r = make();
    step(r, { jump: true });
    const p = r.players[0]!;
    expect(p.airUntilTick).toBe(BALANCE.jump.airTicks);
    step(r, { axis: 1 }, 5);
    expect(p.d).toBe(0);
    step(r, {}, BALANCE.jump.airTicks);
    step(r, { jump: true });
    expect(p.airUntilTick).toBe(0);
    step(r, {}, BALANCE.jump.cooldownTicks);
    step(r, { jump: true });
    expect(p.airUntilTick).toBeGreaterThan(r.tick);
  });
});

describe('edge and slipstream', () => {
  it('riding the edge drops speed toward the edge floor', () => {
    const r = make(1, { ...straight, edgeSpeedRatio: BALANCE.movement.edgeSpeedRatio });
    step(r, { axis: 1 }, 150);
    expect(r.players[0]!.vS).toBeCloseTo(12 * BALANCE.movement.edgeSpeedRatio);
  });

  it('a follower right behind charges draft and gains speed', () => {
    const r = make(2);
    const [lead, tail] = r.players as [typeof r.players[0], typeof r.players[0]];
    Object.assign(lead, { s: 30, d: 0 }); Object.assign(tail, { s: 25, d: 0 });
    r.advance(1000 / 30);
    for (let i = 2; i <= BALANCE.slipstream.chargeTicks + 1; i++) r.advance(i * 1000 / 30);
    expect(tail.draftCharge).toBe(1);
    expect(lead.draftCharge).toBe(0);
    expect(tail.vS).toBeCloseTo(12 * (1 + BALANCE.slipstream.bonusRatio));
  });
});
