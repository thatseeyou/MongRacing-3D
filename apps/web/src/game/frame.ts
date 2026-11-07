import { getCourse, type RacerView, type HeldItem } from '@mong-racing/shared';
import type { Session } from '../net/session';
import type { Prediction } from './prediction';
import { effectLabels } from './item-feedback';
import { interpolateRacers } from './interpolation';
export type Hud = { s: number; d: number; elapsed: number; countdown: number; section: string; stale: boolean;
  heldItem: HeldItem | null; itemPending: boolean; itemNotice: string; effects: string[]; warning: boolean; gates: number;
  standings: RacerView[]; selfNumber: number; selfName: string; rank: number; count: number; spectating: boolean; focusName: string; focusId: string; speed: number };
export const emptyHud: Hud = { s: 0, d: 0, elapsed: 0, countdown: 3, section: 'village', stale: false,
  heldItem: null, itemPending: false, itemNotice: '', effects: [], warning: false, gates: 0, standings: [], selfNumber: 1, selfName: '', rank: 1, count: 1, spectating: false, focusName: '', focusId: '', speed: 0 };

export function sampleFrame(session: Session, prediction: Prediction, axis: -1 | 0 | 1, dt: number) {
  const room = session.getView().room;
  const snapshot = session.snapshot;
  const player = snapshot?.players.find(racer => racer.memberId === session.memberId);
  const now = session.clock.now();
  if (!room || !snapshot || !player) { prediction.reset(); return { ...emptyHud, vD: 0, players: [] as RacerView[] }; }
  const racing = room.phase === 'RACING', { road } = getCourse(room.courseId);
  const spectating = player.status !== 'ACTIVE';
  const focus = spectating ? [...snapshot.players].filter(p => p.status === 'ACTIVE').sort((a, b) => a.liveOrder - b.liveOrder)[0] ?? player : player;
  const others = interpolateRacers(road, session.snapshots, now);
  const observed = others.find(p => p.memberId === focus.memberId) ?? focus;
  const pose = racing && !spectating ? prediction.sample(road, snapshot, player, axis, now, dt, session.connectionEpoch)
    : { s: observed.s, d: observed.d, vD: observed.vD, stale: now - (snapshot.startAtMs + snapshot.tick * 1000 / 30) > 200 };
  const players = others.map(p => p.memberId === player.memberId && !spectating ? { ...p, ...pose } : p);
  return { ...pose, players, elapsed: player.finishTimeMs ?? Math.max(0, now - snapshot.startAtMs), selfNumber: player.displayNumber, selfName: player.nickname, rank: player.finishRank ?? player.liveOrder,
    heldItem: snapshot.self?.heldItem ?? null, itemPending: session.items?.pending ?? false, itemNotice: session.items?.current() ?? '',
    effects: effectLabels(player, snapshot.tick), warning: snapshot.wisps.some(w => w.targetId === player.memberId), gates: snapshot.self?.consumedGateIds.length ?? 0,
    standings: snapshot.players, count: snapshot.players.length, spectating, focusName: focus.nickname, focusId: focus.memberId, speed: focus.status === 'ACTIVE' ? focus.vS : 0,
    countdown: Math.max(0, Math.ceil((snapshot.startAtMs - now) / 1000)), section: road.sectionAt(pose.s).id };
}
