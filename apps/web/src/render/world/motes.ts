import { Points, type ShaderMaterial, type Vector3 } from 'three';
import { pointGeometry, pointMaterial } from '../fx/particles';
import type { Palette } from '../theme';

const BOX = { x: 70, y: 26, z: 70 };
// Per section: embers rise, petals and leaves fall and sway, fireflies wander, dream dust drifts.
type Motion = { fall: number; sway: number; size: number; flicker: number };
const MOTION: Record<string, Motion> = {
  village: { fall: -0.6, sway: 0.4, size: 0.18, flicker: 0.6 },
  'flower-bridge': { fall: 1.1, sway: 1.4, size: 0.26, flicker: 0.1 },
  bamboo: { fall: 0.05, sway: 0.9, size: 0.2, flicker: 1 },
  'cloud-garden': { fall: 0.35, sway: 0.5, size: 0.16, flicker: 0.8 },
  'maple-pass': { fall: 0.9, sway: 1.7, size: 0.28, flicker: 0.1 },
  'moonlit-lake': { fall: -0.05, sway: 0.7, size: 0.2, flicker: 1 },
};

export class Motes {
  readonly points: Points;
  private buffers;
  private seeds: Float32Array;

  constructor(private count: number) {
    this.buffers = pointGeometry(count);
    this.seeds = Float32Array.from({ length: count }, () => Math.random() * 100);
    for (let i = 0; i < count * 3; i++) this.buffers.position[i] = (Math.random() - 0.5) * 2 * [BOX.x, BOX.y, BOX.z][i % 3]!;
    this.points = new Points(this.buffers.geometry, pointMaterial(true));
    this.points.frustumCulled = false;
  }

  setScale(scale: number) { (this.points.material as ShaderMaterial).uniforms.uScale!.value = scale; }

  update(dt: number, time: number, section: string, camera: Vector3, palette: Palette) {
    const motion = MOTION[section]!, { position, color, size, alpha } = this.buffers;
    for (let i = 0; i < this.count; i++) {
      const seed = this.seeds[i]!, j = i * 3;
      position[j] = camera.x + wrap(position[j]! - camera.x + Math.sin(time * 0.7 + seed) * motion.sway * dt, BOX.x);
      position[j + 1] = camera.y + wrap(position[j + 1]! - camera.y - motion.fall * dt, BOX.y);
      position[j + 2] = camera.z + wrap(position[j + 2]! - camera.z + Math.cos(time * 0.6 + seed * 1.3) * motion.sway * dt, BOX.z);
      color.set([palette.mote.r * 2.2, palette.mote.g * 2.2, palette.mote.b * 2.2], j);
      size[i] = motion.size * (0.7 + (seed % 1) * 0.6);
      alpha[i] = 0.75 * (1 - motion.flicker * 0.5 * (1 + Math.sin(time * 3 + seed * 7)));
    }
    for (const name of ['position', 'aSize', 'aAlpha', 'aColor']) this.buffers.geometry.attributes[name]!.needsUpdate = true;
  }
}

// World-space motes wrapped around the camera so they stream past and convey speed.
const wrap = (v: number, limit: number) => ((((v + limit) % (limit * 2)) + limit * 2) % (limit * 2)) - limit;
