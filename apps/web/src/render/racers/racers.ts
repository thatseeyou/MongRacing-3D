import { Group, type Vector3 } from 'three';
import type { RigTextures } from './realistic-rig';
import type { CourseSpace } from '../space';
import type { RacerVisual } from '../types';
import { RacerActor } from './racer-actor';

export class Racers {
  readonly group = new Group();
  readonly trails = new Group();
  private actors = new Map<string, RacerActor>();

  private assets: RigTextures | null = null;

  setRealism(assets: RigTextures | null) {
    this.assets = assets;
    this.actors.forEach(actor => actor.setRealism(assets));
  }

  sync(space: CourseSpace, visuals: RacerVisual[], dt: number, time: number) {
    const seen = new Set<string>();
    for (const v of visuals) {
      seen.add(v.id);
      let actor = this.actors.get(v.id);
      if (actor && !actor.matches(v)) { this.remove(v.id); actor = undefined; }
      if (!actor) {
        actor = new RacerActor(v, this.trails, this.assets);
        this.actors.set(v.id, actor);
        this.group.add(actor.group);
      }
      actor.update(space, v, dt, time);
    }
    for (const id of [...this.actors.keys()]) if (!seen.has(id)) this.remove(id);
  }

  positionOf(id: string): Vector3 | null { return this.actors.get(id)?.position ?? null; }
  rearOf(id: string, out: Vector3): Vector3 | null { return this.actors.get(id)?.sampleRear(out) ?? null; }

  private remove(id: string) {
    const actor = this.actors.get(id);
    if (!actor) return;
    this.group.remove(actor.group);
    actor.dispose();
    this.actors.delete(id);
  }

  clear() { for (const id of [...this.actors.keys()]) this.remove(id); }
}
