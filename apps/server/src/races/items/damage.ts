import { BALANCE, type RacerView, type RaceEvent } from '@mong-racing/shared';
export type Damage = { cause: 'wisp' | 'ink' | 'obstacle'; sourceId: string | null; multiplier: number; duration: number };

export function applyDamage(player: RacerView, damage: Damage, tick: number): RaceEvent | null {
  if (player.status !== 'ACTIVE' || (damage.cause !== 'wisp' && tick < player.cloudUntilTick) || tick < player.protectedUntilTick) return null;
  if (player.shieldCharges && tick < player.shieldUntilTick) {
    player.shieldCharges = 0; player.shieldUntilTick = 0;
    player.protectedUntilTick = tick + BALANCE.damage.postBlockProtectionTicks;
    return { kind: 'BLOCKED', targetId: player.memberId, cause: damage.cause, protectedUntilTick: player.protectedUntilTick };
  }
  player.slowMultiplier = damage.multiplier;
  player.slowUntilTick = tick + damage.duration;
  player.protectedUntilTick = tick + BALANCE.damage.postHitProtectionTicks;
  return { kind: 'HIT', targetId: player.memberId, sourceId: damage.sourceId, cause: damage.cause,
    slowUntilTick: player.slowUntilTick, protectedUntilTick: player.protectedUntilTick };
}
