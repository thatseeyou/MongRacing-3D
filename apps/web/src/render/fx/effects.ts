import { Color, Euler, Group, Vector3 } from 'three';
import type { ItemId } from '@mong-racing/shared';
import type { RacerVisual, VisualEvent } from '../types';
import { Particles, type Emit } from './particles';
import { Shockwaves } from './shockwaves';

export type Kick = { shake: number; flash: number; flashColor: Color; boost: number };
const rgb = (r: number, g: number, b: number) => new Color(r, g, b);
const GOLD = rgb(3, 2.2, 0.8), CYAN = rgb(1, 2.8, 3.2), VIOLET = rgb(2.2, 1, 3.6), WHITE = rgb(3, 3, 3), INK = rgb(0.06, 0.03, 0.12);
const FIREWORK = [rgb(3.4, 1, 1.4), rgb(1, 2.4, 3.6), rgb(3.4, 2.8, 0.8), rgb(1.2, 3.4, 1.6), rgb(2.6, 1.2, 3.6)];
const USE: Record<ItemId, Color> = { wind: CYAN, ink: VIOLET, talisman: GOLD, wisp: VIOLET, cloud: WHITE };

// Turns server events and per-racer flags into particles, rings and camera kicks; owns no game rules.
export class Effects {
  readonly group = new Group();
  readonly glow: Particles;
  private ink: Particles;
  private waves = new Shockwaves();
  private pending: { at: Vector3; delay: number }[] = [];
  private tmp = new Vector3();

  constructor(low: boolean) {
    this.glow = new Particles(low ? 1500 : 4000, true);
    this.ink = new Particles(low ? 300 : 800, false);
    this.group.add(this.glow.points, this.ink.points, this.waves.group);
  }

  setScale(scale: number) { this.glow.setScale(scale); this.ink.setScale(scale); }

  play(event: VisualEvent, selfId: string, positionOf: (id: string) => Vector3 | null): Kick | null {
    const id = 'memberId' in event ? event.memberId : event.targetId, at = positionOf(id);
    if (!at) return null;
    const self = id === selfId, center = this.tmp.copy(at).setY(at.y + 0.9);
    switch (event.kind) {
      case 'ITEM_GRANTED':
        this.burst(center, GOLD, 40, 5, 0.5); this.waves.spawn(at.clone().setY(at.y + 0.1), GOLD, 2, 0.5);
        return self ? kick(0, 0.12, GOLD, 0) : null;
      case 'ITEM_USED': return this.used(event.itemId, center, at, self);
      case 'HIT':
        if (event.cause === 'ink') this.splash(center); else this.burst(center, event.cause === 'wisp' ? VIOLET : rgb(3.2, 1.4, 0.6), 70, 8, 0.7);
        this.waves.spawn(at.clone().setY(at.y + 0.1), rgb(3.4, 0.8, 1.2), 3.5, 0.5);
        return self ? kick(0.7, 0.45, rgb(1, 0.15, 0.35), 0) : null;
      case 'BLOCKED':
        this.burst(center, GOLD, 50, 6, 0.6); this.waves.spawn(center.clone(), GOLD, 2.6, 0.5, new Euler(0, 0, 0));
        return self ? kick(0.2, 0.3, GOLD, 0) : null;
      case 'FINISHED':
        for (let i = 0; i < (self ? 8 : 3); i++) this.pending.push({ at: at.clone().setY(at.y + 6 + Math.random() * 6).add(new Vector3((Math.random() - 0.5) * 14, 0, (Math.random() - 0.5) * 14)), delay: i * 0.28 });
        return self ? kick(0, 0.35, WHITE, 0) : null;
      case 'DNF':
        this.burst(center, rgb(0.8, 0.8, 0.9), 30, 3, 1);
        return null;
    }
  }

  private used(item: ItemId, center: Vector3, at: Vector3, self: boolean): Kick | null {
    this.burst(center, USE[item], item === 'cloud' ? 60 : 36, item === 'wind' ? 9 : 5, 0.6);
    if (item === 'ink') this.splash(center);
    this.waves.spawn(at.clone().setY(at.y + 0.1), USE[item], item === 'wind' ? 3.2 : 2.2, 0.5);
    return self ? kick(0, 0.08, USE[item], item === 'wind' ? 1 : 0) : null;
  }

  racer(v: RacerVisual, rear: Vector3) {
    if (v.hidden) return;
    if (v.wind) this.glow.emit({ at: rear, count: 2, color: CYAN, color2: WHITE, speed: 1.2, size: [0.12, 0.3], life: [0.3, 0.6], spread: 0.5 });
    if (v.slow && Math.random() < 0.5) this.ink.emit({ at: rear, count: 1, color: INK, speed: 0.6, size: [0.25, 0.45], life: [0.5, 0.9], gravity: 4, spread: 0.6 });
    if (v.cloud && Math.random() < 0.6) this.glow.emit({ at: rear, count: 1, color: rgb(1.2, 1.2, 1.4), speed: 0.5, size: [0.5, 0.9], life: [0.5, 1], spread: 0.8 });
  }

  private burst(at: Vector3, color: Color, count: number, speed: number, life: number) {
    this.glow.emit({ at, count, color, color2: WHITE, speed, size: [0.15, 0.4], life: [life * 0.5, life], drag: 2.4, up: 1.5 });
  }

  private splash(at: Vector3) {
    const e: Emit = { at, count: 40, color: INK, color2: rgb(0.3, 0.1, 0.5), speed: 5, size: [0.3, 0.6], life: [0.5, 0.9], gravity: 9, up: 3 };
    this.ink.emit(e);
  }

  update(dt: number) {
    for (const firework of this.pending) {
      firework.delay -= dt;
      if (firework.delay > 0) continue;
      const color = FIREWORK[Math.floor(Math.random() * FIREWORK.length)]!;
      this.glow.emit({ at: firework.at, count: 120, color, color2: WHITE, speed: 11, size: [0.2, 0.45], life: [0.9, 1.6], drag: 1.6, gravity: 3 });
      this.waves.spawn(firework.at, color, 6, 0.8, new Euler(Math.random(), Math.random(), 0));
    }
    this.pending = this.pending.filter(f => f.delay > 0);
    this.glow.update(dt); this.ink.update(dt); this.waves.update(dt);
  }

  celebrate(at: Vector3) { this.pending.push({ at: at.clone(), delay: 0 }); }
}

const kick = (shake: number, flash: number, flashColor: Color, boost: number): Kick => ({ shake, flash, flashColor, boost });
