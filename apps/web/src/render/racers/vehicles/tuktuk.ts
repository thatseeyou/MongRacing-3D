import { ConeGeometry, SphereGeometry, TorusGeometry, type Group } from 'three';
import { common, mesh, rod, type Paint, type Vec } from '../rig-parts';
import { arch, ball, box, panel, slab, tube, type Pt } from '../shapes';
import { wheel } from '../wheels';
import type { Builder } from './builder';

const NOSE: Pt[] = [[0.56, 0.46], [0.74, 0.5], [0.82, 0.7], [0.76, 0.92], [0.64, 0.98], [0.6, 0.9], [0.64, 0.7], [0.58, 0.54]];
const CANOPY: Pt[] = [[0.72, 1.56], [0.6, 1.66], [0.2, 1.71], [-0.3, 1.71], [-0.82, 1.66], [-0.98, 1.56], [-0.9, 1.57], [-0.3, 1.635], [0.2, 1.635],
  [0.62, 1.575]];
const FRONT: Vec = [0, 0.25, 0.91];
const FENDER = () => arch(0.265, 0.295, 0.1 * Math.PI, 0.9 * Math.PI, 0.2, 0.01);

function body(root: Group, p: Paint) {
  mesh(panel(1.12, 0.14, 1.65), p.body, root, [0, 0.39, -0.06]);
  mesh(panel(1.08, 0.31, 0.42), p.body, root, [0, 0.58, -0.63]);
  mesh(panel(0.98, 0.11, 0.42), common.dark, root, [0, 0.78, -0.56]);
  mesh(panel(1, 0.31, 0.1), common.ivory, root, [0, 0.94, -0.77]);
  rod([-0.48, 1.1, -0.77], [0.48, 1.1, -0.77], 0.045, common.ivory, root);
  for (const x of [-0.3, 0, 0.3]) ball(0.022, common.dark, root, [x, 0.95, -0.715], undefined, 8);
  mesh(panel(0.4, 0.12, 0.32), common.dark, root, [0, 0.64, 0.19]);
  rod([0, 0.42, 0.19], [0, 0.6, 0.19], 0.04, common.metal, root);
  tube([[-0.52, 0.42, -0.82], [-0.3, 0.4, -0.93], [0.3, 0.4, -0.93], [0.52, 0.42, -0.82]], 0.028, common.metal, root);
  mesh(box(0.2, 0.09, 0.02), common.gold, root, [0, 0.56, -0.85]);
  for (const x of [-1, 1]) {
    mesh(panel(0.16, 0.07, 0.04, 0.02), common.taillight, root, [x * 0.4, 0.64, -0.845]);
    mesh(FENDER(), p.body, root, [x * 0.56, 0.25, -0.53]);
  }
}

function canopy(root: Group, p: Paint) {
  mesh(slab(CANOPY, 1.25, 0.015, true), p.body, root);
  for (const x of [-0.51, 0.51]) {
    rod([x, 0.51, -0.75], [x, 1.58, -0.75], 0.032, common.metal, root);
    rod([x, 0.48, 0.60], [x, 1.58, 0.45], 0.03, common.metal, root);
    rod([x, 0.77, -0.78], [x, 0.77, -0.3], 0.035, common.gold, root);
    rod([x, 1.2, 0.5], [x * 1.3, 1.25, 0.5], 0.01, common.metal, root);
    ball(0.055, common.dark, root, [x * 1.32, 1.26, 0.5], [0.5, 1, 0.7], 10);
    for (let i = 0; i < 9; i++) ball(0.032, common.ivory, root, [x * 1.2, 1.555 + Math.sin(i / 8 * Math.PI) * 0.09, 0.62 - i * 0.185], [1, 1.3, 1], 6);
    rod([x * 0.75, 1.6, 0.42], [x * 0.75, 1.5, 0.42], 0.006, common.metal, root);
    mesh(new SphereGeometry(0.06, 12, 9), p.neon, root, [x * 0.75, 1.44, 0.42], [0, 0, 0], [1, 1.2, 1]);
    mesh(new ConeGeometry(0.065, 0.05, 10), common.gold, root, [x * 0.75, 1.525, 0.42]);
  }
  mesh(box(0.98, 0.44, 0.02), common.glass, root, [0, 1.31, 0.485], [-0.139, 0, 0]);
}

function nose(root: Group, p: Paint) {
  mesh(slab(NOSE, 0.72, 0.06, true), p.body, root);
  mesh(FENDER(), p.body, root, FRONT);
  rod([0, 0.56, 0.755], [0, 0.99, 0.54], 0.045, common.metal, root);
  tube([[-0.27, 0.99, 0.5], [-0.14, 1.005, 0.54], [0.14, 1.005, 0.54], [0.27, 0.99, 0.5]], 0.022, common.dark, root);
  mesh(new SphereGeometry(0.11, 14, 10), common.headlight, root, [0, 0.76, 0.795]);
  mesh(new TorusGeometry(0.115, 0.018, 6, 20), common.metal, root, [0, 0.76, 0.815]);
  for (const side of [-1, 1]) {
    rod([side * 0.11, 0.25, 0.91], [side * 0.03, 0.58, 0.745], 0.022, common.metal, root);
    rod([side * 0.2, 0.995, 0.52], [side * 0.28, 0.988, 0.497], 0.03, common.tire, root);
    ball(0.035, p.neon, root, [side * 0.27, 0.82, 0.775], undefined, 8);
  }
}

export const tuktuk: Builder = (root, p) => {
  body(root, p);
  canopy(root, p);
  nose(root, p);
  const wheels = [-0.55, 0.55].map(x => wheel(root, [x, 0.25, -0.53], 0.25, 'disc'));
  wheels.push(wheel(root, FRONT, 0.25, 'disc'));
  return { wheels, legs: [] };
};
