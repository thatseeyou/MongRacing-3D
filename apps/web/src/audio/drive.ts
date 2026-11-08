import type { VehicleId } from '@mong-racing/shared';
import { hasMotor, renderDriveLoop } from './vehicle-sounds';

export type Driving = { vehicle: VehicleId; speed: number; airborne: boolean };

export class DriveAudio {
  private loops = new Map<VehicleId, Promise<AudioBuffer>>();
  private state: Driving | null = null;
  private voice: { source: AudioBufferSourceNode; gain: GainNode } | null = null;
  private generation = 0;
  private coastSpeed = 0;
  private coastAt = 0;

  constructor(private ctx: AudioContext, private out: AudioNode) {}

  update(next: Driving | null) {
    const changed = this.state?.vehicle !== next?.vehicle;
    this.state = next;
    if (changed) {
      this.generation++;
      this.coastSpeed = next?.speed ?? 0;
      this.coastAt = this.ctx.currentTime;
      this.fadeOut();
      if (next) void this.start(next.vehicle, this.generation);
    }
    this.tune();
  }

  private async start(vehicle: VehicleId, generation: number) {
    let pending = this.loops.get(vehicle);
    if (!pending) {
      pending = renderDriveLoop(vehicle);
      this.loops.set(vehicle, pending);
    }
    let buffer: AudioBuffer;
    try { buffer = await pending; } catch { this.loops.delete(vehicle); return; }
    if (generation !== this.generation) return;
    const source = this.ctx.createBufferSource(), gain = this.ctx.createGain();
    source.buffer = buffer; source.loop = true; gain.gain.value = 0;
    source.connect(gain).connect(this.out);
    this.voice = { source, gain };
    this.tune();
    source.start();
  }

  private tune() {
    if (!this.voice || !this.state) return;
    const { vehicle, airborne } = this.state, speed = Math.max(0, Math.min(3, this.state.speed));
    const motor = hasMotor(vehicle), t = this.ctx.currentTime;
    const rate = motor ? 0.56 + speed * 0.44 : Math.max(0.28, speed);
    let level = motor ? 0.18 + 0.47 * Math.min(speed, 1.5) : 0.93 * Math.min(speed, 1);
    if (vehicle === 'segway') {
      const dt = t - this.coastAt;
      this.coastSpeed += (speed - this.coastSpeed) * (1 - Math.exp(-dt / 0.65));
      this.coastAt = t;
      const load = Math.min(1, Math.max(0, (speed - this.coastSpeed) * 4));
      level = Math.min(speed, 1) * (0.09 + 0.67 * load);
    }
    this.voice.source.playbackRate.setTargetAtTime(rate, t, 0.065);
    this.voice.gain.gain.setTargetAtTime(airborne && !motor ? 0 : level, t, 0.035);
  }

  private fadeOut() {
    if (!this.voice) return;
    const { source, gain } = this.voice, t = this.ctx.currentTime;
    gain.gain.setTargetAtTime(0, t, 0.015);
    source.onended = () => { source.disconnect(); gain.disconnect(); };
    source.stop(t + 0.09);
    this.voice = null;
  }
}
