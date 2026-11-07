import { BALANCE, type BalanceConfig } from './config';
import { moveTowards } from './movement';
import type { Axis } from './primitives';

type Movement = BalanceConfig['movement'];

export function nextEngineSpeed(speed: number, throttle: Axis, dt: number, cruise: number, movement: Movement = BALANCE.movement): number {
  if (throttle > 0) return moveTowards(speed, cruise * movement.topSpeedRatio, movement.accelMps2 * dt);
  if (throttle < 0) return moveTowards(speed, cruise * movement.brakeSpeedRatio, movement.brakeMps2 * dt);
  return moveTowards(speed, cruise, (speed < cruise ? movement.accelMps2 : movement.coastMps2) * dt);
}

export function onEdge(d: number, width: number, movement: Movement = BALANCE.movement): boolean {
  return Math.abs(d) >= width / 2 - movement.collisionRadiusM - movement.edgeZoneM;
}

export function applyEdge(speed: number, d: number, width: number, dt: number, cruise: number, movement: Movement = BALANCE.movement): number {
  const floor = cruise * movement.edgeSpeedRatio;
  if (!onEdge(d, width, movement) || speed <= floor) return speed;
  return moveTowards(speed, floor, movement.edgeDecelMps2 * dt);
}

// Increasing heading turns toward +d, so the outward push is toward -d.
export function driftVelocity(curvature: number, speed: number, movement: Movement = BALANCE.movement): number {
  return -curvature * speed * speed * movement.driftScale;
}

export const isAirborne = (player: { airUntilTick: number }, tick: number): boolean => tick < player.airUntilTick;
