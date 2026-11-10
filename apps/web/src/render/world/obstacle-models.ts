import { CircleGeometry, OctahedronGeometry, TorusGeometry, Vector3, type BufferGeometry } from 'three';
import { merge, part } from '../geometry';
import { seeded } from '../math';
import { block, drum, lathe, limb, placed, rock, tube, type Pt, type Vec } from './solids';

const TAU = Math.PI * 2;
type Random = () => number;
const BASKET: Pt[] = [[0, 0], [0.52, 0], [0.6, 0.06], [0.7, 0.4], [0.77, 0.74], [0.74, 0.82], [0.66, 0.74], [0, 0.72]];
const GOURD: Pt[] = [[0, 0], [0.14, 0.02], [0.22, 0.12], [0.2, 0.24], [0.08, 0.3], [0.03, 0.31], [0.03, 0.38], [0, 0.39]];
const flat = (rx: number): Vec => [rx, 0, 0];

function basket(color: string): BufferGeometry[] {
  const parts = [part(lathe(BASKET, 12), color), part(new TorusGeometry(0.75, 0.06, 6, 14), '#6b4a2a', { at: [0, 0.8, 0], rot: flat(Math.PI / 2) })];
  for (const [r, y] of [[0.655, 0.22], [0.735, 0.56]] as Pt[]) parts.push(part(new TorusGeometry(r, 0.035, 5, 12), '#6b4a2a', { at: [0, y, 0], rot: flat(Math.PI / 2) }));
  for (let i = 0; i < 10; i++) {
    const a = i * TAU / 10, at = (r: number, y: number) => new Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
    parts.push(limb(at(0.61, 0.05), at(0.79, 0.76), 0.022, 0.022, '#8a6a42', 3));
  }
  for (const side of [-1, 1]) parts.push(part(tube([[side * 0.72, 0.78, -0.22], [side * 0.97, 1.0, 0], [side * 0.72, 0.78, 0.22]], 0.035, 4, 6), '#6b4a2a'));
  return parts;
}

function stones(random: Random): BufferGeometry[] {
  const colors = ['#8d8a9a', '#a7a3b5', '#6f6c7d'], parts: BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) parts.push(part(rock(0.26 * (0.7 + random() * 0.5), random, 1), colors[i % 3]!, { at: [(random() - 0.5) * 0.9, 0.85 + random() * 0.25, (random() - 0.5) * 0.9] }));
  for (let i = 0; i < 5; i++) parts.push(part(rock(0.09 + random() * 0.05, random), colors[i % 3]!, { at: [(random() - 0.5) * 1.1, 0.8 + random() * 0.4, (random() - 0.5) * 1.1] }));
  return parts;
}

function flower(color: string, at: Vec, random: Random): BufferGeometry[] {
  const lean = (random() - 0.5) * 0.5, turn = random() * TAU;
  const petals = Array.from({ length: 5 }, (_, i) => {
    const petal = new OctahedronGeometry(1).scale(0.12, 0.035, 0.07).translate(0.11, 0, 0).rotateZ(0.35).rotateY(turn + i * TAU / 5);
    return part(petal, color, { at, rot: [lean, 0, lean] });
  });
  return [...petals, part(rock(0.05, random), '#ffd166', { at: [at[0], at[1] + 0.02, at[2]] })];
}

function blooms(random: Random): BufferGeometry[] {
  const colors = ['#ff7aa8', '#ffd166', '#ffffff', '#c58bff'], parts: BufferGeometry[] = [];
  for (let i = 0; i < 12; i++) parts.push(...flower(colors[i % 4]!, [(random() - 0.5) * 1.0, 0.86 + random() * 0.22, (random() - 0.5) * 1.0], random));
  for (let i = 0; i < 8; i++) {
    const leaf = new OctahedronGeometry(1).scale(0.2, 0.03, 0.08).rotateZ(0.3 + random() * 0.5).rotateY(random() * TAU);
    parts.push(part(leaf, i % 2 ? '#5f9f42' : '#7cbf55', { at: [(random() - 0.5) * 1.1, 0.78 + random() * 0.1, (random() - 0.5) * 1.1] }));
  }
  return parts;
}

