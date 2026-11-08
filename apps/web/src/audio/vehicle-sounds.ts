import type { VehicleId } from '@mong-racing/shared';
import { tone, whoosh } from './synth';

const PERIOD = 2;
type Studio = { ctx: BaseAudioContext; out: AudioNode };

function tap(s: Studio, at: number, pitch: number, end: number, duration: number, gain: number) {
  tone(s.ctx, s.out, { at, freq: pitch, slide: end, dur: duration, gain, type: 'triangle', attack: 0.002 });
}

function brush(s: Studio, at: number, duration: number, high: number, low: number, gain: number) {
  whoosh(s.ctx, s.out, at, duration, high, low, gain);
}

function hoof(s: Studio, at: number, accent: number) {
  tap(s, at, 660, 195, 0.055, 0.22 * accent);
  tap(s, at + 0.007, 162, 66, 0.10, 0.30 * accent);
  brush(s, at, 0.045, 2100, 680, 0.13 * accent);
}

const rhythms: Record<VehicleId, (s: Studio, start: number) => void> = {
  car() {},
  motorcycle() {},
  segway() {},
  tuktuk(s, start) {
    for (let i = 0; i < 16; i++) {
      const t = start + i / 8;
      tap(s, t, 126, 57, 0.083, i % 2 ? 0.10 : 0.18);
      brush(s, t + 0.017, 0.039, 1120, 420, 0.075);
    }
  },
  carriage(s, start) {
    for (let i = 0; i < 4; i++) {
      const t = start + i / 2;
      hoof(s, t, 0.54); hoof(s, t + 0.18, 0.38);
      tap(s, t + 0.25, 400, 120, 0.085, 0.17);
      brush(s, t + 0.29, 0.17, 740, 430, 0.12);
    }
  },
  horse(s, start) {
    for (let i = 0; i < 3; i++) {
      const t = start + i * PERIOD / 3;
      hoof(s, t, 0.82); hoof(s, t + 0.092, 0.62); hoof(s, t + 0.254, 1.1);
    }
  },
  bicycle(s, start) {
    for (let i = 0; i < 24; i++) {
      const t = start + i / 12;
      tap(s, t, 1920, 820, 0.023, i % 6 ? 0.064 : 0.12);
      if (i % 6 === 0) brush(s, t, 0.24, 1850, 750, 0.09);
    }
  },
  scooter(s, start) {
    for (let i = 0; i < 2; i++) {
      const t = start + i;
      brush(s, t, 0.22, 1750, 440, 0.24);
      for (let j = 0; j < 7; j++) tap(s, t + 0.26 + j * 0.10, 940, 430, 0.026, 0.071 - j * 0.006);
    }
  },
  palanquin(s, start) {
    for (let i = 0; i < 5; i++) {
      const t = start + i * 0.4;
      for (const offset of [0, 0.074]) {
        tap(s, t + offset, 115, 48, 0.12, offset ? 0.16 : 0.25);
        brush(s, t + offset, 0.105, 870, 250, 0.18);
      }
      if (i % 2 === 0) tap(s, t + 0.12, 530, 346, 0.12, 0.08);
    }
  },
  wheelchair(s, start) {
    for (const t of [start, start + 0.94]) {
      brush(s, t, 0.32, 1250, 390, 0.24);
      tap(s, t + 0.27, 730, 605, 0.12, 0.085);
      brush(s, t + 0.37, 0.45, 540, 280, 0.12);
    }
  },
};

type Motor = { hz: number; wave: OscillatorType; harmonic: number; cutoff: number; pulse: number; depth: number };
const motors: Partial<Record<VehicleId, Motor>> = {
  car: { hz: 56, wave: 'sawtooth', harmonic: 2, cutoff: 490, pulse: 28, depth: 0.014 },
  motorcycle: { hz: 88, wave: 'sawtooth', harmonic: 1.5, cutoff: 1030, pulse: 22, depth: 0.046 },
  tuktuk: { hz: 45, wave: 'square', harmonic: 2, cutoff: 420, pulse: 12, depth: 0.031 },
};

function motor(s: Studio, m: Motor) {
  const { ctx, out } = s;
  const filter = ctx.createBiquadFilter(), gain = ctx.createGain();
  filter.frequency.value = m.cutoff;
  gain.gain.value = 0.075;
  filter.connect(gain).connect(out);
  for (const [wave, hz] of [[m.wave, m.hz], ['sine', m.hz * m.harmonic]] as const) {
    const osc = ctx.createOscillator();
    osc.type = wave; osc.frequency.value = hz;
    osc.connect(filter); osc.start();
  }
  const pulse = ctx.createOscillator(), depth = ctx.createGain();
  pulse.frequency.value = m.pulse; depth.gain.value = m.depth;
  pulse.connect(depth).connect(gain.gain); pulse.start();
}

function segwayHub({ ctx, out }: Studio) {
  // Harmonics of the wheel rotation give the hub a soft mechanical pulse.
  const partials = new Float32Array([0, 0, 0.09, 0, 0.18, 0, 0.72, 0.19, 0.08, 0, 0.11, 0, 0.16]);
  const rotor = ctx.createPeriodicWave(new Float32Array(partials.length), partials);
  for (const hz of [16, 16.5]) {
    const wheel = ctx.createOscillator(), level = ctx.createGain();
    wheel.setPeriodicWave(rotor);
    wheel.frequency.value = hz; level.gain.value = hz === 16 ? 0.14 : 0.036;
    wheel.connect(level).connect(out);
    wheel.start();
  }
}

export function hasMotor(id: VehicleId) { return id === 'segway' || motors[id] !== undefined; }

export async function renderDriveLoop(id: VehicleId) {
  const rate = 24000, frames = PERIOD * rate;
  const ctx = new OfflineAudioContext(1, frames * 2, rate);
  const studio = { ctx, out: ctx.destination }, m = motors[id];
  if (id === 'segway') segwayHub(studio);
  if (m) motor(studio, m);
  rhythms[id](studio, 0);
  rhythms[id](studio, PERIOD);
  const rendered = await ctx.startRendering();
  // Keep the second cycle so filter startup and percussion tails do not click at the seam.
  const loop = ctx.createBuffer(1, frames, rate);
  loop.copyToChannel(rendered.getChannelData(0).subarray(frames), 0);
  return loop;
}
