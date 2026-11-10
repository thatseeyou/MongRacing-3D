import { ConeGeometry, type BufferGeometry } from 'three';
import { merge, part } from '../../geometry';
import { seeded } from '../../math';
import { block, drum, lathe, placed, rock, tube, type Pt, type Vec } from '../solids';
import { paperLantern } from './lantern';
import type { PropModel } from './model';

const R = 1.9, RED = '#b8342c', STONE = '#cfc4b4', GOLD = '#e8b84a';
// Lathe corners sit at k·60° measured from +Z, so every hex part uses the same convention.
const polar = (angle: number, r: number, y: number): Vec => [Math.sin(angle) * r, y, Math.cos(angle) * r];
const corner = (k: number, r = R, y = 0) => polar(k * Math.PI / 3, r, y);

const PLATFORM: Pt[] = [[2.85, 0], [2.85, 0.2], [2.55, 0.24], [2.55, 0.5], [0, 0.5]];
const ROOF: Pt[] = [[0.1, 3.12], [3.0, 3.14], [3.35, 3.34], [3.05, 3.24], [2.2, 3.52], [1.3, 4.0], [0.55, 4.6], [0.14, 5.0]];
const HIP: Pt[] = [[3.4, 3.42], [3.05, 3.31], [2.2, 3.59], [1.3, 4.07], [0.55, 4.67], [0.16, 5.03]];
const FINIAL: Pt[] = [[0.2, 4.95], [0.3, 5.02], [0.24, 5.14], [0.1, 5.2], [0.17, 5.32], [0.1, 5.44], [0.03, 5.5], [0.05, 5.62], [0, 5.7]];
const SEAT: Pt[] = [[0.2, 0], [0.26, 0.12], [0.26, 0.28], [0.2, 0.4], [0, 0.4]];
const TABLE: Pt[] = [[0.12, 0], [0.12, 0.28], [0.5, 0.3], [0.5, 0.36], [0, 0.36]];

function frame(detailed: boolean): BufferGeometry[] {
  const parts = [part(lathe(PLATFORM, 6), '#e8dccb'), part(lathe(ROOF, 6), '#2a5a5a'), part(lathe(FINIAL, 8), GOLD)];
  for (let k = 0; k < 6; k++) {
    parts.push(drum(0.12, 0.13, 2.64, RED, corner(k, R, 1.82)));
    if (detailed) parts.push(drum(0.2, 0.23, 0.12, STONE, corner(k, R, 0.56)), block([0.34, 0.14, 0.34], '#356259', corner(k, R, 3.05), [0, k * Math.PI / 3, 0]));
  }
  return parts;
}

// Parts spanning one side of the hexagon, between pillar k and k+1.
function side(k: number, railed: boolean): BufferGeometry[] {
  const a = (k + 0.5) * Math.PI / 3, apothem = R * Math.cos(Math.PI / 6), turn: Vec = [0, a, 0];
  const along = (t: number, y: number): Vec => [Math.sin(a) * apothem + Math.cos(a) * t, y, Math.cos(a) * apothem - Math.sin(a) * t];
  const parts = [block([R, 0.16, 0.14], RED, along(0, 2.9), turn)];
  for (const t of [-0.62, 0.62]) parts.push(block([0.34, 0.2, 0.06], '#356259', along(t, 2.72), turn));
  if (!railed) return parts;
  parts.push(block([R - 0.2, 0.07, 0.08], RED, along(0, 1.24), turn), block([R - 0.2, 0.06, 0.06], RED, along(0, 0.74), turn));
  for (const t of [-0.5, 0, 0.5]) parts.push(block([0.05, 0.46, 0.05], '#d8cdb8', along(t, 0.99), turn));
  return parts;
}

function roofTrim(): BufferGeometry[] {
  const random = seeded(17), parts: BufferGeometry[] = [];
  for (let k = 0; k < 6; k++) {
    parts.push(
      part(tube(HIP.map(([r, y]) => corner(k, r, y)), 0.07, 4, 8), '#1f4747'),
      part(rock(0.1, random), GOLD, { at: corner(k, 3.42, 3.42) }),
      drum(0.008, 0.008, 0.16, '#2b2622', corner(k, 3.36, 3.26), 3),
      part(new ConeGeometry(0.06, 0.13, 5), GOLD, { at: corner(k, 3.36, 3.13) }),
    );
  }
  return parts;
}

function furniture(): BufferGeometry[] {
  const steps = [block([1.3, 0.18, 0.5], STONE, polar(Math.PI / 6, 2.72, 0.09), [0, Math.PI / 6, 0]), block([1.3, 0.34, 0.4], STONE, polar(Math.PI / 6, 2.4, 0.17), [0, Math.PI / 6, 0])];
  const seats = [1, 3, 5].map(k => placed(part(lathe(SEAT, 6), '#b9b0c2'), corner(k, 0.95, 0.5)));
  return [...steps, ...seats, placed(part(lathe(TABLE, 8), '#7a5238'), [0, 0.5, 0])];
}

export function pavilion(detailed: boolean): PropModel {
  const lamp = paperLantern([0, 2.52, 0], 1.3, detailed);
  const body = [...frame(detailed), ...lamp.body];
  if (detailed) {
    for (let k = 0; k < 6; k++) body.push(...side(k, k !== 0));
    body.push(...roofTrim(), ...furniture());
  }
  return { body: merge(body), glow: merge([lamp.glow]) };
}
