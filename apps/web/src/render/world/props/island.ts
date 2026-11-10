import { Color, ConeGeometry, OctahedronGeometry, Vector3, type BufferGeometry } from 'three';
import { jitter, merge, part } from '../../geometry';
import { seeded } from '../../math';
import { drum, lathe, limb, paintFaces, rock, type Pt } from '../solids';
import type { PropModel } from './model';

const PROFILE: Pt[] = [[0, -2.7], [0.16, -2.35], [0.3, -1.75], [0.52, -1.25], [0.74, -0.8], [0.9, -0.58], [0.87, -0.45],
  [0.99, -0.33], [0.975, -0.12], [1.02, -0.1], [1, 0], [0, 0]];
const TURF = new Color('#8fbf7a'), EARTH = new Color('#9a8578'), CLAY = new Color('#bda797'), ROOT = new Color('#8a6f8f');
const strata = (y: number) => y > -0.11 ? TURF : y > -0.45 ? EARTH : y > -0.6 ? CLAY : ROOT;
const TAU = Math.PI * 2;

// Unit-radius floating rock with its turf top at y=0; `wobble` bends the round outline into a natural shore.
export function islandBody(seed: number, segments: number, wobble: number): BufferGeometry {
  const random = seeded(seed), phase = [random() * TAU, random() * TAU, random() * TAU];
  const body = part(lathe(PROFILE, segments), '#ffffff'), pos = body.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), a = Math.atan2(z, x);
    const wave = Math.sin(2 * a + phase[0]!) + 0.6 * Math.sin(3 * a + phase[1]!) + 0.35 * Math.sin(5 * a + phase[2]! - y * 2);
    const k = 1 + wobble * wave * (1 - y * 0.6);
    pos.setXYZ(i, x * k, y, z * k);
  }
  body.computeVertexNormals();
  return paintFaces(body, (_x, y) => strata(y));
}

const ring = (angle: number, r: number, y: number) => new Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r);

function rocks(random: () => number, detailed: boolean): BufferGeometry[] {
  const parts: BufferGeometry[] = [];
  for (let i = 0; i < 7; i++) {
    const at = ring(i * TAU / 7 + random() * 0.5, 0.74 + random() * 0.08, 0.02);
    parts.push(part(rock(0.06 + random() * 0.05, random), i % 2 ? '#657d58' : '#8d8790', { at: at.toArray(), scale: [1, 1.3, 0.8] }));
  }
  if (!detailed) return parts;
  for (let i = 0; i < 3; i++) {
    const cone = jitter(new ConeGeometry(0.17 + random() * 0.1, 0.8 + random() * 0.4, 6, 2).toNonIndexed(), 0.07, random);
    parts.push(part(cone, '#8a6f8f', { at: ring(i * TAU / 3 + random(), 0.42, -1.3).toArray(), rot: [Math.PI, 0, 0] }));
  }
  for (let i = 0; i < 4; i++) parts.push(part(rock(0.05 + random() * 0.06, random), '#a38fa8', { at: ring(random() * TAU, 1.15 + random() * 0.35, -0.5 - random() * 1.1).toArray() }));
  return parts;
}

function growth(random: () => number): BufferGeometry[] {
  const parts: BufferGeometry[] = [];
  for (let i = 0; i < 12; i++) {
    const at = ring(random() * TAU, 0.5 + random() * 0.3, 0);
    for (let b = 0; b < 3; b++) {
      const blade = new ConeGeometry(0.012, 0.1 + random() * 0.06, 3, 1, true);
      parts.push(part(blade, b ? '#6fa55f' : '#a9d27f', { at: [at.x + (b - 1) * 0.022, 0.05, at.z], rot: [(random() - 0.5) * 0.9, 0, (1 - b) * 0.6] }));
    }
  }
  for (let i = 0; i < 6; i++) {
    parts.push(part(new OctahedronGeometry(0.024), ['#ff9ec4', '#fff6e0', '#ffd166'][i % 3]!, { at: ring(random() * TAU, 0.35 + random() * 0.45, 0.03).toArray() }));
  }
  for (let i = 0; i < 3; i++) parts.push(drum(0.085, 0.1, 0.02, '#b9b0a8', ring(random() * TAU, 0.2 + i * 0.18, 0.006).toArray()));
  for (let i = 0; i < 5; i++) {
    const a = i * TAU / 5 + random(), length = 0.45 + random() * 0.4;
    parts.push(limb(ring(a, 0.9, -0.12), ring(a + 0.1, 0.8, -0.12 - length), 0.022, 0.006, '#6b5a4a', 4));
  }
  return parts;
}

export function island(seed: number, detailed: boolean): PropModel {
  const random = seeded(seed + 500);
  const parts = [islandBody(seed, detailed ? 14 : 10, 0.07), ...rocks(random, detailed)];
  if (detailed) parts.push(...growth(random));
  return { body: merge(parts) };
}
