import { describe, expect, it } from 'vitest';
import { BALANCE, COURSE_IDS, clampToRoad, getCourse, moveLateral } from '../src/index';

const { road: courseSampler } = getCourse('cloud-road');

describe('서버와 브라우저 공통 횡이동', () => {
  it('고정 dt로 가속 후 최대 횡속도에 도달한다', () => {
    let state = { d: 0, vD: 0 };
    state = moveLateral(state, 1, 1 / 30, 12);
    expect(state.vD).toBeCloseTo(0.8);
    expect(state.d).toBeCloseTo(0.8 / 30);
    for (let tick = 1; tick < 10; tick++) state = moveLateral(state, 1, 1 / 30, 12);
    expect(state.vD).toBe(BALANCE.movement.lateralMaxSpeedMps);
  });

  it('중립 입력에서 같은 가감속으로 정지한다', () => {
    let state = { d: 0, vD: 4.5 };
    for (let tick = 0; tick < 6; tick++) state = moveLateral(state, 0, 1 / 30, 12);
    expect(state.vD).toBe(0);
    expect(state.d).toBeGreaterThan(0);
  });

  it.each([-1, 1] as const)('도로 경계에서 바깥 속도를 0으로 한다 (axis=%i)', (axis) => {
    let state = { d: 0, vD: 0 };
    for (let tick = 0; tick < 90; tick++) state = moveLateral(state, axis, 1 / 30, 9);
    expect(state.d).toBe(axis * 3.9);
    expect(state.vD).toBe(0);
    expect(moveLateral(state, -axis as -1 | 1, 1 / 30, 9).vD).toBeCloseTo(-axis * 0.8);
  });

  it('좁아지는 도로에서도 경계를 다시 적용하고 안쪽 속도는 유지한다', () => {
    expect(clampToRoad(5, 4.5, 9)).toEqual({ d: 3.9, vD: 0 });
    expect(clampToRoad(5, -2, 9)).toEqual({ d: 3.9, vD: -2 });
  });
});

describe('코스 샘플러', () => {
  it('키 사이의 폭과 각도를 선형 보간한다', () => {
    expect(courseSampler.widthAt(490)).toBe(10.5);
    expect(courseSampler.widthAt(600)).toBe(9);
    expect(courseSampler.headingAt(25)).toBeCloseTo(0);
    expect(courseSampler.headingAt(205)).toBeCloseTo(-30 * Math.PI / 180);
    expect(courseSampler.centerAt(0)).toEqual({ x: 0, z: 0 });
    expect(courseSampler.sectionAt(420).id).toBe('flower-bridge');
    expect(courseSampler.sectionAt(1800).id).toBe('cloud-garden');
  });

  it.each(COURSE_IDS)('%s: 누적 중심선 길이 오차가 0.1% 이하다', (id) => {
    const { config: COURSE, road: courseSampler } = getCourse(id);
    let distance = 0;
    for (let s = 0; s < COURSE.lengthM; s++) {
      const a = courseSampler.centerAt(s);
      const b = courseSampler.centerAt(s + 1);
      distance += Math.hypot(b.x - a.x, b.z - a.z);
    }
    expect(Math.abs(distance - COURSE.lengthM) / COURSE.lengthM).toBeLessThan(0.001);
  });

  it('부분 거리·코스 끝과 오른쪽 법선 좌표를 일관되게 처리한다', () => {
    const a = courseSampler.centerAt(400);
    const b = courseSampler.centerAt(401);
    const half = courseSampler.centerAt(400.5);
    expect(half.x).toBeCloseTo((a.x + b.x) / 2);
    expect(half.z).toBeCloseTo((a.z + b.z) / 2);
    const right = courseSampler.worldAt(400, 3);
    expect(Math.hypot(right.x - a.x, right.z - a.z)).toBeCloseTo(3);
    expect(courseSampler.centerAt(-10)).toEqual(courseSampler.centerAt(0));
    expect(courseSampler.centerAt(1810)).toEqual(courseSampler.centerAt(1800));
  });
});
