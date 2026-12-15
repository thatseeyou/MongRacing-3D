import { describe, expect, it } from 'vitest';
import { COURSE_IDS, getCourse, type RacerView, type Snapshot } from '@mong-racing/shared';
import { Prediction } from '../src/game/prediction';

const { road } = getCourse(COURSE_IDS[0]);
const TICK_MS = 1000 / 30;
const player = (s: number) => ({ memberId: 'me', s, d: 0, vD: 0, vS: 20, status: 'ACTIVE' } as unknown as RacerView);
const snapshot = (id: number, tick: number) => ({ snapshotId: id, raceId: 'r', startAtMs: 0, tick, self: null } as unknown as Snapshot);

describe('own-car prediction', () => {
  it('keeps advancing between snapshots when latency plus snapshot interval exceeds 100ms', () => {
    const prediction = new Prediction();
    const shown = [120, 150, 180].map(age => prediction.sample(road, snapshot(1, 30), player(100), 0, 30 * TICK_MS + age, 1 / 60).s);
    expect(shown[1]).toBeGreaterThan(shown[0]!);
    expect(shown[2]).toBeGreaterThan(shown[1]!);
  });

  it('eases a forward correction instead of jumping', () => {
    const prediction = new Prediction();
    const before = prediction.sample(road, snapshot(1, 30), player(100), 0, 30 * TICK_MS + 50, 1 / 60).s;
    const after = prediction.sample(road, snapshot(2, 32), player(99), 0, 32 * TICK_MS + 50, 1 / 60).s;
    expect(Math.abs(after - before)).toBeLessThan(0.5);
  });
});
