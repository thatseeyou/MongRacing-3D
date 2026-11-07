import { note, tone } from './synth';

const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
const CHORDS = [[-12, -5, 4], [-15, -8, 0], [-17, -10, -1], [-12, -8, -5]];

// Generative pentatonic loop; calm in menus, adds bass and pulse while racing.
export class Music {
  private timer: ReturnType<typeof setInterval> | undefined;
  private nextBeat = 0;
  private beat = 0;
  racing = false;

  constructor(private ctx: AudioContext, private out: AudioNode) {}

  start() {
    if (this.timer) return;
    this.nextBeat = this.ctx.currentTime + 0.1;
    this.timer = setInterval(() => this.schedule(), 100);
  }

  stop() { clearInterval(this.timer); this.timer = undefined; }

  private schedule() {
    const step = 60 / (this.racing ? 132 : 84) / 2;
    while (this.nextBeat < this.ctx.currentTime + 0.35) {
      this.play(this.beat, this.nextBeat, step);
      this.nextBeat += step;
      this.beat++;
    }
  }

  private play(beat: number, at: number, step: number) {
    const chord = CHORDS[Math.floor(beat / 16) % CHORDS.length]!;
    if (beat % 16 === 0) chord.forEach(n => tone(this.ctx, this.out, { freq: note(n + 12), at, dur: step * 16, type: 'sine', gain: 0.035, attack: 0.6 }));
    if (beat % 2 === 0 || Math.random() < 0.35) {
      const n = SCALE[(beat * 3 + Math.floor(Math.random() * 3)) % SCALE.length]! + 12;
      tone(this.ctx, this.out, { freq: note(n), at, dur: step * 3, type: 'triangle', gain: 0.05 });
    }
    if (!this.racing) return;
    if (beat % 4 === 0) tone(this.ctx, this.out, { freq: 110, slide: 40, at, dur: 0.25, type: 'sine', gain: 0.22 });
    if (beat % 4 === 2) tone(this.ctx, this.out, { freq: note(chord[0]! - 12), at, dur: step * 2, type: 'triangle', gain: 0.09 });
  }
}
