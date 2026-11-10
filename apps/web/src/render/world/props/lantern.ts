import { ConeGeometry, Vector3, type BufferGeometry } from 'three';
import { merge, part } from '../../geometry';
import { block, drum, lathe, limb, placed, rock, tube, type Pt, type Vec } from '../solids';
import { seeded } from '../../math';
import type { PropModel } from './model';

const SHADE: Pt[] = [[0.1, -0.3], [0.2, -0.17], [0.235, 0], [0.2, 0.17], [0.1, 0.3]];
const CAP: Pt[] = [[0.09, 0.29], [0.3, 0.3], [0.33, 0.34], [0.12, 0.43], [0, 0.46]];
const FOOT: Pt[] = [[0, -0.37], [0.14, -0.37], [0.15, -0.3], [0.09, -0.29]];

function ribs(): BufferGeometry[] {
  const parts: BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3, at = (r: number, y: number) => new Vector3(Math.sin(a) * r, y, Math.cos(a) * r);
    parts.push(limb(at(0.11, -0.3), at(0.25, 0), 0.013, 0.013, '#4d3840', 3), limb(at(0.25, 0), at(0.11, 0.3), 0.013, 0.013, '#4d3840', 3));
  }
  return parts;
}

// Paper lantern centred on its shade; it spans y -0.6..0.46 before scaling.
export function paperLantern(at: Vec, scale: number, detailed: boolean): { body: BufferGeometry[]; glow: BufferGeometry } {
  const body = [
    part(lathe(CAP, 6), '#34465e'), part(lathe(FOOT, 8), '#4d3840'),
    part(new ConeGeometry(0.05, 0.2, 5), '#bd543d', { at: [0, -0.5, 0] }),
  ];
  if (detailed) body.push(...ribs(), part(rock(0.045, seeded(7)), '#e8b84a', { at: [0, -0.4, 0] }));
  return { body: body.map(g => placed(g, at, scale)), glow: placed(part(lathe(SHADE, 8), '#ffad67'), at, scale) };
}

const BASE: Pt[] = [[0.27, 0], [0.27, 0.09], [0.2, 0.13], [0.2, 0.3], [0.13, 0.36], [0, 0.36]];
const POST: Pt[] = [[0.11, 0.3], [0.095, 1.2], [0.085, 2.2], [0.08, 2.68], [0.1, 2.72], [0.06, 2.8], [0, 2.84]];

export function lanternPost(detailed: boolean): PropModel {
  const lamp = paperLantern([0.62, 2.0, 0], 1, detailed);
  const body = [
    part(lathe(BASE, 8), '#87858d'), part(lathe(POST, 6), '#48382f'),
    block([0.98, 0.08, 0.1], '#36534e', [0.36, 2.61, 0]), block([0.18, 0.07, 0.1], '#36534e', [0.9, 2.66, 0], [0, 0, 0.5]),
    drum(0.012, 0.012, 0.13, '#2b2622', [0.62, 2.52, 0], 4),
    ...lamp.body,
  ];
  if (detailed) body.push(
    drum(0.115, 0.115, 0.07, '#b08d57', [0, 0.95, 0]), drum(0.105, 0.105, 0.07, '#b08d57', [0, 2.32, 0]),
    part(tube([[0.02, 2.18, 0], [0.16, 2.36, 0], [0.44, 2.58, 0]], 0.03), '#36534e'),
  );
  return { body: merge(body), glow: merge([lamp.glow]) };
}
