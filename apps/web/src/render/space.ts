import { Vector3, type Object3D } from 'three';
import { courseSampler } from '@mong-racing/shared';

export const COURSE_LENGTH = courseSampler.lengthM;
const clampS = (s: number) => Math.min(COURSE_LENGTH, Math.max(0, s));
export const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// Physics is flat (s,d); height is visual only so it never changes server judgement.
export function elevationAt(s: number): number {
  const rolling = (Math.sin(s / 130) * 2.4 + Math.sin(s / 57 + 1.3) * 0.9) * smoothstep(0, 90, s) * (1 - smoothstep(1380, 1500, s));
  const bridge = Math.sin(Math.PI * smoothstep(470, 790, s)) * 6;
  return rolling + bridge + smoothstep(1400, 1760, s) * 18;
}

export const widthAt = (s: number) => courseSampler.widthAt(clampS(s));
export const yawAt = (s: number) => -courseSampler.headingAt(clampS(s));
export const pitchAt = (s: number) => Math.atan2(elevationAt(s + 1.5) - elevationAt(s - 1.5), 3);

// Shared x is mirrored so that +d (server "right") renders on the viewer's right in three.js.
export function coursePoint(s: number, d: number, lift = 0, out = new Vector3()): Vector3 {
  const clamped = clampS(s), extra = s - clamped;
  const base = courseSampler.worldAt(clamped, d), heading = courseSampler.headingAt(clamped);
  return out.set(-(base.x + Math.sin(heading) * extra), elevationAt(s) + lift, base.z + Math.cos(heading) * extra);
}

const roadSamples = Array.from({ length: Math.ceil(COURSE_LENGTH / 4) + 1 }, (_, i) => coursePoint(Math.min(COURSE_LENGTH, i * 4), 0));
// Curvy stretches fold back toward each other, so a side offset from one stretch can land on another.
export function nearRoad(point: Vector3, clearance: number): boolean {
  return roadSamples.some(p => Math.hypot(p.x - point.x, p.z - point.z) < clearance);
}

export function placeOnCourse(object: Object3D, s: number, d: number, lift = 0, roll = 0) {
  coursePoint(s, d, lift, object.position);
  object.rotation.set(-pitchAt(s), yawAt(s), roll, 'YXZ');
}

export function lateralAxis(s: number, out = new Vector3()): Vector3 {
  const yaw = yawAt(s);
  return out.set(-Math.cos(yaw), 0, Math.sin(yaw));
}

export function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
