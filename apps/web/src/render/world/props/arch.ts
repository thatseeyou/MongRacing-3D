import { ConeGeometry, type BufferGeometry } from 'three';
import { merge, part } from '../../geometry';
import { block, drum, lathe, type Pt } from '../solids';
import { paperLantern } from './lantern';
import type { PropModel } from './model';
import { gables, rafters, roofLift, tiledRoof, type Roof } from './roof';

const RED = '#b8342c', TEAL = '#356259', GOLD = '#e8b84a', STONE = '#a7a2ad';
const SHAFT: Pt[] = [[0.33, 0.5], [0.325, 2], [0.3, 4.5], [0.28, 6.2]];
const FOOTING: Pt[] = [[0.55, 0], [0.55, 0.18], [0.45, 0.26], [0.45, 0.5], [0.34, 0.62], [0, 0.62]];

function pillar(x: number, detailed: boolean): BufferGeometry[] {
  if (!detailed) return [drum(0.28, 0.32, 6.2, RED, [x, 3.1, 0], 10)];
  const parts = [part(lathe(SHAFT, 10), RED), part(lathe(FOOTING, 8), STONE), drum(0.345, 0.345, 0.1, GOLD, [0, 0.9, 0], 10), drum(0.315, 0.315, 0.1, GOLD, [0, 5.2, 0], 10)];
  // Stacked bracket blocks widen toward the beam they carry.
  [0.5, 0.9, 1.3].forEach((w, i) => parts.push(block([w, 0.14, 0.5 + i * 0.05], i % 2 ? RED : TEAL, [0, 5.75 + i * 0.165, 0])));
  return parts.map(g => g.translate(x, 0, 0));
}

function beams(width: number, detailed: boolean): BufferGeometry[] {
  const parts = [block([width + 1.8, 0.3, 0.65], TEAL, [0, 6.32, 0]), block([width + (detailed ? 2.3 : 1.6), 0.26, 0.4], RED, [0, 5.5, 0])];
  if (!detailed) return parts;
  const n = Math.floor(width / 1.5);
  for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) / n - 0.5) * width;
    if (Math.abs(x) > 1.4) parts.push(block([0.16, 0.56, 0.3], TEAL, [x, 5.9, 0]), block([0.3, 0.08, 0.36], GOLD, [x, 5.9, 0]));
  }
  return parts;
}

function plaque(detailed: boolean): BufferGeometry[] {
  const parts = [block([2.2, 0.75, 0.3], '#f2e4c4', [0, 5.95, 0.1])];
  if (!detailed) return parts;
  for (const side of [-1, 1]) parts.push(block([2.38, 0.09, 0.1], '#3b2a22', [0, 5.95 + side * 0.4, 0.24]), block([0.09, 0.89, 0.1], '#3b2a22', [side * 1.145, 5.95, 0.24]));
  return parts;
}

function windBells(roof: Roof): BufferGeometry[] {
  const parts: BufferGeometry[] = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * (roof.width / 2 - 0.12), z = sz * (roof.depth / 2 - 0.12), y = roof.eave + roofLift(roof, x, z) - 0.07;
    parts.push(drum(0.012, 0.012, 0.3, '#2b2622', [x, y - 0.15, z], 3), part(new ConeGeometry(0.09, 0.2, 6), GOLD, { at: [x, y - 0.38, z] }));
  }
  return parts;
}

export function arch(width: number, detailed: boolean): PropModel {
  const x = width / 2 + 0.5, roof: Roof = { width: width + 3.2, depth: 2.45, rise: 1.05, eave: 6.42 };
  const lamps = [-1, 1].map(side => paperLantern([side * (x - 0.9), 4.62, 0], 1.35, detailed));
  const body = [
    ...pillar(-x, detailed), ...pillar(x, detailed), ...beams(width, detailed), ...plaque(detailed), ...tiledRoof(roof, detailed),
    ...lamps.flatMap(lamp => lamp.body), ...[-1, 1].map(side => drum(0.02, 0.02, 0.16, '#2b2622', [side * (x - 0.9), 5.3, 0], 4)),
  ];
  if (detailed) body.push(...rafters(roof, 6.31, 0.33), ...gables(roof, width / 2 + 0.9, 6.42, '#8a4a3a'), ...windBells(roof));
  return { body: merge(body), glow: merge(lamps.map(lamp => lamp.glow)) };
}
