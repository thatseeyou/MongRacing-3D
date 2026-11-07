import { courseSampler, moveLateral } from '@mong-racing/shared';
import type { RacerView, Snapshot } from '@mong-racing/shared';
import type { Axis } from '../input/keyboard';

type InputFrame = { seq: number; axis: Axis; at: number };
export class Prediction {
  private pending: InputFrame[] = [];
  private snapshotId = -1;
  private raceId = '';
  private connectionEpoch = -1;
  private lateral = { d: 0, vD: 0 };
  private offsetD = 0;

  record(seq: number | null, axis: Axis) {
    if (seq !== null) this.pending.push({ seq, axis, at: performance.now() });
    this.pending = this.pending.slice(-20);
  }

  reset() { this.pending = []; this.snapshotId = -1; this.raceId = ''; this.offsetD = 0; }

  sample(snapshot: Snapshot, player: RacerView, axis: Axis, serverNow: number, dt: number, connectionEpoch = 0) {
    if (this.connectionEpoch !== connectionEpoch) { this.reset(); this.connectionEpoch = connectionEpoch; }
    const snapshotTime = snapshot.startAtMs + snapshot.tick * 1000 / 30;
    const age = Math.max(0, serverNow - snapshotTime);
    const s = Math.min(courseSampler.lengthM, player.s + player.vS * Math.min(age, 100) / 1000);
    if (this.snapshotId !== snapshot.snapshotId || this.raceId !== snapshot.raceId) this.reconcile(snapshot, player);
    if (age <= 100 && player.status === 'ACTIVE') this.lateral = moveLateral(this.lateral, axis, dt, courseSampler.widthAt(s));
    this.offsetD *= Math.exp(-dt / 0.1);
    return { s, d: this.lateral.d + this.offsetD, vD: this.lateral.vD, stale: age > 200 };
  }

  private reconcile(snapshot: Snapshot, player: RacerView) {
    const isNewRace = this.raceId !== snapshot.raceId;
    const previous = this.lateral.d + this.offsetD;
    this.pending = isNewRace ? [] : this.pending.filter((input) => input.seq > (snapshot.self?.lastProcessedInputSeq ?? 0));
    this.lateral = { d: player.d, vD: player.vD };
    this.pending.forEach((input, index) => {
      const until = this.pending[index + 1]?.at ?? performance.now();
      const dt = Math.min(0.05, Math.max(0, (until - input.at) / 1000));
      this.lateral = moveLateral(this.lateral, input.axis, dt, courseSampler.widthAt(player.s));
    });
    const error = previous - this.lateral.d;
    this.offsetD = isNewRace || Math.abs(error) >= 2 ? 0 : error;
    this.snapshotId = snapshot.snapshotId;
    this.raceId = snapshot.raceId;
  }
}
