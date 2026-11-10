import { CapsuleGeometry, CylinderGeometry, SphereGeometry, TorusGeometry, type Group } from 'three';
import { common, mesh, rod, type Paint, type Vec } from '../rig-parts';
import { arch, ball, box, panel, slab, taper, tube, type Pt } from '../shapes';
import { wheel } from '../wheels';
import type { Builder } from './builder';

const SEAT: Pt[] = [[0.02, 0.9], [-0.2, 0.86], [-0.42, 0.87], [-0.55, 0.93], [-0.6, 0.88], [-0.5, 0.8], [-0.05, 0.79]];
const TAIL: Pt[] = [[-0.42, 0.84], [-0.62, 0.9], [-0.84, 0.86], [-0.8, 0.78], [-0.5, 0.74]];
const FRONT: Vec = [0, 0.32, 0.64], REAR: Vec = [0, 0.32, -0.62], AXIS: Vec = [0, 0, Math.PI / 2];

function body(root: Group, p: Paint) {
  mesh(new CapsuleGeometry(0.2, 0.85, 6, 16), p.body, root, [0, 0.6, 0], [Math.PI / 2, 0, 0]);
  mesh(new SphereGeometry(0.24, 20, 14), p.body, root, [0, 0.8, 0.25], [0, 0, 0], [1, 0.8, 1.4]);
  mesh(new CylinderGeometry(0.035, 0.035, 0.02, 12), common.metal, root, [0, 0.995, 0.3]);
  mesh(slab(SEAT, 0.3, 0.05, true), common.dark, root);
  mesh(slab(TAIL, 0.3, 0.06, true), p.body, root);
  mesh(panel(0.2, 0.05, 0.04, 0.02), common.taillight, root, [0, 0.82, -0.845]);
  mesh(box(0.16, 0.1, 0.01), common.ivory, root, [0, 0.69, -0.85], [0.3, 0, 0]);
  for (const side of [-1, 1]) {
    mesh(box(0.05, 0.05, 1.1), p.neon, root, [side * 0.21, 0.6, 0]);
    ball(0.1, common.dark, root, [side * 0.215, 0.8, 0.12], [0.3, 0.5, 0.8]);
    rod([side * 0.12, 0.8, -0.7], [side * 0.2, 0.78, -0.72], 0.008, common.metal, root);
    ball(0.025, p.neon, root, [side * 0.2, 0.78, -0.72], undefined, 8);
  }
}

function engine(root: Group) {
  mesh(new CylinderGeometry(0.13, 0.13, 0.46, 16), common.dark, root, [0, 0.5, 0.05], AXIS);
  for (const x of [-0.235, -0.2, 0.2, 0.235]) mesh(new CylinderGeometry(0.15, 0.15, 0.012, 16), common.metal, root, [x, 0.5, 0.05], AXIS);
  tube([[0.17, 0.5, 0.25], [0.24, 0.36, 0.1], [0.25, 0.36, -0.3], [0.24, 0.46, -0.56]], 0.035, common.metal, root);
  taper([0.24, 0.46, -0.55], [0.24, 0.56, -0.86], 0.062, 0.055, common.metal, root);
  ball(0.05, common.dark, root, [0.24, 0.563, -0.865], undefined, 8);
  mesh(new CylinderGeometry(0.1, 0.1, 0.012, 16), common.metal, root, [-0.13, 0.32, -0.62], AXIS);
  rod([-0.14, 0.52, -0.1], [-0.14, 0.42, -0.62], 0.008, common.dark, root);
  rod([-0.14, 0.44, -0.1], [-0.14, 0.23, -0.62], 0.008, common.dark, root);
  for (const side of [-1, 1]) {
    rod([side * 0.1, 0.5, -0.2], [side * 0.13, REAR[1], REAR[2]], 0.025, common.metal, root);
    rod([side * 0.13, 0.74, -0.42], [side * 0.13, 0.38, -0.58], 0.014, common.metal, root);
    rod([side * 0.13, 0.66, -0.455], [side * 0.13, 0.5, -0.527], 0.03, common.gold, root);
    rod([side * 0.15, 0.42, 0], [side * 0.27, 0.42, 0], 0.015, common.metal, root);
  }
  mesh(arch(0.335, 0.355, 0.35 * Math.PI, 0.95 * Math.PI, 0.25, 0.008), common.dark, root, REAR);
}

function front(root: Group, p: Paint) {
  mesh(arch(0.335, 0.355, 0.15 * Math.PI, 0.8 * Math.PI, 0.25, 0.008), p.body, root, FRONT);
  mesh(box(0.34, 0.035, 0.08), common.dark, root, [0, 0.92, 0.49]);
  for (const side of [-1, 1]) {
    rod([side * 0.135, 0.32, 0.64], [side * 0.135, 0.93, 0.49], 0.03, common.metal, root);
    rod([side * 0.135, 0.32, 0.64], [side * 0.135, 0.56, 0.581], 0.045, common.dark, root);
    mesh(new CylinderGeometry(0.16, 0.16, 0.01, 20), common.metal, root, [side * 0.1, 0.32, 0.64], AXIS);
    rod([side * 0.2, 1.03, 0.55], [side * 0.3, 1.005, 0.505], 0.026, common.dark, root);
    rod([side * 0.19, 1.02, 0.6], [side * 0.29, 1.0, 0.56], 0.007, common.metal, root);
    rod([side * 0.16, 1.03, 0.56], [side * 0.24, 1.2, 0.56], 0.008, common.metal, root);
    ball(0.05, common.dark, root, [side * 0.25, 1.22, 0.56], [1, 0.7, 0.4]);
    mesh(new CylinderGeometry(0.04, 0.04, 0.04, 12), common.dark, root, [side * 0.06, 0.98, 0.6], [1, 0, 0]);
    mesh(new CylinderGeometry(0.032, 0.032, 0.042, 12), common.ivory, root, [side * 0.06, 0.982, 0.598], [1, 0, 0]);
  }
  tube([[-0.31, 1.0, 0.5], [-0.2, 1.03, 0.56], [0, 1.0, 0.55], [0.2, 1.03, 0.56], [0.31, 1.0, 0.5]], 0.018, common.metal, root);
  mesh(new SphereGeometry(0.1, 14, 10), common.headlight, root, [0, 0.85, 0.76]);
  mesh(new TorusGeometry(0.105, 0.018, 6, 20), common.metal, root, [0, 0.85, 0.77]);
  ball(0.12, p.body, root, [0, 0.85, 0.7], [1, 1, 0.9], 14);
  mesh(box(0.3, 0.2, 0.015), common.glass, root, [0, 1.04, 0.7], [-0.5, 0, 0]);
}

export const motorcycle: Builder = (root, p) => {
  body(root, p);
  engine(root);
  front(root, p);
  return { wheels: [wheel(root, FRONT, 0.32, 'disc'), wheel(root, REAR, 0.32, 'disc')], legs: [] };
};
