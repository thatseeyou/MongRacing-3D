import { Vector3, type PerspectiveCamera } from 'three';
import type { CourseSpace } from './space';
import type { CameraMode } from './types';
import type { Kick } from './fx/effects';

export type Focus = { s: number; d: number; speed: number };
const ease = (t: number) => t * t * (3 - 2 * t);

export class CameraRig {
  realistic = false;
  private position = new Vector3();
  private target = new Vector3();
  private wantPosition = new Vector3();
  private wantTarget = new Vector3();
  private ready = false;
  private mode?: CameraMode;
  private shake = 0;
  private boost = 0;
  private fov = 62;
  private s = 0;

  get boostLevel() { return this.boost; }
  get focusPoint() { return this.target; }
  get courseS() { return this.s; }

  kick(k: Kick) { this.shake = Math.max(this.shake, k.shake); this.boost = Math.max(this.boost, k.boost); }

  // A new course moves the road, so the camera jumps instead of gliding across the sky.
  cut() { this.ready = false; }

  update(space: CourseSpace, camera: PerspectiveCamera, mode: CameraMode, focus: Focus | null, countdown: number, dt: number, time: number) {
    if (mode === 'grid' && mode !== this.mode && this.realistic) this.cut();
    this.mode = mode;
    const sharp = this.desire(space, mode, focus, countdown, time);
    const blend = this.ready ? 1 - Math.exp(-dt * sharp) : 1;
    this.position.lerp(this.wantPosition, blend);
    this.target.lerp(this.wantTarget, blend);
    this.ready = true;
    this.shake *= Math.exp(-dt * 5);
    this.boost *= Math.exp(-dt * 1.5);
    camera.position.copy(this.position).add(new Vector3(rand(), rand(), rand()).multiplyScalar(this.shake * 0.35));
    camera.lookAt(this.target);
    const speed = mode === 'chase' && focus ? focus.speed : 1;
    const lens = this.realistic ? 47 + Math.max(0, speed - 1) * 18 : 62 + Math.max(0, speed - 1) * 38;
    this.fov += (lens + this.boost * 6 - this.fov) * Math.min(1, dt * 3);
    camera.fov = this.fov;
    camera.updateProjectionMatrix();
  }

  private desire(space: CourseSpace, mode: CameraMode, focus: Focus | null, countdown: number, time: number): number {
    this.s = focus?.s ?? 0;
    if (mode === 'chase' && focus) { this.chase(space, focus); return 5; }
    if (mode === 'countdown' && focus) {
      const t = ease(Math.min(1, Math.max(0, 1 - countdown / 3)));
      this.grid(space, time);
      const gridPosition = this.wantPosition.clone(), gridTarget = this.wantTarget.clone();
      this.chase(space, focus);
      this.wantPosition.lerpVectors(gridPosition, this.wantPosition, t);
      this.wantTarget.lerpVectors(gridTarget, this.wantTarget, t);
      return 3;
    }
    if (mode === 'grid' || mode === 'countdown') { this.grid(space, time); return 1.5; }
    if (mode === 'finish') {
      this.s = space.length;
      const a = time * 0.15;
      space.coursePoint(space.length - 14 + Math.sin(a) * 10, Math.cos(a) * 14, 5 + Math.sin(a * 0.7) * 2, this.wantPosition);
      space.coursePoint(space.length, 0, 5, this.wantTarget);
      return 1.2;
    }
    const s = ((time * 16) % (space.length + 150)) - 60;
    this.s = Math.max(0, s);
    if (this.ready && this.position.distanceTo(space.coursePoint(s, 0)) > 120) this.ready = false;
    space.coursePoint(s, Math.sin(time * 0.07) * 9, 8 + Math.sin(time * 0.11) * 3, this.wantPosition);
    space.coursePoint(s + 35, 0, 1.5, this.wantTarget);
    return 2;
  }

  private chase(space: CourseSpace, focus: Focus) {
    if (this.realistic) {
      space.coursePoint(focus.s - 4.8, focus.d * 0.86, 2.36, this.wantPosition);
      space.coursePoint(focus.s + 6, focus.d * 0.91, 0.84, this.wantTarget);
      return;
    }
    space.coursePoint(focus.s - 6.8, focus.d * 0.75, 2.7, this.wantPosition);
    space.coursePoint(focus.s + 7, focus.d * 0.85, 1.1, this.wantTarget);
  }

  private grid(space: CourseSpace, time: number) {
    const a = Math.sin(time * 0.2);
    if (this.realistic) {
      space.coursePoint(5.6 + a * 0.6, a * 3 - 2, 1.65, this.wantPosition);
      space.coursePoint(0, -1.55, 0.86, this.wantTarget);
      return;
    }
    space.coursePoint(10 + Math.cos(time * 0.13) * 2, a * 5 - 1, 2.6, this.wantPosition);
    space.coursePoint(0, -2.6, 1.3, this.wantTarget);
  }
}

const rand = () => Math.random() - 0.5;
