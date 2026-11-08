import { describe, expect, it } from 'vitest';
import { BALANCE, getCourse, type MemberView } from '@mong-racing/shared';
import { Race } from '../src/races/race.js';
import { resolveContact } from '../src/races/contact.js';
import { orderPlayers } from '../src/races/standings.js';

const members = (n: number): MemberView[] => Array.from({ length: n }, (_, i) => ({ memberId: `member-${i}`, nickname: `레이서${i}`,
  vehicleId: BALANCE.vehicles[i % BALANCE.vehicles.length]!, displayNumber: i + 1, ready: true, connected: true, joinedOrder: i + 1, seatState: 'racer', reconnectDeadlineMs: null }));
const cloudRoad = getCourse('cloud-road');
const straight = { ...BALANCE.movement, driftScale: 0, edgeSpeedRatio: 1 };
const makeRace = (count = 2) => new Race('fixture-race', 0, members(count), 'race', cloudRoad, { speedMps: BALANCE.movement.baseSpeedMps, hardLimitTicks: 5400, obstacles: [], movement: straight }, max => max - 1);
const tick = (race: Race, count = 1) => { for (let i = 0; i < count; i++) race.advance((race.tick + 1) * 1000 / 30); };

function finishAt(race: Race, times: number[]) {
  race.players.forEach((p, i) => { p.s = cloudRoad.config.lengthM - times[i]! / 1000 * 12; });
}

describe('multi-racer authority with fixtures; production speed remains equal', () => {
  it('uses an injected shuffle and evenly spaced zero-distance starts', () => {
    const race = new Race('r', 0, members(8), 'race', cloudRoad, undefined, () => 0);
    expect(race.players.map(p => p.memberId)).not.toEqual(members(8).map(m => m.memberId));
    expect(race.players.map(p => p.slot)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(race.players.map(p => p.d)).toEqual(Array.from({ length: 8 }, (_, i) => (i - 3.5) * 1.4));
    expect(race.players.every(p => p.s === 0)).toBe(true);
  });

  it('interpolates crossings within the same tick instead of slot order', () => {
    const race = makeRace(); finishAt(race, [20, 10]); tick(race);
    expect(race.result?.entries.map(e => e.memberId)).toEqual(['member-1', 'member-0']);
    expect(race.result?.entries[0]?.finishTimeMs).toBeCloseTo(10, 5);
  });

  it('groups 0.5ms ties by earliest time and separates 1.5ms with 1,1,3 ranks', () => {
    const race = makeRace(3); finishAt(race, [10.5, 10, 11.5]); tick(race);
    expect(race.result?.entries.map(e => e.rank)).toEqual([1, 1, 3]);
    expect(race.result?.entries.map(e => e.memberId)).toEqual(['member-0', 'member-1', 'member-2']);
  });

  it('does not chain ties beyond the first arrival in a group', () => {
    const race = makeRace(3); finishAt(race, [10, 10.8, 11.6]); tick(race);
    expect(race.result?.entries.map(e => e.rank)).toEqual([1, 1, 3]);
  });

  it('accepts exactly 170 seconds after a first finish at 150; 170.001 becomes DNF', () => {
    const race = makeRace(3);
    race.tick = 4499;
    finishAt(race, [1000 / 30, 20000 + 1000 / 30, 20000 + 1000 / 30 + 0.001]);
    tick(race);
    expect(race.deadlineElapsedMs).toBeCloseTo(170000, 4);
    tick(race, 601);
    expect(race.result?.entries.map(e => e.status)).toEqual(['FINISHED', 'FINISHED', 'DNF']);
    expect(race.result?.entries[1]?.finishTimeMs).toBeCloseTo(170000, 4);
    expect(race.result?.entries[2]?.dnfReason).toBe('FINISH_WINDOW');
    expect(race.result?.entries[2]?.finalS).toBeLessThan(cloudRoad.config.lengthM);
  });

  it('caps a late first finish at the hard limit of 180 seconds', () => {
    const race = makeRace(); race.tick = 5099;
    finishAt(race, [1000 / 30, 20000 + 1000 / 30]); tick(race);
    expect(race.deadlineElapsedMs).toBe(180000);
    tick(race, 301);
    expect(race.result?.entries[1]).toMatchObject({ status: 'DNF', dnfReason: 'TIME_LIMIT', rank: null });
  });

  it('clips the final partial tick and protects finished records from later departure', () => {
    const race = makeRace(); finishAt(race, [0.5, 20001]); tick(race, 601);
    expect(race.result?.entries[0]?.finishTimeMs).toBeCloseTo(0.5, 5);
    expect(race.result?.entries[1]?.finalS).toBeCloseTo(1799.994, 5);
    race.dnf('member-0', 'LEFT'); expect(race.result?.entries[0]?.status).toBe('FINISHED');
  });

  it('ends immediately after everyone leaves while preserving immutable names and order', () => {
    const roster = members(2); const race = new Race('r', 0, roster, 'race', cloudRoad);
    roster[0]!.nickname = '변경된이름';
    race.dnf('member-0', 'LEFT'); race.players.find(p => p.memberId === 'member-1')!.s = 50;
    race.dnf('member-1', 'DISCONNECTED');
    expect(race.result?.entries.map(e => e.memberId)).toEqual(['member-1', 'member-0']);
    expect(race.result?.entries[1]?.nickname).toBe('레이서0');
  });

  it('applies no contact during the first 90 ticks and never blocks forward movement', () => {
    const race = makeRace(); race.players.forEach(p => { p.d = 0; });
    tick(race, 90); expect(race.players.map(p => p.d)).toEqual([0, 0]);
    tick(race); expect(race.players[0]!.d).toBeLessThan(0); expect(race.players[1]!.d).toBeGreaterThan(0);
    expect(race.players[0]!.s).toBeCloseTo(36.4, 5);
    expect(race.players[1]!.s).toBeCloseTo(36.4, 5);
  });

  it('bounds total contact correction in crowded bridge traffic and ignores finished/DNF', () => {
    const race = makeRace(8); race.players.forEach(p => { p.s = 500; p.d = 3.9; p.vS = 12; });
    const previous = race.players.map(p => p.d);
    resolveContact(race.players, cloudRoad.road);
    race.players.forEach((p, i) => {
      expect(Math.abs(p.d - previous[i]!)).toBeLessThanOrEqual(0.12 + 1e-9);
      expect(Math.abs(p.d)).toBeLessThanOrEqual(3.9); expect(p.s).toBe(500); expect(p.vS).toBe(12);
    });
    race.players[0]!.status = 'FINISHED'; race.players[1]!.status = 'DNF';
    const positions = race.players.slice(0, 2).map(p => p.d); resolveContact(race.players, cloudRoad.road);
    expect(race.players.slice(0, 2).map(p => p.d)).toEqual(positions);
  });

  it('keeps all vehicles identical under equal inputs and orders active ties by slot', () => {
    const member = members(1)[0]!;
    const races = BALANCE.vehicles.map(vehicleId => new Race(member.memberId, 0, [{ ...member, vehicleId }], 'practice', cloudRoad));
    for (let i = 1; i <= 300; i++) for (const race of races) {
      race.input(race.players[0]!.memberId, { axis: 1, throttle: 0, jump: false }, i, i * 1000 / 30); tick(race);
    }
    expect(new Set(races.map(r => `${r.players[0]!.s},${r.players[0]!.d},${r.players[0]!.vD}`)).size).toBe(1);
    const race = makeRace(8); orderPlayers(race.players);
    expect(race.players.map(p => p.liveOrder)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });
});
