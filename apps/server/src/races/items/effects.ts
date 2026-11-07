import { BALANCE, type RacerView } from '@mong-racing/shared';

export function expireEffects(player: RacerView, tick: number): void {
  if (tick >= player.windUntilTick) player.windUntilTick = 0;
  if (tick >= player.cloudUntilTick) player.cloudUntilTick = 0;
  if (tick >= player.shieldUntilTick) { player.shieldUntilTick = 0; player.shieldCharges = 0; }
  if (tick >= player.slowUntilTick) { player.slowUntilTick = 0; player.slowMultiplier = 1; }
  if (tick >= player.protectedUntilTick) player.protectedUntilTick = 0;
  if (tick >= player.airUntilTick) player.airUntilTick = 0;
  if (tick >= player.jumpReadyTick) player.jumpReadyTick = 0;
}
export function clearEffects(player: RacerView): void {
  Object.assign(player, { windUntilTick: 0, cloudUntilTick: 0, shieldUntilTick: 0, shieldCharges: 0,
    slowUntilTick: 0, slowMultiplier: 1, protectedUntilTick: 0, airUntilTick: 0, jumpReadyTick: 0, draftCharge: 0 });
}
export function speedFactor(player: RacerView, tick: number): number {
  return (tick < player.windUntilTick ? BALANCE.items.wind.speedMultiplier : 1) *
    (tick < player.slowUntilTick ? player.slowMultiplier : 1);
}
