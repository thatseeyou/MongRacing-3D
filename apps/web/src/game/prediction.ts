import { BALANCE, driftVelocity, isAirborne, moveLateral } from '@mong-racing/shared';
import type { CourseSampler, LateralState, RacerView, Snapshot } from '@mong-racing/shared';
import type { Axis } from '../input/keyboard';

type InputFrame = { seq: number; axis: Axis; at: number };
const TICK_MS = 1000 / BALANCE.network.simulationHz;
// Must exceed one-way latency + snapshot interval, or the car freezes then jumps every snapshot on remote hosts.
const EXTRAPOLATION_CAP_MS = BALANCE.network.inputStaleMs;
const SNAP_S_M = 10;
const SMOOTHING_S = 0.1;

// Same lateral rule as the server: drift from the authoritative speed, no steering while airborne.
function steer(road: CourseSampler, state: LateralState, axis: Axis, dt: number, player: RacerView, s: number, tick: number): LateralState {
  return moveLateral(state, axis, dt, road.widthAt(s), BALANCE.movement,
    driftVelocity(road.curvatureAt(s), player.vS), isAirborne(player, tick));
}

export class Prediction {
  private pending: InputFrame[] = [];
  private snapshotId = -1;
  private raceId = '';
  private connectionEpoch = -1;
  private lateral = { d: 0, vD: 0 };
  private offsetD = 0;
  private offsetS = 0;
  private shownS = 0;

  record(seq: number | null, axis: Axis) {
    if (seq !== null) this.pending.push({ seq, axis, at: performance.now() });
    this.pending = this.pending.slice(-20);
  }

  reset() { this.pending = []; this.snapshotId = -1; this.raceId = ''; this.offsetD = 0; this.offsetS = 0; }

  sample(road: CourseSampler, snapshot: Snapshot, player: RacerView, axis: Axis, serverNow: number, dt: number, connectionEpoch = 0) {
    if (this.connectionEpoch !== connectionEpoch) { this.reset(); this.connectionEpoch = connectionEpoch; }
    const snapshotTime = snapshot.startAtMs + snapshot.tick * TICK_MS;
    const age = Math.max(0, serverNow - snapshotTime);
    const s = Math.min(road.lengthM, player.s + player.vS * Math.min(age, EXTRAPOLATION_CAP_MS) / 1000);
    if (this.snapshotId !== snapshot.snapshotId || this.raceId !== snapshot.raceId) this.reconcile(road, snapshot, player, s);
    if (age <= EXTRAPOLATION_CAP_MS && player.status === 'ACTIVE') this.lateral = steer(road, this.lateral, axis, dt, player, s, snapshot.tick + age / TICK_MS);
    const decay = Math.exp(-dt / SMOOTHING_S);
    this.offsetD *= decay;
    this.offsetS *= decay;
    this.shownS = Math.min(road.lengthM, s + this.offsetS);
    return { s: this.shownS, d: this.lateral.d + this.offsetD, vD: this.lateral.vD, stale: age > 200 };
  }

  private reconcile(road: CourseSampler, snapshot: Snapshot, player: RacerView, s: number) {
    const isNewRace = this.raceId !== snapshot.raceId;
    const previous = this.lateral.d + this.offsetD;
    this.pending = isNewRace ? [] : this.pending.filter((input) => input.seq > (snapshot.self?.lastProcessedInputSeq ?? 0));
    this.lateral = { d: player.d, vD: player.vD };
    this.pending.forEach((input, index) => {
      const until = this.pending[index + 1]?.at ?? performance.now();
      const dt = Math.min(0.05, Math.max(0, (until - input.at) / 1000));
      this.lateral = steer(road, this.lateral, input.axis, dt, player, player.s, snapshot.tick);
    });
    const error = previous - this.lateral.d;
    this.offsetD = isNewRace || Math.abs(error) >= 2 ? 0 : error;
    const errorS = this.shownS - s;
    this.offsetS = isNewRace || Math.abs(errorS) >= SNAP_S_M ? 0 : errorS;
    this.snapshotId = snapshot.snapshotId;
    this.raceId = snapshot.raceId;
  }
}
