import { TorusGeometry, type Group } from 'three';
import { common, mesh, rod, type Paint } from '../rig-parts';
import { arch, ball, box, lathe, panel, slab, tube, type Pt } from '../shapes';
import { wheel } from '../wheels';
import type { Builder } from './builder';

const BASE: Pt[] = [[0.26, 0.26], [0.22, 0.33], [-0.22, 0.33], [-0.26, 0.26], [-0.2, 0.19], [0.2, 0.19]];
const GAITER: Pt[] = [[0.085, 0], [0.07, 0.03], [0.085, 0.06], [0.07, 0.09], [0.085, 0.12], [0.065, 0.15]];

function platform(root: Group, p: Paint) {
  mesh(slab(BASE, 0.68, 0.05, true), p.body, root);
  mesh(box(0.5, 0.02, 0.36), p.neon, root, [0, 0.18, 0]);
  mesh(panel(0.3, 0.04, 0.03, 0.015), common.headlight, root, [0, 0.27, 0.262]);
  for (const side of [-1, 1]) {
    mesh(panel(0.22, 0.035, 0.36), common.dark, root, [side * 0.17, 0.35, 0]);
    for (let i = 0; i < 5; i++) mesh(box(0.2, 0.012, 0.02), common.tire, root, [side * 0.17, 0.372, -0.14 + i * 0.07]);
    mesh(arch(0.275, 0.3, 0.1 * Math.PI, 0.9 * Math.PI, 0.2, 0.01), p.body, root, [side * 0.44, 0.26, 0]);
    mesh(box(0.1, 0.03, 0.02), common.taillight, root, [side * 0.2, 0.27, -0.262]);
  }
}

function column(root: Group, p: Paint) {
  rod([0, 0.29, 0.20], [0, 1.23, 0.27], 0.055, common.metal, root);
  mesh(lathe(GAITER, 16, false), common.dark, root, [0, 0.31, 0.202], [0.07, 0, 0]);
  mesh(new TorusGeometry(0.06, 0.014, 6, 18), p.neon, root, [0, 0.8, 0.238], [Math.PI / 2 + 0.07, 0, 0]);
  rod([0, 1.1, 0.26], [0, 1.14, 0.263], 0.066, common.dark, root);
  tube([[-0.3, 1.22, 0.24], [-0.15, 1.235, 0.27], [0.15, 1.235, 0.27], [0.3, 1.22, 0.24]], 0.032, common.dark, root);
  for (const side of [-1, 1]) {
    rod([side * 0.19, 1.232, 0.264], [side * 0.3, 1.22, 0.24], 0.044, common.tire, root);
    ball(0.046, p.neon, root, [side * 0.31, 1.219, 0.238], [0.4, 1, 1], 10);
  }
  mesh(panel(0.19, 0.12, 0.1, 0.03), p.body, root, [0, 1.2, 0.28]);
  mesh(box(0.13, 0.06, 0.01), p.neon, root, [0, 1.215, 0.226]);
}

export const segway: Builder = (root, p) => {
  platform(root, p);
  column(root, p);
  return { wheels: [-0.44, 0.44].map(x => wheel(root, [x, 0.26, 0], 0.26, 'disc', p.neon)), legs: [] };
};
