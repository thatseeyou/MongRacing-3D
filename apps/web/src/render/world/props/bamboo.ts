import { OctahedronGeometry, Vector3, type BufferGeometry } from 'three';
import { merge, part } from '../../geometry';
import { seeded } from '../../math';
import { drum, lathe, limb, placed, tube, type Pt } from '../solids';
import type { PropModel } from './model';

const TAU = Math.PI * 2;
const SHOOT: Pt[] = [[0.16, 0], [0.19, 0.12], [0.13, 0.14], [0.15, 0.3], [0.09, 0.32], [0.1, 0.5], [0.04, 0.52], [0, 0.78]];
const blade = (color: string, at: [number, number, number], pitch: number, yaw: number) =>
  part(new OctahedronGeometry(1).scale(0.48, 0.054, 0.125).rotateZ(pitch).rotateY(yaw), color, { at });

function spray(y: number, yaw: number, blades: number, reach = 1) {
  const pieces = [limb(new Vector3(), new Vector3(1.28, 0.42, 0), 0.036, 0.012, '#64784b', 4)];
  for (let i = 0; i < blades; i++) {
    const t = (i + 1) / blades, side = i % 2 ? 1 : -1;
    pieces.push(blade(i % 3 ? '#628e57' : '#99b767', [1.12 * t + 0.29, 0.36 * t - 0.08, -side * 0.17], -0.25 - t * 0.25, side * 0.62));
  }
  return merge(pieces).scale(reach, reach, reach).rotateY(yaw).translate(0, y, 0);
}

// The top of a culm arches over under the weight of its leaves.
function plume(h: number, yaw: number): BufferGeometry {
  const pieces = [part(tube([[0, -0.3, 0], [0.12, 0.5, 0], [0.55, 1.05, 0], [1.15, 1.15, 0]], 0.03, 4, 6), '#95b86b')];
  for (let i = 0; i < 5; i++) pieces.push(blade(i % 2 ? '#628e57' : '#99b767', [0.5 + i * 0.22, 0.95 + i * 0.02, (i % 2 ? 1 : -1) * 0.14], -0.5, (i % 2 ? 1 : -1) * 0.5));
  return merge(pieces).rotateY(yaw).translate(0, h, 0);
}

function culm(h: number, radius: number, light: boolean, detailed: boolean, random: () => number): BufferGeometry {
  const stem = [drum(radius * 0.62, radius, h, light ? '#95b86b' : '#698955', [0, h / 2, 0])];
  for (let n = 1.6; n < h; n += 1.6) {
    stem.push(drum(radius * 0.96, radius * 1.04, 0.09, '#536747', [0, n, 0]));
    if (n <= h * 0.42) continue;
    const yaw = random() * TAU;
    stem.push(spray(n, yaw, detailed ? 7 : 3));
    if (detailed) stem.push(spray(n + 0.12, yaw + Math.PI * (0.8 + random() * 0.4), 5, 0.75));
  }
  if (detailed) stem.push(plume(h, random() * TAU));
  return merge(stem);
}

function undergrowth(random: () => number): BufferGeometry[] {
  const parts: BufferGeometry[] = [];
  for (let i = 0; i < 3; i++) {
    const shoot = part(lathe(SHOOT, 6), i % 2 ? '#8a7450' : '#9a8a5c');
    parts.push(placed(shoot, [(random() - 0.5) * 3, 0, (random() - 0.5) * 3], 0.8 + random() * 0.7));
    parts.push(culm(3 + random() * 2.5, 0.06, i % 2 === 0, true, random).rotateZ((random() - 0.5) * 0.3).translate((random() - 0.5) * 4, 0, (random() - 0.5) * 4));
  }
  for (let i = 0; i < 8; i++) parts.push(blade(i % 2 ? '#b7a560' : '#99b767', [(random() - 0.5) * 4.4, 0.04, (random() - 0.5) * 4.4], 0, random() * TAU));
  return parts;
}

export function bambooGrove(seed: number, detailed: boolean): PropModel {
  const random = seeded(seed), stems: BufferGeometry[] = [];
  for (let i = 0; i < 7; i++) {
    const x = (random() - 0.5) * 3.4, z = (random() - 0.5) * 3.4, h = 8 + random() * 7, lean = (random() - 0.5) * 0.16;
    stems.push(culm(h, 0.12, i % 2 === 0, detailed, random).rotateZ(lean).translate(x, 0, z));
  }
  if (detailed) stems.push(...undergrowth(random));
  return { body: merge(stems) };
}
