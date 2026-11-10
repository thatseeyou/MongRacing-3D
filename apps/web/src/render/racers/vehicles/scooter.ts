import { CylinderGeometry, type Group } from 'three';
import { common, mesh, rod, type Paint, type Vec } from '../rig-parts';
import { arch, ball, box, panel, slab, tube, type Pt } from '../shapes';
import { wheel } from '../wheels';
import type { Builder } from './builder';

const DECK: Pt[] = [[0.33, 0.2], [0.3, 0.12], [-0.3, 0.12], [-0.36, 0.15], [-0.3, 0.185], [0.24, 0.185]];
const NECK: Pt[] = [[0.26, 0.185], [0.4, 0.3], [0.46, 0.3], [0.46, 0.24], [0.34, 0.13], [0.3, 0.12]];
const FRONT: Vec = [0, 0.11, 0.44], REAR: Vec = [0, 0.11, -0.44];

function deck(root: Group, p: Paint) {
  mesh(slab(DECK, 0.27, 0.03), p.body, root);
  mesh(slab(NECK, 0.09, 0.02), p.body, root);
  mesh(box(0.2, 0.03, 0.56), p.neon, root, [0, 0.11, 0]);
  mesh(box(0.2, 0.01, 0.5), common.dark, root, [0, 0.19, -0.03]);
  for (let i = 0; i < 6; i++) mesh(box(0.2, 0.012, 0.02), common.tire, root, [0, 0.196, -0.24 + i * 0.085]);
  rod([-0.1, 0.13, -0.1], [-0.2, 0.02, -0.16], 0.01, common.metal, root);
  mesh(arch(0.125, 0.137, 0.2 * Math.PI, 0.9 * Math.PI, 0.085, 0.004), p.body, root, FRONT);
  mesh(arch(0.125, 0.14, 0.25 * Math.PI, 0.95 * Math.PI, 0.085, 0.004), common.dark, root, REAR);
  mesh(box(0.07, 0.03, 0.02), common.taillight, root, [0, 0.16, -0.58]);
  rod([-0.06, 0.27, 0.43], [0.06, 0.27, 0.43], 0.018, common.metal, root);
  for (const side of [-1, 1]) {
    rod([side * 0.06, 0.11, 0.44], [side * 0.06, 0.27, 0.43], 0.016, common.metal, root);
    rod([side * 0.06, 0.15, -0.3], [side * 0.06, 0.11, -0.44], 0.016, common.metal, root);
  }
}

function stem(root: Group, p: Paint) {
  rod([0, 0.24, 0.432], [0, 1.08, 0.36], 0.03, common.metal, root);
  rod([0, 0.26, 0.43], [0, 0.52, 0.408], 0.042, p.body, root);
  rod([0, 0.52, 0.408], [0, 0.55, 0.405], 0.05, common.metal, root);
  mesh(new CylinderGeometry(0.045, 0.045, 0.11, 12), common.dark, root, [0, 0.25, 0.431], [0, 0, Math.PI / 2]);
  mesh(new CylinderGeometry(0.05, 0.04, 0.06, 12), common.dark, root, [0, 0.8, 0.41], [Math.PI / 2, 0, 0]);
  ball(0.04, common.headlight, root, [0, 0.8, 0.44]);
  tube([[-0.25, 1.07, 0.33], [-0.12, 1.085, 0.36], [0.12, 1.085, 0.36], [0.25, 1.07, 0.33]], 0.02, common.metal, root);
  for (const side of [-1, 1]) {
    rod([side * 0.16, 1.082, 0.352], [side * 0.25, 1.07, 0.33], 0.032, p.neon, root);
    ball(0.034, common.dark, root, [side * 0.26, 1.069, 0.327], [0.5, 1, 1], 10);
    rod([side * 0.14, 1.07, 0.39], [side * 0.23, 1.055, 0.37], 0.006, common.metal, root);
  }
  mesh(panel(0.115, 0.14, 0.09, 0.03), p.body, root, [0, 1.04, 0.38]);
  mesh(box(0.08, 0.06, 0.01), p.neon, root, [0, 1.06, 0.332]);
}

export const scooter: Builder = (root, p) => {
  deck(root, p);
  stem(root, p);
  return { wheels: [wheel(root, FRONT, 0.11, 'disc', p.neon), wheel(root, REAR, 0.11, 'disc', p.neon)], legs: [] };
};
