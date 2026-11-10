import { CylinderGeometry, TorusGeometry, type Group } from 'three';
import { common, mesh, rod, type Paint } from '../rig-parts';
import { ball, box, lathe, panel, type Pt } from '../shapes';
import type { Builder } from './builder';
import { porter } from './porter';
import { hipRoof } from './roof';

const ROOF: Pt[] = [[0, 2.19], [0.8, 2.2], [0.77, 2.225], [0.6, 2.25], [0.42, 2.31], [0.26, 2.39], [0.12, 2.47], [0, 2.5]];
const FINIAL: Pt[] = [[0, 2.47], [0.07, 2.5], [0.04, 2.55], [0.065, 2.585], [0.02, 2.63], [0, 2.64]];
const X = 0.38, Z = 0.43;

function base(root: Group, p: Paint) {
  for (const x of [-0.19, 0.19]) {
    rod([x, 0.96, -1.55], [x, 0.96, 1.55], 0.048, common.wood, root);
    for (const z of [-1.55, 1.55]) ball(0.06, common.gold, root, [x, 0.96, z], [1, 1, 1.3], 10);
    for (const z of [-0.56, 0.56]) mesh(new TorusGeometry(0.055, 0.014, 6, 14), common.gold, root, [x, 0.96, z]);
  }
  mesh(panel(0.85, 0.15, 1.02), p.body, root, [0, 1.01, 0]);
  mesh(box(0.8, 0.03, 0.96), p.neon, root, [0, 0.925, 0]);
  mesh(panel(0.67, 0.12, 0.41), common.ivory, root, [0, 1.16, -0.1]);
  mesh(panel(0.6, 0.3, 0.08, 0.04), common.ivory, root, [0, 1.36, -0.37], [-0.1, 0, 0]);
  for (const s of [-1, 1]) {
    rod([-0.41, 1.085, s * 0.495], [0.41, 1.085, s * 0.495], 0.016, common.gold, root);
    rod([s * 0.41, 1.085, -0.495], [s * 0.41, 1.085, 0.495], 0.016, common.gold, root);
  }
}

function cage(root: Group) {
  for (const x of [-X, X]) {
    for (const z of [-Z, Z]) rod([x, 1.06, z], [x, 2.16, z], 0.035, common.wood, root);
    rod([x, 1.40, -Z], [x, 1.40, Z], 0.04, common.gold, root);
    rod([x, 2.08, -Z], [x, 2.08, Z], 0.025, common.wood, root);
    for (const z of [-0.29, -0.145, 0, 0.145, 0.29]) rod([x, 1.085, z], [x, 1.4, z], 0.012, common.wood, root);
    mesh(new CylinderGeometry(0.045, 0.045, 0.78, 12), common.ivory, root, [x, 2.02, 0], [Math.PI / 2, 0, 0]);
  }
  rod([-X, 1.40, -Z], [X, 1.40, -Z], 0.04, common.gold, root);
  for (const x of [-0.25, -0.125, 0, 0.125, 0.25]) rod([x, 1.085, -Z], [x, 1.4, -Z], 0.012, common.wood, root);
  for (const z of [-Z, Z]) rod([-X, 2.08, z], [X, 2.08, z], 0.025, common.wood, root);
  mesh(new CylinderGeometry(0.045, 0.045, 0.68, 12), common.ivory, root, [0, 2.02, -Z], [0, 0, Math.PI / 2]);
}

function roof(root: Group, p: Paint) {
  mesh(panel(0.98, 0.075, 1.14), common.gold, root, [0, 2.16, 0]);
  hipRoof(root, p.body, ROOF, 0, 0.95, 1.1);
  mesh(lathe(FINIAL, 12), common.gold, root);
  for (const x of [-0.5, 0.5]) for (const z of [-0.58, 0.58]) {
    rod([x, 2.2, z], [x, 1.98, z], 0.006, common.gold, root);
    ball(0.035, p.neon, root, [x, 1.95, z], [1, 1.5, 1], 10);
  }
}

export const palanquin: Builder = (root, p) => {
  base(root, p);
  cage(root);
  roof(root, p);
  return { wheels: [], legs: [...porter(root, 1.11), ...porter(root, -1.11)] };
};
