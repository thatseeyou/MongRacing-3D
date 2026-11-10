import { CircleGeometry, Color, ConeGeometry, Group, Mesh, MeshStandardMaterial, OctahedronGeometry, type BufferGeometry } from 'three';
import { merge, part } from '../geometry';
import { glowMaterial, sceneryMaterial } from '../materials';
import { seeded } from '../math';
import type { CourseSpace } from '../space';
import { islandBody } from './props/island';
import { block, drum, rock, type Vec } from './solids';

export const WATER_Y = -10;
const RX = 78, RZ = 132, TAU = Math.PI * 2;
type Random = () => number;

// Random spot on the water; `from` keeps things off the open middle where the road crosses.
function afloat(random: Random, from = 0): Vec {
  const a = random() * TAU, r = from + (0.93 - from) * Math.sqrt(random());
  return [Math.cos(a) * RX * r, 0, Math.sin(a) * RZ * r];
}

function lotus(random: Random): BufferGeometry[] {
  const parts: BufferGeometry[] = [];
  for (let i = 0; i < 70; i++) {
    const [x, , z] = afloat(random), r = 1.2 + random() * 1.6;
    const pad = new CircleGeometry(r, 9, random() * TAU, TAU - 0.7).rotateX(-Math.PI / 2);
    parts.push(part(pad, i % 3 ? '#4f8f6a' : '#73ad6f', { at: [x, 0.12, z] }));
    if (i % 3) continue;
    for (let p = 0; p < 8; p++) {
      const a = p * TAU / 8, petal = new OctahedronGeometry(1).scale(0.45, 1.1, 0.2).rotateX(0.55).rotateY(a);
      parts.push(part(petal, p % 2 ? '#ffd9e6' : '#ff9ec4', { at: [x + Math.sin(a) * 0.65, 1.0, z + Math.cos(a) * 0.65] }));
    }
    parts.push(part(new ConeGeometry(0.36, 0.6, 6), '#ffd166', { at: [x, 0.8, z], rot: [Math.PI, 0, 0] }));
  }
  return parts;
}

function shore(random: Random, detailed: boolean): BufferGeometry[] {
  const parts: BufferGeometry[] = [];
  for (let i = 0; i < 44; i++) {
    const a = i * TAU / 44 + random() * 0.1, out = 1.015 + random() * 0.04, size = 1.2 + random() * 2.2;
    parts.push(part(rock(size, random), i % 2 ? '#8d8790' : '#a7a2ad', { at: [Math.cos(a) * RX * out, size * 0.2, Math.sin(a) * RZ * out], scale: [1, 0.7, 1] }));
  }
  if (!detailed) return parts;
  for (let i = 0; i < 36; i++) {
    const a = random() * TAU, edge = 0.94 + random() * 0.05;
    for (let b = 0; b < 5; b++) {
      const h = 2.2 + random() * 1.4, at: Vec = [Math.cos(a) * RX * edge + (random() - 0.5) * 1.6, h / 2, Math.sin(a) * RZ * edge + (random() - 0.5) * 1.6];
      parts.push(part(new ConeGeometry(0.09, h, 3, 1, true), b % 2 ? '#7d8f5a' : '#a3b072', { at, rot: [(random() - 0.5) * 0.3, 0, (random() - 0.5) * 0.3] }));
      if (b < 2) parts.push(drum(0.11, 0.11, 0.5, '#5a3d2b', [at[0], h * 0.86, at[2]], 4));
    }
  }
  return parts;
}

function floatingLamps(random: Random): { body: BufferGeometry[]; glow: BufferGeometry[] } {
  const body: BufferGeometry[] = [], glow: BufferGeometry[] = [];
  for (let i = 0; i < 26; i++) {
    const [x, , z] = afloat(random, 0.25), yaw: Vec = [0, random() * TAU, 0];
    body.push(drum(1.1, 0.9, 0.28, '#7a5238', [x, 0.2, z], 8), block([1.3, 0.12, 1.3], '#34465e', [x, 1.62, z], yaw));
    glow.push(block([1, 1.2, 1], '#ffc27a', [x, 0.95, z], yaw));
  }
  return { body, glow };
}

export function lake(space: CourseSpace, at: number, detailed: boolean): Group {
  const group = new Group(), center = space.coursePoint(at, 0), random = seeded(41);
  const basin = new Mesh(islandBody(5, detailed ? 32 : 20, 0.012), sceneryMaterial);
  basin.scale.set(85, 26, 140);
  const water = new Mesh(new CircleGeometry(1, 64), new MeshStandardMaterial({ color: '#2fa3b3', emissive: new Color('#0d4f6a'), metalness: 0.4, roughness: 0.15 }));
  water.rotation.x = -Math.PI / 2; water.scale.set(RX, RZ, 1); water.position.y = 0.05;
  group.add(basin, water);
  const lamps = detailed ? floatingLamps(random) : { body: [], glow: [] };
  group.add(new Mesh(merge([...shore(random, detailed), ...(detailed ? lotus(random) : []), ...lamps.body]), sceneryMaterial));
  if (lamps.glow.length) group.add(new Mesh(merge(lamps.glow), glowMaterial));
  group.position.set(center.x, WATER_Y, center.z);
  group.rotation.y = space.yawAt(at);
  return group;
}
