export type Tone = { freq: number; at: number; dur: number; type?: OscillatorType; gain?: number; slide?: number; attack?: number };

export function tone(ctx: BaseAudioContext, out: AudioNode, t: Tone) {
  const osc = ctx.createOscillator(), env = ctx.createGain(), peak = t.gain ?? 0.2, attack = t.attack ?? 0.008;
  osc.type = t.type ?? 'sine';
  osc.frequency.setValueAtTime(t.freq, t.at);
  if (t.slide) osc.frequency.exponentialRampToValueAtTime(t.slide, t.at + t.dur);
  env.gain.setValueAtTime(0.0001, t.at);
  env.gain.exponentialRampToValueAtTime(peak, t.at + attack);
  env.gain.exponentialRampToValueAtTime(0.0001, t.at + t.dur);
  osc.connect(env).connect(out);
  osc.start(t.at);
  osc.stop(t.at + t.dur + 0.05);
}

let noiseBuffer: AudioBuffer | null = null;
function noise(ctx: BaseAudioContext) {
  if (noiseBuffer?.sampleRate === ctx.sampleRate) return noiseBuffer;
  noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = noiseBuffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return noiseBuffer;
}

export function whoosh(ctx: BaseAudioContext, out: AudioNode, at: number, dur: number, from: number, to: number, gain = 0.25) {
  const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), env = ctx.createGain();
  source.buffer = noise(ctx); source.loop = true;
  filter.type = 'bandpass'; filter.Q.value = 1.2;
  filter.frequency.setValueAtTime(from, at);
  filter.frequency.exponentialRampToValueAtTime(to, at + dur);
  env.gain.setValueAtTime(0.0001, at);
  env.gain.exponentialRampToValueAtTime(gain, at + dur * 0.25);
  env.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  source.connect(filter).connect(env).connect(out);
  source.start(at);
  source.stop(at + dur + 0.05);
}

const note = (semitone: number) => 440 * Math.pow(2, (semitone - 9) / 12);
const arpeggio = (ctx: BaseAudioContext, out: AudioNode, at: number, notes: number[], step: number, type: OscillatorType, gain: number) =>
  notes.forEach((n, i) => tone(ctx, out, { freq: note(n), at: at + i * step, dur: 0.45, type, gain }));

export const SOUNDS = {
  pickup: (c: AudioContext, o: AudioNode, t: number) => arpeggio(c, o, t, [24, 28, 31, 36], 0.06, 'triangle', 0.16),
  wind: (c: AudioContext, o: AudioNode, t: number) => { whoosh(c, o, t, 0.9, 400, 4200, 0.3); tone(c, o, { freq: 300, slide: 900, at: t, dur: 0.5, type: 'sine', gain: 0.1 }); },
  ink: (c: AudioContext, o: AudioNode, t: number) => { tone(c, o, { freq: 220, slide: 70, at: t, dur: 0.35, type: 'sine', gain: 0.3 }); whoosh(c, o, t, 0.3, 900, 200, 0.15); },
  talisman: (c: AudioContext, o: AudioNode, t: number) => arpeggio(c, o, t, [31, 36, 40, 43], 0.05, 'sine', 0.14),
  wisp: (c: AudioContext, o: AudioNode, t: number) => { tone(c, o, { freq: 500, slide: 1600, at: t, dur: 0.4, type: 'sawtooth', gain: 0.05 }); whoosh(c, o, t, 0.6, 2000, 600, 0.12); },
  cloud: (c: AudioContext, o: AudioNode, t: number) => { whoosh(c, o, t, 1.1, 300, 1200, 0.2); arpeggio(c, o, t + 0.1, [19, 24, 26], 0.09, 'sine', 0.08); },
  hit: (c: AudioContext, o: AudioNode, t: number) => { tone(c, o, { freq: 150, slide: 45, at: t, dur: 0.45, type: 'sine', gain: 0.45 }); whoosh(c, o, t, 0.25, 1600, 300, 0.25); },
  block: (c: AudioContext, o: AudioNode, t: number) => { tone(c, o, { freq: 880, at: t, dur: 1.2, gain: 0.14 }); tone(c, o, { freq: 1320, at: t, dur: 0.9, gain: 0.08 }); },
  beep: (c: AudioContext, o: AudioNode, t: number) => tone(c, o, { freq: 660, at: t, dur: 0.22, type: 'square', gain: 0.06 }),
  go: (c: AudioContext, o: AudioNode, t: number) => { tone(c, o, { freq: 880, at: t, dur: 0.6, type: 'square', gain: 0.06 }); tone(c, o, { freq: 1320, at: t, dur: 0.6, gain: 0.1 }); },
  finish: (c: AudioContext, o: AudioNode, t: number) => arpeggio(c, o, t, [12, 16, 19, 24, 28, 31, 36], 0.09, 'triangle', 0.15),
  click: (c: AudioContext, o: AudioNode, t: number) => tone(c, o, { freq: 1200, at: t, dur: 0.06, type: 'triangle', gain: 0.06 }),
  ready: (c: AudioContext, o: AudioNode, t: number) => arpeggio(c, o, t, [19, 26], 0.08, 'triangle', 0.1),
};

export type SoundId = keyof typeof SOUNDS;
export { note };
