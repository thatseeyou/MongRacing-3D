import { BALANCE, type RacerView, type RoomState, type Snapshot } from '@mong-racing/shared';
import type { Session } from '../net/session';
import type { CameraMode, RacerVisual, VisualFrame } from '../render/types';
import type { Hud } from './frame';

const TICK_MS = 1000 / BALANCE.network.simulationHz;
const calm = { vD: 0, vS: 0, hidden: false, wind: false, cloud: false, shield: false, slow: false, protect: false, targeted: false };

function fromSnapshot(players: RacerView[], snapshot: Snapshot, selfId: string): RacerVisual[] {
  const tick = snapshot.tick, targeted = new Set(snapshot.wisps.map(w => w.targetId));
  return players.map(p => ({
    id: p.memberId, number: p.displayNumber, name: p.nickname, vehicle: p.vehicleId, s: p.s, d: p.d, vD: p.vD,
    vS: p.status === 'ACTIVE' ? p.vS : 0, self: p.memberId === selfId, hidden: p.status === 'DNF',
    wind: tick < p.windUntilTick, cloud: tick < p.cloudUntilTick, shield: p.shieldCharges > 0 && tick < p.shieldUntilTick,
    slow: tick < p.slowUntilTick, protect: tick < p.protectedUntilTick, targeted: targeted.has(p.memberId),
  }));
}

function fromLobby(room: RoomState, selfId: string): RacerVisual[] {
  const members = room.members.filter(m => m.seatState !== 'waiting');
  return members.map((m, i) => ({
    ...calm, id: m.memberId, number: m.displayNumber, name: m.nickname, vehicle: m.vehicleId, self: m.memberId === selfId,
    s: 0, d: (i - (members.length - 1) / 2) * BALANCE.race.spawnSpacingM,
  }));
}

const idle = (mode: CameraMode, racers: RacerVisual[]): VisualFrame =>
  ({ mode, focusId: null, racers, countdown: 0, tick: 0, inks: [], wisps: [], consumedGates: new Set() });

export function visualFrame(session: Session, hud: Hud & { players: RacerView[] }): VisualFrame {
  const room = session.getView().room, snapshot = session.snapshot, selfId = session.memberId;
  const waiting = room?.members.find(m => m.memberId === selfId)?.seatState === 'waiting';
  const phase = room?.phase;
  if (!room || waiting) return idle('attract', []);
  if (phase === 'LOBBY' || phase === 'LOADING') return idle('grid', fromLobby(room, selfId));
  if (!snapshot || !hud.players.length) return idle('attract', []);
  const now = session.clock.now(), estimate = (now - snapshot.startAtMs) / TICK_MS;
  return {
    mode: phase === 'COUNTDOWN' ? 'countdown' : phase === 'RESULTS' ? 'finish' : 'chase',
    focusId: hud.focusId || selfId,
    racers: fromSnapshot(hud.players, snapshot, selfId),
    countdown: Math.max(0, (snapshot.startAtMs - now) / 1000),
    tick: Math.min(snapshot.tick + 6, Math.max(snapshot.tick, estimate)),
    inks: snapshot.inks, wisps: snapshot.wisps,
    consumedGates: new Set(snapshot.self?.consumedGateIds ?? []),
  };
}
