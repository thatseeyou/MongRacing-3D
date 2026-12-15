import { Color, Vector3 } from 'three';
import { BALANCE, getCourse, type CourseId } from '@mong-racing/shared';
import type { RealisticAssets } from './realistic-assets';
import { Stage } from './stage';
import { PostFx } from './post';
import { World } from './world/world';
import { Racers } from './racers/racers';
import { Hazards } from './fx/hazards';
import { Effects } from './fx/effects';
import { CameraRig, type Focus } from './camera-rig';
import { createCourseSpace, type CourseSpace } from './space';
import type { VisualEvent, VisualFrame } from './types';

export class DreamScene {
  private stage: Stage;
  private post: PostFx;
  private world: World;
  private racers = new Racers();
  private effects: Effects;
  private hazards: Hazards;
  private rig = new CameraRig();
  private realistic = false;
  private time = 0;
  private flash = 0;
  private flashColor = new Color();
  private selfId = '';
  private celebrateIn = 0;
  private rear = new Vector3();
  private space: CourseSpace;

  constructor(host: HTMLElement, low: boolean, courseId: CourseId) {
    this.space = createCourseSpace(getCourse(courseId));
    this.stage = new Stage(host);
    this.post = new PostFx(this.stage.renderer, this.stage.scene, this.stage.camera);
    this.world = new World(this.stage.scene, low, this.space);
    this.effects = new Effects(low);
    this.hazards = new Hazards(this.effects.glow);
    this.stage.scene.add(this.racers.group, this.racers.trails, this.hazards.group, this.effects.group);
    this.setQuality(low);
  }

  get canvas() { return this.stage.canvas; }

  setReducedMotion(reduced: boolean) { this.post.motion = !reduced; }

  setRealism(assets: RealisticAssets | null) {
    if (this.realistic === !!assets) return;
    this.world.setRealism(assets);
    this.racers.setRealism(assets);
    this.realistic = !!assets;
    this.rig.realistic = this.realistic;
    this.post.setRealism(this.realistic);
  }

  setQuality(low: boolean) {
    this.stage.renderer.shadowMap.enabled = !low;
    this.post.setQuality(low);
  }

  rebuildScenery(low: boolean) { this.world.setQuality(low); }

  setCourse(courseId: CourseId) {
    if (courseId === this.space.course.config.courseId) return;
    this.space = createCourseSpace(getCourse(courseId));
    this.world.setCourse(this.space);
    this.hazards.clear();
    this.rig.cut();
  }

  resize(width: number, height: number, pixelRatio: number) {
    this.stage.resize(width, height, pixelRatio);
    this.post.setSize(width, height, pixelRatio);
  }

  event(event: VisualEvent) {
    const k = this.effects.play(event, this.selfId, id => this.racers.positionOf(id));
    if (!k) return;
    this.rig.kick(k);
    if (k.flash > this.flash) { this.flash = k.flash; this.flashColor.copy(k.flashColor); }
  }

  reset() { this.hazards.clear(); }

  frame(f: VisualFrame, dt: number) {
    this.time += dt;
    this.selfId = f.racers.find(r => r.self)?.id ?? '';
    this.racers.sync(this.space, f.racers, dt, this.time);
    const v = f.focusId ? f.racers.find(r => r.id === f.focusId) : undefined;
    const focus: Focus | null = v ? { s: v.s, d: v.d, speed: v.vS / BALANCE.movement.baseSpeedMps } : null;
    const camera = this.stage.camera;
    this.rig.update(this.space, camera, f.mode, focus, f.countdown, dt, this.time);
    this.world.update(this.rig.courseS, this.rig.focusPoint, camera.position, this.time, dt, f.consumedGates);
    this.hazards.update(this.space, f.inks, f.wisps, f.tick, dt, this.time, id => this.racers.positionOf(id));
    for (const racer of f.racers) if (this.racers.rearOf(racer.id, this.rear)) this.effects.racer(racer, this.rear);
    this.celebrate(f.mode === 'finish', dt);
    this.effects.update(dt);
    this.render(f.mode === 'chase' && focus ? focus.speed : 1, dt);
  }

  private celebrate(active: boolean, dt: number) {
    if (!active || (this.celebrateIn -= dt) > 0) return;
    this.celebrateIn = 0.9 + Math.random() * 0.8;
    this.effects.celebrate(this.space.coursePoint(this.space.length + 4 + Math.random() * 10, (Math.random() - 0.5) * 24, 9 + Math.random() * 8));
  }

  private render(speed: number, dt: number) {
    const camera = this.stage.camera, height = this.stage.renderer.domElement.height;
    const scale = height / (2 * Math.tan((camera.fov * Math.PI) / 360));
    this.effects.setScale(scale);
    this.world.setPointScale(scale);
    const blur = Math.max(0, speed - 1) * 0.2 + this.rig.boostLevel * 0.04;
    this.flash *= Math.exp(-dt * 4);
    this.post.render({ blur, aberration: 0.0025 + blur * 0.05, vignette: 0.32 + blur * 0.5, flash: this.flash, flashColor: this.flashColor }, this.time);
  }

  dispose() {
    this.racers.clear();
    this.world.dispose();
    this.hazards.clear();
    this.post.dispose();
    this.stage.dispose();
  }
}
