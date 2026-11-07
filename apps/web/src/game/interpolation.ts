import { BALANCE, clampToRoad, type CourseSampler, type RacerView, type Snapshot } from '@mong-racing/shared';

export function interpolateRacers(road: CourseSampler, snapshots: Snapshot[], now: number): RacerView[] {
  const latest = snapshots.at(-1);
  if (!latest) return [];
  const target = now - BALANCE.network.interpolationMs;
  const before = snapshots.filter(s => time(s) <= target).at(-1) ?? snapshots[0]!;
  const after = snapshots.find(s => time(s) >= target) ?? latest;
  return after.players.map(player => sample(road, player, before, after, target));
}
const time = (s: Snapshot) => s.startAtMs + s.tick * 1000 / BALANCE.network.simulationHz;

function sample(road: CourseSampler, player: RacerView, before: Snapshot, after: Snapshot, target: number): RacerView {
  const previous = before.players.find(p => p.memberId === player.memberId) ?? player;
  const span = time(after) - time(before);
  const alpha = span > 0 ? Math.max(0, Math.min(1, (target - time(before)) / span)) : 1;
  const extra = player.status === 'ACTIVE' ? Math.max(0, Math.min(BALANCE.network.extrapolationLimitMs, target - time(after))) / 1000 : 0;
  const s = Math.min(road.lengthM, previous.s + (player.s - previous.s) * alpha + player.vS * extra);
  const d = previous.d + (player.d - previous.d) * alpha + player.vD * extra;
  return { ...player, s, ...clampToRoad(d, player.vD, road.widthAt(s)) };
}
