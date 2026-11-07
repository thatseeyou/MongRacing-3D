import type { RaceEvent } from '@mong-racing/shared';
import { preferences } from '../settings/preferences';
import { Music } from './music';
import { SOUNDS, type SoundId } from './synth';

type Engine = { osc: OscillatorNode; sub: OscillatorNode; filter: BiquadFilterNode; gain: GainNode };

class AudioMixer {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private music!: GainNode;
  private effects!: GainNode;
  private loop: Music | null = null;
  private engine: Engine | null = null;
  private unsubscribe: (() => void) | undefined;

  async activate() {
    if (document.hidden) return;
    if (!this.ctx) this.create();
    try { await this.ctx!.resume(); } catch { return; }
    this.loop!.start();
  }

  private create() {
    const ctx = this.ctx = new AudioContext();
    this.master = ctx.createGain(); this.music = ctx.createGain(); this.effects = ctx.createGain();
    this.music.connect(this.master); this.effects.connect(this.master); this.master.connect(ctx.destination);
    this.loop = new Music(ctx, this.music);
    this.unsubscribe = preferences.subscribe(() => this.volumes());
    this.volumes();
  }

  private volumes() {
    if (!this.ctx) return;
    const p = preferences.get(), t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(p.muted ? 0 : p.master, t, 0.05);
    this.music.gain.setTargetAtTime(p.music, t, 0.1);
    this.effects.gain.setTargetAtTime(p.effects, t, 0.05);
  }

  play(id: SoundId) {
    if (this.ctx?.state !== 'running') return;
    SOUNDS[id](this.ctx, this.effects, this.ctx.currentTime + 0.01);
  }

  phase(phase: string) { if (this.loop) this.loop.racing = phase === 'RACING' || phase === 'COUNTDOWN'; }

  event(event: RaceEvent, selfId: string) {
    const mine = ('memberId' in event ? event.memberId : event.targetId) === selfId;
    if (!mine) return;
    if (event.kind === 'ITEM_GRANTED') this.play('pickup');
    if (event.kind === 'ITEM_USED') this.play(event.itemId);
    if (event.kind === 'HIT') this.play('hit');
    if (event.kind === 'BLOCKED') this.play('block');
    if (event.kind === 'FINISHED') this.play('finish');
  }

  drive(speed: number | null) {
    if (this.ctx?.state !== 'running') return;
    if (speed === null) { this.engine?.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1); return; }
    const e = this.engine ??= this.startEngine(this.ctx), t = this.ctx.currentTime;
    e.osc.frequency.setTargetAtTime(60 + speed * 38, t, 0.08);
    e.sub.frequency.setTargetAtTime(30 + speed * 19, t, 0.08);
    e.filter.frequency.setTargetAtTime(380 + speed * 520, t, 0.08);
    e.gain.gain.setTargetAtTime(0.035 + Math.max(0, speed - 1) * 0.06, t, 0.1);
  }

  private startEngine(ctx: AudioContext): Engine {
    const osc = ctx.createOscillator(), sub = ctx.createOscillator(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
    osc.type = 'sawtooth'; sub.type = 'triangle'; filter.type = 'lowpass'; gain.gain.value = 0;
    osc.connect(filter); sub.connect(filter); filter.connect(gain).connect(this.effects);
    osc.start(); sub.start();
    return { osc, sub, filter, gain };
  }

  visibility(hidden: boolean) { if (hidden) void this.ctx?.suspend(); else void this.activate(); }

  destroy() {
    this.loop?.stop(); this.unsubscribe?.();
    void this.ctx?.close();
    this.ctx = null; this.engine = null; this.loop = null;
  }
}

export const audio = new AudioMixer();