function wheel(z: number): BufferGeometry[] {
  const parts = [part(new TorusGeometry(0.36, 0.05, 6, 14), '#3d2a1e', { at: [0, 0.4, z] }), drum(0.08, 0.08, 0.14, '#6b4a2a', [0, 0.4, z], 8, flat(Math.PI / 2))];
  for (let i = 0; i < 8; i++) {
    const a = i * TAU / 8;
    parts.push(limb(new Vector3(0, 0.4, z), new Vector3(Math.cos(a) * 0.35, 0.4 + Math.sin(a) * 0.35, z), 0.022, 0.022, '#5a3a22', 3));
  }
  return parts;
}

function cart(random: Random): BufferGeometry[] {
  const parts = [
    block([1.3, 0.08, 0.9], '#9a5b34', [0, 0.56, 0]), block([1.3, 0.34, 0.05], '#9a5b34', [0, 0.77, 0.45]), block([1.3, 0.34, 0.05], '#9a5b34', [0, 0.77, -0.45]),
    block([0.05, 0.34, 0.9], '#8a4f2c', [0.65, 0.77, 0]), block([0.05, 0.34, 0.9], '#8a4f2c', [-0.65, 0.77, 0]),
    drum(0.04, 0.04, 1.2, '#3d2a1e', [0, 0.4, 0], 6, flat(Math.PI / 2)), ...wheel(0.56), ...wheel(-0.56),
    drum(0.03, 0.03, 0.66, '#6b3a22', [1.72, 0.94, 0], 6, flat(Math.PI / 2)),
  ];
  for (const z of [-0.3, 0.3]) parts.push(limb(new Vector3(0.6, 0.6, z), new Vector3(1.75, 0.95, z), 0.035, 0.03, '#6b3a22', 5), block([0.06, 0.54, 0.06], '#6b3a22', [0.52, 0.27, z]));
  for (const x of [-0.65, 0.65]) for (const z of [-0.45, 0.45]) parts.push(block([0.08, 0.5, 0.08], '#6b3a22', [x, 0.8, z]));
  for (let i = 0; i < 5; i++) parts.push(placed(part(lathe(GOURD, 8), i % 2 ? '#e8603c' : '#f2a33a'), [(random() - 0.5) * 0.8, 0.6 + (i > 2 ? 0.25 : 0), (random() - 0.5) * 0.5], 0.9 + random() * 0.5));
  return parts;
}

// [z, y] of each stalk end-on: four on the ground, three nested on top.
const PILE: Pt[] = [[-0.33, 0.11], [-0.11, 0.11], [0.11, 0.11], [0.33, 0.11], [-0.22, 0.3], [0, 0.3], [0.22, 0.3]];

function bundle(random: Random): BufferGeometry[] {
  const parts: BufferGeometry[] = [], sideways: Vec = [0, 0, Math.PI / 2];
  PILE.forEach(([z, y], i) => {
    const x = (random() - 0.5) * 0.24;
    parts.push(drum(0.11, 0.11, 2.2, i % 2 ? '#7cbf55' : '#5f9f42', [x, y, z], 7, sideways));
    for (const n of [-0.7, 0, 0.7]) parts.push(drum(0.122, 0.122, 0.05, '#4c7d38', [x + n + (random() - 0.5) * 0.2, y, z], 7, sideways));
    for (const end of [-1, 1]) parts.push(part(new CircleGeometry(0.08, 7).rotateY(end * Math.PI / 2), '#2f4a25', { at: [x + end * 1.101, y, z] }));
  });
  for (const x of [-0.5, 0.5]) {
    parts.push(part(new TorusGeometry(0.47, 0.045, 6, 14), '#c9a46a', { at: [x, 0.2, 0], rot: [0, Math.PI / 2, 0], scale: [1, 0.62, 1] }), part(rock(0.08, random), '#c9a46a', { at: [x, 0.5, 0] }));
    for (const z of [-1, 1]) parts.push(limb(new Vector3(x, 0.5, 0), new Vector3(x + 0.08, 0.36, z * 0.3), 0.025, 0.015, '#c9a46a', 3));
  }
  return parts;
}

export const OBSTACLE_MODELS: Record<string, () => BufferGeometry> = {
  'stone-basket': () => merge([...basket('#b08a5a'), ...stones(seeded(1))]),
  'flower-basket': () => merge([...basket('#c99a62'), ...blooms(seeded(2))]),
  'small-cart': () => merge(cart(seeded(3))),
  'bamboo-bundle': () => merge(bundle(seeded(4))),
};
