import { BALANCE, type BalanceConfig } from './config';
import type { Axis } from './primitives';

export interface LateralState { d: number; vD: number }

export function moveTowards(current: number, target: number, maxDelta: number): number {
  return current + Math.sign(target - current) * Math.min(Math.abs(target - current), maxDelta);
}

export function clampToRoad(d: number, vD: number, width: number, radius = BALANCE.movement.collisionRadiusM): LateralState {
  const bound = Math.max(0, width / 2 - radius);
  const nextD = Math.max(-bound, Math.min(bound, d));
  return { d: nextD, vD: (nextD <= -bound && vD < 0) || (nextD >= bound && vD > 0) ? 0 : vD };
}

export function moveLateral(
  state: LateralState, axis: Axis, dt: number, width: number,
  movement: BalanceConfig['movement'] = BALANCE.movement, drift = 0, airborne = false,
): LateralState {
  const vD = airborne ? state.vD : moveTowards(state.vD, axis * movement.lateralMaxSpeedMps, movement.lateralAccelerationMps2 * dt);
  return clampToRoad(state.d + (vD + drift) * dt, vD, width, movement.collisionRadiusM);
}
