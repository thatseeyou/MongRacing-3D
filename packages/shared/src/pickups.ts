import { BALANCE, type CourseConfig } from './config';
import type { CourseSampler } from './course';

export type Position = { s: number; d: number };
export type PickupGate = { id: string; s: number; markers: Position[] };

export function createPickupGates(course: CourseConfig, road: CourseSampler): PickupGate[] {
  return course.pickupGateDistancesM.map((s, index) => {
    const half = road.widthAt(s) / 2 - BALANCE.movement.collisionRadiusM;
    return { id: `gate-${String(index + 1).padStart(2, '0')}`, s,
      markers: [-1, 0, 1].map(side => ({ s, d: side * half * BALANCE.pickup.lateralFractionOfAllowedHalfWidth })) };
  });
}

export function touches(from: Position, to: Position, center: Position, radius: number): boolean {
  const ds = to.s - from.s, dd = to.d - from.d;
  const length2 = ds * ds + dd * dd;
  const t = length2 === 0 ? 0 : Math.max(0, Math.min(1, ((center.s - from.s) * ds + (center.d - from.d) * dd) / length2));
  return Math.hypot(from.s + ds * t - center.s, from.d + dd * t - center.d) <= radius;
}
