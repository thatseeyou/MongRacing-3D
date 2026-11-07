import { describe, expect, it } from 'vitest';
import { BALANCE, COURSE_IDS, applyEdge, driftVelocity, getCourse, isAirborne, moveLateral, nextEngineSpeed, onEdge } from '../src/index';

const { config: COURSE, road: courseSampler } = getCourse('cloud-road');
const cruise = BALANCE.movement.baseSpeedMps;
const run = (v: number, throttle: -1 | 0 | 1, ticks: number) => {
  for (let i = 0; i < ticks; i++) v = nextEngineSpeed(v, throttle, 1 / 30, cruise);
  return v;
};

describe('엔진 속도', () => {
  it('가속은 최고속도, 감속은 최저속도에서 멈춘다', () => {
    expect(run(cruise, 1, 300)).toBe(cruise * BALANCE.movement.topSpeedRatio);
    expect(run(cruise, -1, 300)).toBe(cruise * BALANCE.movement.brakeSpeedRatio);
  });

  it('중립이면 위아래 어느 쪽에서든 순항속도로 돌아온다', () => {
    expect(run(cruise * 1.5, 0, 300)).toBe(cruise);
    expect(run(cruise * 0.4, 0, 300)).toBe(cruise);
    expect(run(cruise * 1.5, 0, 1)).toBeCloseTo(cruise * 1.5 - BALANCE.movement.coastMps2 / 30);
  });
});

describe('가장자리 감속', () => {
  it('가장자리 띠 안에서만 느려지고 하한 아래로는 내리지 않는다', () => {
    const bound = 12 / 2 - BALANCE.movement.collisionRadiusM;
    expect(onEdge(bound - BALANCE.movement.edgeZoneM - 0.01, 12)).toBe(false);
    expect(onEdge(-bound, 12)).toBe(true);
    expect(applyEdge(cruise, 0, 12, 1 / 30, cruise)).toBe(cruise);
    expect(applyEdge(cruise, bound, 12, 1 / 30, cruise)).toBeCloseTo(cruise - BALANCE.movement.edgeDecelMps2 / 30);
    let v = cruise;
    for (let i = 0; i < 300; i++) v = applyEdge(v, bound, 12, 1 / 30, cruise);
    expect(v).toBe(cruise * BALANCE.movement.edgeSpeedRatio);
  });
});

describe('원심력', () => {
  it('heading이 커지는 커브에서는 -d 쪽으로, 속도 제곱에 비례해 민다', () => {
    expect(driftVelocity(0.01, 10)).toBeCloseTo(-BALANCE.movement.driftScale);
    expect(driftVelocity(-0.01, 20)).toBeCloseTo(4 * BALANCE.movement.driftScale);
    expect(driftVelocity(0, 20)).toBe(-0);
  });

  it('공중에서는 조향이 먹지 않고 횡속도와 원심력만 남는다', () => {
    const state = moveLateral({ d: 0, vD: 1 }, -1, 1 / 30, 12, BALANCE.movement, -2, true);
    expect(state.vD).toBe(1);
    expect(state.d).toBeCloseTo(-1 / 30);
    expect(isAirborne({ airUntilTick: 10 }, 9)).toBe(true);
    expect(isAirborne({ airUntilTick: 10 }, 10)).toBe(false);
  });
});

describe('커브 코스', () => {
  it('곡률은 둘러싼 heading 키 쌍의 기울기다', () => {
    expect(courseSampler.curvatureAt(25)).toBe(0);
    expect(courseSampler.curvatureAt(80)).toBeCloseTo(40 / 60 * Math.PI / 180);
    expect(courseSampler.curvatureAt(COURSE.lengthM)).toBe(0);
  });

  it.each(COURSE_IDS)('%s: 최고속도로는 버틸 수 없는 커브가 있어 감속이 필요하다', (id) => {
    const { config: COURSE, road: courseSampler } = getCourse(id);
    const top = BALANCE.movement.baseSpeedMps * BALANCE.movement.topSpeedRatio;
    const hardest = Math.max(...Array.from({ length: COURSE.lengthM }, (_, s) => Math.abs(driftVelocity(courseSampler.curvatureAt(s), top))));
    expect(hardest).toBeGreaterThan(BALANCE.movement.lateralMaxSpeedMps);
  });

  it.each(COURSE_IDS)('%s: 도로가 자기 자신과 겹치지 않는다', (id) => {
    const { config: COURSE, road: courseSampler } = getCourse(id);
    const points = Array.from({ length: COURSE.lengthM / 2 + 1 }, (_, i) => courseSampler.centerAt(i * 2));
    let nearest = Infinity;
    for (let i = 0; i < points.length; i++) for (let j = i + 30; j < points.length; j++) {
      nearest = Math.min(nearest, Math.hypot(points[i]!.x - points[j]!.x, points[i]!.z - points[j]!.z));
    }
    expect(nearest).toBeGreaterThan(30);
  });
});
