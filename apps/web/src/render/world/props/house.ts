import type { BufferGeometry } from 'three';
import { merge, part } from '../../geometry';
import { block, drum, lathe, placed, type Pt } from '../solids';
import type { PropModel } from './model';
import { gables, rafters, tiledRoof, type Roof } from './roof';

const ROOF: Roof = { width: 4.3, depth: 3.65, rise: 1.15, eave: 2.41 };
const WOOD = '#6b3a2a', DARK = '#3b2a22', PLASTER = '#f1e6d2', STONE = '#8d8790', GLOW = '#ffb45c';
const JAR: Pt[] = [[0, 0], [0.13, 0], [0.21, 0.14], [0.22, 0.28], [0.15, 0.4], [0.17, 0.45], [0, 0.45]];

function shell(): BufferGeometry[] {
  return [
    block([3.6, 0.3, 3.0], '#5b4636', [0, 0.15, 0]),
    block([3.0, 2.0, 2.4], PLASTER, [0, 1.3, 0]),
    ...[0.42, 1.3, 2.2].map(y => block([3.08, 0.14, 2.48], WOOD, [0, y, 0])),
    block([4.2, 0.18, 3.6], '#2b3346', [0, 2.32, 0]),
    ...gables(ROOF, 1.56, 2.41, PLASTER),
  ];
}

function pillars(detailed: boolean): BufferGeometry[] {
  const parts: BufferGeometry[] = [];
  for (const x of [-1.5, -0.5, 0.5, 1.5]) for (const z of [-1.2, 1.2]) {
    parts.push(drum(0.1, 0.11, 1.9, WOOD, [x, 1.25, z]));
    if (detailed) parts.push(drum(0.15, 0.18, 0.08, STONE, [x, 0.34, z]));
  }
  return parts;
}

function door(): BufferGeometry[] {
  const parts = [block([0.95, 0.09, 0.1], WOOD, [0, 1.87, 1.23])];
  for (const side of [-1, 1]) parts.push(
    block([0.4, 1.38, 0.1], DARK, [side * 0.21, 1.13, 1.21]),
    block([0.3, 0.5, 0.03], '#5a4033', [side * 0.21, 0.82, 1.27]), block([0.3, 0.5, 0.03], '#5a4033', [side * 0.21, 1.45, 1.27]),
    block([0.04, 0.1, 0.03], '#e8b84a', [side * 0.05, 1.13, 1.28]),
  );
  return parts;
}

// Window grille facing +Z, centred on the origin.
function lattice(w: number, h: number): BufferGeometry {
  const bars = [w / 2 + 0.025, -w / 2 - 0.025].map(x => block([0.05, h + 0.1, 0.05], WOOD, [x, 0, 0]));
  bars.push(...[h / 2 + 0.025, -h / 2 - 0.025].map(y => block([w, 0.05, 0.05], WOOD, [0, y, 0])));
  for (const k of [-1, 1]) bars.push(block([0.025, h, 0.03], WOOD, [k * w / 6, 0, 0]), block([w, 0.025, 0.03], WOOD, [0, k * h / 6, 0]));
  return merge(bars);
}

function trim(): BufferGeometry[] {
  return [
    block([3.9, 0.14, 3.3], STONE, [0, 0.07, 0]), block([1.0, 0.16, 0.45], STONE, [0, 0.08, 1.74]),
    block([2.9, 0.06, 0.28], '#7a5238', [0, 0.52, 1.36]),
    ...[-1.3, -0.45, 0.45, 1.3].map(x => block([0.06, 0.2, 0.06], '#7a5238', [x, 0.4, 1.44])),
    ...[-1, 1].map(side => placed(lattice(0.6, 0.52), [side, 1.7, 1.26])),
    ...[-1, 1].map(side => placed(lattice(0.6, 0.52), [side * 1.56, 1.7, 0], 1, side * Math.PI / 2)),
    block([0.34, 1.6, 0.34], '#9a8f86', [-2.3, 0.8, -0.95]), block([0.46, 0.07, 0.46], '#6f6860', [-2.3, 1.63, -0.95]),
    block([0.22, 0.2, 0.22], DARK, [-2.3, 1.76, -0.95]),
    ...([[2.25, 0.95, 1], [2.5, 0.45, 0.8], [2.2, 0.3, 0.65]] as const).map(([x, z, s]) => placed(part(lathe(JAR, 7), '#4a3328'), [x, 0, z], s)),
    ...rafters(ROOF, 2.2, 1.24),
  ];
}

export function house(detailed: boolean): PropModel {
  const body = [...shell(), ...pillars(detailed), ...door(), ...tiledRoof(ROOF, detailed)];
  if (detailed) body.push(...trim());
  return {
    body: merge(body),
    glow: merge([
      ...[-1, 1].map(side => block([0.6, 0.52, 0.04], GLOW, [side, 1.7, 1.22])),
      ...[-1, 1].map(side => block([0.04, 0.52, 0.6], GLOW, [side * 1.52, 1.7, 0])),
    ]),
  };
}
