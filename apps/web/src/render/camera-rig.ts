import { Vector3, type PerspectiveCamera } from 'three';
import { COURSE_LENGTH, coursePoint } from './space';
import type { CameraMode } from './types';
import type { Kick } from './fx/effects';

export type Focus = { s: number; d: number; speed: number };
const ease = (t: number) => t * t * (3 - 2 * t);

export class CameraRig {
  private position = new Vector3();
  private target = new Vector3();
  private wantPosition = new Vector3();
  private wantTarget = new Vector3();
  private ready = false;
  private shake = 0;
  private boost = 0;
  private fov = 62;
  private s = 0;

  get boostLevel() { return this.boost; }
  get focusPoint() { return this.target; }
  get courseS() { return this.s; }

  kick(k: Kick) { this.shake = Math.max(this.shake, k.shake); this.boost = Math.max(this.boost, k.boost); }

  update(camera: PerspectiveCamera, mode: CameraMode, focus: Focus | null, countdown: number, dt: number, time: number) {
    const sharp = this.desire(mode, focus, countdown, time);
    const blend = this.ready ? 1 - Math.exp(-dt * sharp) : 1;
    this.position.lerp(this.wantPosition, blend);
    this.target.lerp(this.wantTarget, blend);
    this.ready = true;
    this.shake *= Math.exp(-dt * 5);
    this.boost *= Math.exp(-dt * 1.5);
    camera.position.copy(this.position).add(new Vector3(rand(), rand(), rand()).multiplyScalar(this.shake * 0.35));
    camera.lookAt(this.target);
    const speed = mode === 'chase' && focus ? focus.speed : 1;
    this.fov += (62 + Math.max(0, speed - 1) * 38 + this.boost * 6 - this.fov) * Math.min(1, dt * 3);
    camera.fov = this.fov;
    camera.updateProjectionMatrix();
  }

  private desire(mode: CameraMode, focus: Focus | null, countdown: number, time: number): number {
    this.s = focus?.s ?? 0;
    if (mode === 'chase' && focus) { this.chase(focus); return 5; }
    if (mode === 'countdown' && focus) {
      const t = ease(Math.min(1, Math.max(0, 1 - countdown / 3)));
      this.grid(time);
      const gridPosition = this.wantPosition.clone(), gridTarget = this.wantTarget.clone();
      this.chase(focus);
      this.wantPosition.lerpVectors(gridPosition, this.wantPosition, t);
      this.wantTarget.lerpVectors(gridTarget, this.wantTarget, t);
      return 3;
    }
    if (mode === 'grid' || mode === 'countdown') { this.grid(time); return 1.5; }
    if (mode === 'finish') {
      this.s = COURSE_LENGTH;
      const a = time * 0.15;
      coursePoint(COURSE_LENGTH - 14 + Math.sin(a) * 10, Math.cos(a) * 14, 5 + Math.sin(a * 0.7) * 2, this.wantPosition);
      coursePoint(COURSE_LENGTH, 0, 5, this.wantTarget);
      return 1.2;
    }
    const s = ((time * 16) % (COURSE_LENGTH + 150)) - 60;
    this.s = Math.max(0, s);
    if (this.ready && this.position.distanceTo(coursePoint(s, 0)) > 120) this.ready = false;
    coursePoint(s, Math.sin(time * 0.07) * 9, 8 + Math.sin(time * 0.11) * 3, this.wantPosition);
    coursePoint(s + 35, 0, 1.5, this.wantTarget);
    return 2;
  }

  private chase(focus: Focus) {
    coursePoint(focus.s - 6.8, focus.d * 0.75, 2.7, this.wantPosition);
    coursePoint(focus.s + 7, focus.d * 0.85, 1.1, this.wantTarget);
  }

  private grid(time: number) {
    const a = Math.sin(time * 0.2);
    coursePoint(10 + Math.cos(time * 0.13) * 2, a * 5 - 1, 2.6, this.wantPosition);
    coursePoint(0, -2.6, 1.3, this.wantTarget);
  }
}

const rand = () => Math.random() - 0.5;
