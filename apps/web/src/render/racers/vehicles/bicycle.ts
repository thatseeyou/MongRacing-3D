import { CylinderGeometry, SphereGeometry, TorusGeometry, type Group } from 'three';
import { common, mesh, rod, type Paint, type Vec } from '../rig-parts';
import { arch, ball, box, lathe, panel, slab, tube, type Pt } from '../shapes';
import { wheel } from '../wheels';
import type { Builder } from './builder';

const SADDLE: Pt[] = [[0.0, 0.9], [-0.1, 0.922], [-0.24, 0.938], [-0.275, 0.91], [-0.22, 0.884], [-0.03, 0.88]];
const BASKET: Pt[] = [[0, 0.77], [0.12, 0.77], [0.16, 0.93], [0.148, 0.93], [0.11, 0.785], [0, 0.785]];
const BB: Vec = [0, 0.38, 0], SEAT: Vec = [0, 0.86, -0.12], FRONT: Vec = [0, 0.36, 0.54], REAR: Vec = [0, 0.36, -0.52];
const AXIS: Vec = [0, 0, Math.PI / 2];

function frame(root: Group, p: Paint) {
  rod([0, 0.72, 0.445], [0, 0.9, 0.405], 0.04, p.body, root);
  rod(BB, [0, 0.75, 0.44], 0.035, p.body, root);
  rod(BB, SEAT, 0.035, p.body, root);
  rod([0, 0.84, -0.115], [0, 0.86, 0.41], 0.03, p.body, root);
  rod([0, 0.9, 0.405], [0, 0.96, 0.42], 0.022, common.metal, root);
  rod([-0.055, 0.72, 0.445], [0.055, 0.72, 0.445], 0.022, common.metal, root);
  for (const side of [-1, 1]) {
    rod([side * 0.055, 0.72, 0.445], [side * 0.055, FRONT[1], FRONT[2]], 0.02, common.metal, root);
    rod([0, 0.84, -0.12], [side * 0.055, REAR[1], REAR[2]], 0.02, p.body, root);
    rod([side * 0.04, 0.38, 0], [side * 0.055, REAR[1], REAR[2]], 0.02, p.body, root);
  }
  mesh(arch(0.395, 0.41, 0.1 * Math.PI, 0.8 * Math.PI, 0.065, 0.005), p.body, root, FRONT);
  mesh(arch(0.395, 0.41, 0.15 * Math.PI, Math.PI, 0.065, 0.005), p.body, root, REAR);
  mesh(slab(SADDLE, 0.17, 0.035, true), common.dark, root);
  rod([-0.06, 0.36, -0.3], [-0.16, 0.08, -0.4], 0.01, common.metal, root);
}

function cockpit(root: Group, p: Paint) {
  tube([[-0.27, 0.95, 0.36], [-0.2, 0.965, 0.42], [0, 0.96, 0.42], [0.2, 0.965, 0.42], [0.27, 0.95, 0.36]], 0.018, common.metal, root);
  for (const side of [-1, 1]) {
    rod([side * 0.22, 0.962, 0.405], [side * 0.275, 0.95, 0.355], 0.026, common.dark, root);
    rod([side * 0.2, 0.955, 0.45], [side * 0.27, 0.94, 0.42], 0.006, common.metal, root);
  }
  ball(0.028, common.metal, root, [-0.1, 0.99, 0.42], [1, 0.7, 1]);
  mesh(lathe(BASKET, 16, false), common.wood, root, [0, 0, 0.66]);
  for (const [r, y] of [[0.134, 0.82], [0.149, 0.88]])
    mesh(new TorusGeometry(r!, 0.008, 5, 18), common.dark, root, [0, y!, 0.66], [Math.PI / 2, 0, 0]);
  rod([0, 0.8, 0.52], [0, 0.82, 0.43], 0.012, common.metal, root);
  mesh(new SphereGeometry(0.07, 12, 9), p.neon, root, [0, 0.95, 0.66]);
  mesh(new CylinderGeometry(0.04, 0.03, 0.05, 10), common.metal, root, [0, 0.69, 0.49], [Math.PI / 2, 0, 0]);
  ball(0.034, common.headlight, root, [0, 0.69, 0.515]);
}

function drivetrain(root: Group) {
  mesh(new TorusGeometry(0.085, 0.009, 5, 24), common.metal, root, [0.075, 0.38, 0], [0, Math.PI / 2, 0]);
  mesh(new CylinderGeometry(0.07, 0.07, 0.008, 16), common.dark, root, [0.075, 0.38, 0], AXIS);
  mesh(new CylinderGeometry(0.035, 0.035, 0.02, 12), common.metal, root, [0.075, 0.36, -0.52], AXIS);
  rod([0.075, 0.465, 0], [0.075, 0.395, -0.52], 0.007, common.dark, root);
  rod([0.075, 0.295, 0], [0.075, 0.325, -0.52], 0.007, common.dark, root);
  rod([-0.15, 0.37, 0.03], [0.15, 0.37, 0.03], 0.02, common.metal, root);
  for (const side of [-1, 1]) mesh(box(0.09, 0.02, 0.075), common.dark, root, [side * 0.15, 0.325, 0.03]);
}

function rack(root: Group) {
  for (const side of [-1, 1]) {
    rod([side * 0.07, 0.78, -0.3], [side * 0.07, 0.78, -0.72], 0.012, common.metal, root);
    rod([side * 0.07, 0.78, -0.62], [side * 0.055, 0.36, -0.52], 0.012, common.metal, root);
    mesh(panel(0.13, 0.24, 0.28, 0.04), common.wood, root, [side * 0.14, 0.6, -0.49]);
    mesh(box(0.14, 0.07, 0.29), common.dark, root, [side * 0.14, 0.7, -0.49]);
    mesh(box(0.02, 0.05, 0.04), common.gold, root, [side * 0.21, 0.66, -0.49]);
  }
  for (const z of [-0.34, -0.52, -0.7]) rod([-0.07, 0.78, z], [0.07, 0.78, z], 0.01, common.metal, root);
  mesh(box(0.06, 0.035, 0.015), common.taillight, root, [0, 0.76, -0.735]);
}

export const bicycle: Builder = (root, p) => {
  frame(root, p);
  cockpit(root, p);
  drivetrain(root);
  rack(root);
  return { wheels: [wheel(root, FRONT, 0.36, 'ring', p.neon), wheel(root, REAR, 0.36, 'ring', p.neon)], legs: [] };
};
