import { describe, expect, it } from 'vitest';
import { BALANCE, getCourse, type MemberView } from '@mong-racing/shared';
import { PracticeRace } from '../src/races/practice.js';

const member: MemberView = { memberId: 'member', nickname: '연습자', vehicleId: 'car', displayNumber: 1,
  ready: true, connected: true, joinedOrder: 1, seatState: 'racer', reconnectDeadlineMs: null };
const cloudRoad = getCourse('cloud-road');
const stepMs = 1000 / BALANCE.network.simulationHz;
const straight = { ...BALANCE.movement, driftScale: 0, edgeSpeedRatio: 1 };

describe('server-authoritative practice', () => {
  it('crosses 1800m at 150 seconds with sub-tick interpolation', () => {
    const race = new PracticeRace('race', 3000, member, cloudRoad, { speedMps: BALANCE.movement.baseSpeedMps, hardLimitTicks: BALANCE.race.hardLimitTicks, obstacles: [], movement: straight });
    race.advance(2999);
    expect(race.tick).toBe(0);
    for (let tick = 1; tick <= BALANCE.race.hardLimitTicks + 1 && !race.result; tick++) race.advance(3000 + tick * stepMs);
    expect(race.result?.outcome).toBe('COMPLETED');
    expect(race.result?.entries[0]?.finishTimeMs).toBeCloseTo(150000, 5);
    expect(race.result?.entries[0]?.finalS).toBe(cloudRoad.config.lengthM);
    expect(race.result?.entries[0]?.rank).toBe(1);
  });

  it('clamps against narrowing road without blocking forward motion', () => {
    const race = new PracticeRace('race', 0, member, cloudRoad, { speedMps: BALANCE.movement.baseSpeedMps, hardLimitTicks: BALANCE.race.hardLimitTicks, movement: straight });
    for (let tick = 1; tick <= 1900; tick++) {
      race.input({ axis: -1, throttle: 0, jump: false }, tick, tick * stepMs);
      race.advance(tick * stepMs);
      expect(Math.abs(race.player.d)).toBeLessThanOrEqual(cloudRoad.road.widthAt(race.player.s) / 2 - 0.6 + 1e-9);
    }
    expect(race.player.s).toBeCloseTo(760, 6);
    expect(race.player.d).toBeLessThan(-3.8);
  });

  it('rejects old sequence numbers and neutralizes stale/disconnected input', () => {
    const race = new PracticeRace('race', 0, member, cloudRoad);
    race.input({ axis: 1, throttle: 0, jump: false }, 10, 0);
    race.input({ axis: -1, throttle: 0, jump: false }, 9, 0);
    for (let tick = 1; tick <= 30; tick++) race.advance(tick * stepMs);
    expect(race.player.d).toBeGreaterThan(0);
    expect(race.player.vD).toBe(0);
    expect(race.lastProcessedInputSeq).toBe(10);
    race.input({ axis: 1, throttle: 0, jump: false }, 11, 1000);
    race.setConnected(false);
    race.advance(1034);
    expect(race.player.vD).toBe(0);
  });

  it('limits catch-up to five ticks and aborts two-second backlog', () => {
    const race = new PracticeRace('race', 0, member, cloudRoad);
    expect(race.advance(1000)).toBe(5);
    expect(race.tick).toBe(5);
    race.advance(3000);
    expect(race.result).toMatchObject({ outcome: 'ABORTED', reason: 'SERVER_OVERLOAD', entries: [] });
  });

  it('enforces the configured hard limit when finish is not reached', () => {
    const race = new PracticeRace('race', 0, member, cloudRoad, { speedMps: 1, hardLimitTicks: 3 });
    race.advance(100);
    expect(race.result).toMatchObject({ outcome: 'COMPLETED', reason: 'TIME_LIMIT', entries: [{ status: 'DNF', dnfReason: 'TIME_LIMIT', rank: null }] });
    expect(race.snapshot(100).deadlineElapsedMs).toBe(100);
  });

  it('does not change a finished result after disconnect', () => {
    const race = new PracticeRace('race', 0, member, cloudRoad);
    for (let tick = 1; tick <= BALANCE.race.hardLimitTicks + 1 && !race.result; tick++) race.advance(tick * stepMs);
    race.dnf('DISCONNECTED');
    expect(race.result?.entries[0]?.status).toBe('FINISHED');
  });
});
