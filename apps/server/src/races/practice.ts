import type { Course, MemberView } from '@mong-racing/shared';
import { Race, type DriveInput, type RaceRules } from './race.js';

// Preserve the solo harness while both modes use the same simulation.
export class PracticeRace {
  private race: Race;
  constructor(raceId: string, startAtMs: number, member: MemberView, course: Course, rules?: RaceRules) {
    this.race = new Race(raceId, startAtMs, [member], 'practice', course, rules);
  }
  get player() { return this.race.players[0]!; }
  get tick() { return this.race.tick; }
  get result() { return this.race.result; }
  get lastProcessedInputSeq() { return this.race.processedInput(this.player.memberId); }
  input(intent: DriveInput, seq: number, at: number) { this.race.input(this.player.memberId, intent, seq, at); }
  setConnected(value: boolean) { this.race.setConnected(this.player.memberId, value); }
  advance(now: number) { return this.race.advance(now); }
  dnf(reason: 'DISCONNECTED' | 'LEFT' | 'TIME_LIMIT') { this.race.dnf(this.player.memberId, reason); }
  snapshot(now: number) { return this.race.snapshot(now, this.player.memberId); }
}
