import { BALANCE, applyEdge, driftVelocity, isAirborne, moveLateral, nextEngineSpeed,
  type Axis, type BalanceConfig, type CourseSampler, type RacerView } from '@mong-racing/shared';
import { speedFactor } from './items/effects.js';

export type Intent = { axis: Axis; throttle: Axis };
export type Handling = { cruise: number; movement: BalanceConfig['movement']; road: CourseSampler };

export function startJump(player: RacerView, tick: number): void {
  if (isAirborne(player, tick) || tick < player.jumpReadyTick) return;
  player.airUntilTick = tick + BALANCE.jump.airTicks;
  player.jumpReadyTick = player.airUntilTick + BALANCE.jump.cooldownTicks;
}

export const groundSpeed = (player: RacerView, engine: number, cruise: number, tick: number): number =>
  (engine + player.draftCharge * BALANCE.slipstream.bonusRatio * cruise) * speedFactor(player, tick);

// Returns the next engine speed; the engine holds while airborne because wheels have no grip.
export function drive(player: RacerView, intent: Intent, engine: number, handling: Handling, tick: number, dt: number): number {
  const { cruise, movement, road } = handling, air = isAirborne(player, tick);
  const next = air ? engine : applyEdge(nextEngineSpeed(engine, intent.throttle, dt, cruise, movement),
    player.d, road.widthAt(player.s), dt, cruise, movement);
  const speed = groundSpeed(player, next, cruise, tick);
  const drift = driftVelocity(road.curvatureAt(player.s), speed, movement);
  player.s += speed * dt;
  Object.assign(player, moveLateral(player, intent.axis, dt, road.widthAt(player.s), movement, drift, air), { vS: speed });
  return next;
}
