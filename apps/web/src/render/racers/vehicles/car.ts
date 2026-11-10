import { CylinderGeometry, SphereGeometry, TorusGeometry, type Group } from 'three';
import { common, mesh, rod, type Paint, type Vec } from '../rig-parts';
import { arch, ball, box, panel, slab, tube, type Pt } from '../shapes';
import { wheel } from '../wheels';
import type { Builder } from './builder';

const HULL: Pt[] = [[1.0, 0.26], [1.03, 0.4], [0.98, 0.56], [0.6, 0.71], [0.15, 0.74], [0.04, 0.64], [-0.3, 0.62], [-0.4, 0.78], [-0.62, 0.8],
  [-0.95, 0.62], [-1.03, 0.45], [-1.0, 0.26]];
const AXLES: [number, number][] = [[0.6, 0.65], [-0.6, 0.65], [0.6, -0.65], [-0.6, -0.65]];
const TILT = -0.28;

function body(root: Group, p: Paint) {
  mesh(slab(HULL, 1.15, 0.1, true), p.body, root);
  mesh(slab(HULL.map(([z, y]) => [z * 1.008, 0.44 + (y - 0.44) * 1.03] as Pt), 0.14, 0.01, true), common.ivory, root);
  for (const [x, z] of AXLES) mesh(arch(0.27, 0.31, 0.12 * Math.PI, 0.9 * Math.PI, 0.21), p.body, root, [x * 1.02, 0.24, z]);
  mesh(panel(0.5, 0.15, 0.05, 0.02), common.dark, root, [0, 0.45, 1.015]);
  for (let i = 0; i < 5; i++) mesh(box(0.46, 0.012, 0.02), common.metal, root, [0, 0.395 + i * 0.027, 1.04]);
  for (const end of [1, -1])
    tube([[-0.52, 0.31, end * 0.95], [-0.32, 0.3, end * 1.08], [0.32, 0.3, end * 1.08], [0.52, 0.31, end * 0.95]], 0.028, common.metal, root);
  mesh(box(0.18, 0.09, 0.02), common.gold, root, [0, 0.47, -1.035]);
  ball(0.03, common.gold, root, [0, 0.6, 0.985]);
}

function lamps(root: Group, p: Paint) {
  for (const x of [0.38, -0.38]) {
    mesh(new SphereGeometry(0.09, 14, 10), common.headlight, root, [x, 0.5, 0.99]);
    mesh(new TorusGeometry(0.095, 0.016, 6, 20), common.metal, root, [x, 0.5, 1.0]);
    mesh(panel(0.22, 0.08, 0.05, 0.02), common.taillight, root, [x, 0.52, -1.0]);
    mesh(new CylinderGeometry(0.035, 0.035, 0.16, 10), common.metal, root, [x * 0.66, 0.29, -1.03], [Math.PI / 2, 0, 0]);
    rod([x * 1.32, 0.71, 0.3], [x * 1.62, 0.8, 0.27], 0.012, common.metal, root);
    ball(0.05, p.body, root, [x * 1.66, 0.81, 0.27], [0.5, 0.75, 1]);
  }
}

function cockpit(root: Group) {
  const pane = (sx: number, sy: number): Vec => [sx * 0.44, 0.84 + sy * 0.155 * Math.cos(TILT), 0.33 + sy * 0.155 * Math.sin(TILT)];
  mesh(box(0.88, 0.31, 0.03), common.glass, root, [0, 0.84, 0.33], [TILT, 0, 0]);
  rod(pane(-1, 1), pane(1, 1), 0.014, common.metal, root);
  for (const sx of [-1, 1]) rod(pane(sx, -1), pane(sx, 1), 0.014, common.metal, root);
  mesh(new TorusGeometry(0.19, 0.023, 8, 24), common.dark, root, [0, 0.84, 0.11], [0.36, 0, 0]);
  rod([0, 0.84, 0.11], [0, 0.72, 0.3], 0.018, common.metal, root);
  for (const a of [-Math.PI / 2, Math.PI / 6, Math.PI * 5 / 6]) {
    const r = 0.19 * Math.sin(a);
    rod([0, 0.84, 0.11], [0.19 * Math.cos(a), 0.84 + r * Math.cos(0.36), 0.11 + r * Math.sin(0.36)], 0.012, common.dark, root);
  }
  mesh(panel(0.62, 0.3, 0.12, 0.05), common.dark, root, [0, 0.9, -0.4], [-0.12, 0, 0]);
  tube([[-0.34, 0.76, -0.5], [-0.31, 1.0, -0.5], [0, 1.08, -0.5], [0.31, 1.0, -0.5], [0.34, 0.76, -0.5]], 0.025, common.metal, root);
}

export const car: Builder = (root, p) => {
  body(root, p);
  lamps(root, p);
  cockpit(root);
  return { wheels: AXLES.map(([x, z]) => wheel(root, [x, 0.24, z], 0.24, 'disc')), legs: [] };
};
