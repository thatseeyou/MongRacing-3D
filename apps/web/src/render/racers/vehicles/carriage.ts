import { ConeGeometry, CylinderGeometry, SphereGeometry, type Group } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { common, mesh, rod, type Paint } from '../rig-parts';
import { ball, box, lathe, panel, tube, type Pt } from '../shapes';
import { wheel } from '../wheels';
import type { Builder } from './builder';
import { hipRoof } from './roof';

const ROOF: Pt[] = [[0, 1.58], [1.0, 1.6], [0.96, 1.64], [0.78, 1.66], [0.6, 1.73], [0.44, 1.83], [0.3, 1.95], [0.16, 2.07], [0, 2.14]];
const FINIAL: Pt[] = [[0, 2.1], [0.09, 2.13], [0.05, 2.2], [0.1, 2.27], [0.04, 2.36], [0, 2.4]];

function cabin(root: Group, p: Paint) {
  mesh(new RoundedBoxGeometry(1.05, 0.95, 1.2, 3, 0.08), p.body, root, [0, 1.12, -0.25]);
  mesh(box(1.1, 0.05, 1.25), p.neon, root, [0, 0.66, -0.25]);
  for (const x of [0.53, -0.53]) {
    mesh(box(0.04, 0.4, 0.55), common.headlight, root, [x, 1.2, -0.25]);
    for (const y of [1.0, 1.4]) mesh(box(0.06, 0.035, 0.63), common.gold, root, [x, y, -0.25]);
    for (const z of [-0.54, -0.25, 0.04]) mesh(box(0.06, 0.4, z === -0.25 ? 0.02 : 0.035), common.gold, root, [x, 1.2, z]);
    mesh(box(0.06, 0.02, 0.55), common.gold, root, [x, 1.2, -0.25]);
    ball(0.028, common.gold, root, [x * 1.02, 0.9, 0.05]);
    for (const z of [-0.8, 0.3]) rod([x * 0.94, 0.66, z], [x * 0.94, 1.58, z], 0.028, common.gold, root);
  }
  hipRoof(root, common.dark, ROOF, -0.25, 0.95, 1.24);
  mesh(lathe(FINIAL, 12), common.gold, root, [0, 0, -0.25]);
}

function rear(root: Group) {
  mesh(box(0.76, 0.52, 0.04), common.wood, root, [0, 1.24, -0.87]);
  for (const x of [-0.22, 0, 0.22]) mesh(box(0.16, 0.36, 0.035), common.ivory, root, [x, 1.24, -0.9]);
  mesh(box(0.76, 0.035, 0.035), common.gold, root, [0, 1.25, -0.93]);
  mesh(panel(0.62, 0.26, 0.24, 0.04), common.wood, root, [0, 0.8, -0.97]);
  for (const x of [-0.18, 0.18]) {
    mesh(box(0.04, 0.275, 0.255), common.gold, root, [x, 0.8, -0.97]);
    ball(0.045, common.taillight, root, [x * 2.3, 0.78, -0.86]);
  }
}

function bench(root: Group) {
  mesh(panel(0.9, 0.1, 0.36, 0.04), common.dark, root, [0, 0.66, 0.52]);
  mesh(box(1.0, 0.3, 0.04), common.wood, root, [0, 0.78, 0.9], [0.35, 0, 0]);
  rod([-0.34, 1.02, 0.84], [0.34, 1.02, 0.84], 0.022, common.gold, root);
  for (const x of [0.53, -0.53]) {
    rod([x * 0.64, 0.64, 0.86], [x * 0.64, 1.02, 0.84], 0.018, common.gold, root);
    rod([x * 0.94, 1.3, 0.35], [x, 1.26, 0.6], 0.016, common.gold, root);
    mesh(new SphereGeometry(0.1, 14, 10), common.headlight, root, [x, 1.35, 0.6], [0, 0, 0], [1, 1.3, 1]);
    mesh(new ConeGeometry(0.115, 0.1, 10), common.gold, root, [x, 1.52, 0.6]);
    mesh(new CylinderGeometry(0.06, 0.04, 0.05, 10), common.gold, root, [x, 1.21, 0.6]);
  }
}

function chassis(root: Group) {
  mesh(panel(1.15, 0.12, 1.7, 0.04), common.wood, root, [0, 0.58, 0]);
  rod([-0.64, 0.46, -0.5], [0.64, 0.46, -0.5], 0.03, common.metal, root);
  rod([-0.6, 0.32, 0.6], [0.6, 0.32, 0.6], 0.03, common.metal, root);
  for (const x of [0.5, -0.5]) {
    tube([[x, 0.54, -0.8], [x, 0.44, -0.5], [x, 0.54, -0.2]], 0.02, common.metal, root);
    tube([[x, 0.52, 0.36], [x, 0.34, 0.6], [x, 0.52, 0.82]], 0.02, common.metal, root);
    mesh(box(0.2, 0.025, 0.18), common.metal, root, [x * 1.3, 0.44, 0.12]);
    rod([x * 1.14, 0.56, 0.12], [x * 1.3, 0.44, 0.12], 0.012, common.metal, root);
  }
}

export const carriage: Builder = (root, p) => {
  chassis(root);
  cabin(root, p);
  rear(root);
  bench(root);
  const wheels = [0.64, -0.64].map(x => wheel(root, [x, 0.46, -0.5], 0.46, 'ring', common.gold));
  wheels.push(...[0.6, -0.6].map(x => wheel(root, [x, 0.32, 0.6], 0.32, 'ring', common.gold)));
  return { wheels, legs: [] };
};
