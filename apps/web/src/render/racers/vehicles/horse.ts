import { ConeGeometry, CylinderGeometry, Group, SphereGeometry, TorusGeometry } from 'three';
import { batchRigidParts, common, mesh, rod, type Paint } from '../rig-parts';
import { ball, lathe, slab, taper, tube, type Pt } from '../shapes';
import type { Builder } from './builder';

const BARREL: Pt[] = [[0, -0.7], [0.2, -0.66], [0.31, -0.5], [0.33, -0.3], [0.29, 0], [0.31, 0.3], [0.3, 0.48], [0.2, 0.62], [0, 0.68]];
const MUZZLE: Pt[] = [[0, -0.27], [0.1, -0.25], [0.135, -0.15], [0.125, 0], [0.09, 0.12], [0.085, 0.2], [0.07, 0.26], [0, 0.275]];
const SADDLE: Pt[] = [[0.2, 1.33], [0.17, 1.43], [0.08, 1.37], [-0.1, 1.355], [-0.24, 1.44], [-0.29, 1.38], [-0.2, 1.3], [0.15, 1.29]];
// Tilts the lathe axis forward and down so the muzzle points along the head's nose line.
const NOSE_PITCH = Math.PI / 2 + 0.5;

function trunk(root: Group) {
  mesh(lathe(BARREL, 24), common.ivory, root, [0, 1.0, 0], [Math.PI / 2, 0, 0], [0.92, 1, 1]);
  taper([0, 1.12, 0.38], [0, 1.62, 0.69], 0.21, 0.125, common.ivory, root, 16);
  for (let i = 0; i < 7; i++) ball(0.075, common.wood, root, [0, 1.3 + i * 0.083, 0.25 + i * 0.062], [0.45, 1, 1], 10);
  taper([0, 1.12, -0.6], [0, 1.08, -0.85], 0.05, 0.075, common.wood, root);
  taper([0, 1.08, -0.85], [0, 0.82, -0.98], 0.075, 0.065, common.wood, root);
  taper([0, 0.82, -0.98], [0, 0.5, -0.93], 0.065, 0.015, common.wood, root);
}

function face(root: Group) {
  mesh(lathe(MUZZLE, 20), common.ivory, root, [0, 1.66, 0.8], [NOSE_PITCH, 0, 0], [0.85, 1, 1]);
  ball(0.06, common.wood, root, [0, 1.83, 0.7], [0.8, 0.6, 1.2], 10);
  mesh(new TorusGeometry(0.093, 0.012, 6, 18), common.wood, root, [0, 1.602, 0.906], [0.5, 0, 0], [0.87, 1, 1]);
  for (const side of [-1, 1]) {
    mesh(new ConeGeometry(0.045, 0.15, 8), common.ivory, root, [side * 0.065, 1.87, 0.67], [-0.2, 0, -side * 0.2]);
    ball(0.03, common.dark, root, [side * 0.098, 1.74, 0.755], undefined, 10);
    ball(0.014, common.dark, root, [side * 0.035, 1.558, 1.03], undefined, 6);
    rod([side * 0.08, 1.6, 0.9], [side * 0.1, 1.77, 0.62], 0.008, common.wood, root);
    mesh(new TorusGeometry(0.022, 0.006, 5, 10), common.metal, root, [side * 0.088, 1.59, 0.9], [0, Math.PI / 2, 0]);
    tube([[side * 0.088, 1.59, 0.9], [side * 0.17, 1.5, 0.6], [side * 0.17, 1.62, 0.23]], 0.012, common.wood, root);
  }
}

function tack(root: Group, p: Paint) {
  mesh(new SphereGeometry(0.32, 20, 14), p.body, root, [0, 1.1, -0.09], [0, 0, 0], [1.04, 0.8, 1.15]);
  mesh(slab(SADDLE, 0.4, 0.05, true), common.wood, root);
  mesh(new TorusGeometry(0.3, 0.02, 6, 28), common.dark, root, [0, 1.0, 0.24], [0, 0, 0], [0.92, 1, 1]);
  ball(0.05, p.neon, root, [0, 1.04, 0.69]);
  mesh(new TorusGeometry(0.06, 0.012, 6, 14), common.gold, root, [0, 1.04, 0.69]);
  for (const side of [-1, 1]) {
    rod([side * 0.2, 1.3, -0.05], [side * 0.32, 0.99, -0.05], 0.012, common.wood, root);
    mesh(new TorusGeometry(0.065, 0.012, 6, 14), common.metal, root, [side * 0.32, 0.94, -0.05], [0, 0, 0], [1, 1.15, 1]);
  }
}

function leg(root: Group, x: number, z: number) {
  const pivot = new Group();
  pivot.position.set(x, 0.92, z);
  root.add(pivot);
  ball(0.125, common.ivory, pivot, [0, 0.06, 0], [0.8, 1.1, 1.1], 14);
  taper([0, 0.05, 0], [0, -0.42, 0], 0.1, 0.062, common.ivory, pivot);
  taper([0, -0.42, 0], [0, -0.76, 0], 0.066, 0.048, common.ivory, pivot);
  ball(0.056, common.ivory, pivot, [0, -0.77, 0], undefined, 10);
  mesh(new CylinderGeometry(0.062, 0.085, 0.1, 12), common.dark, pivot, [0, -0.84, 0]);
  batchRigidParts(pivot);
  return pivot;
}

export const horse: Builder = (root, p) => {
  trunk(root);
  face(root);
  tack(root, p);
  return { wheels: [], legs: [[0.17, 0.38], [-0.17, 0.38], [0.17, -0.38], [-0.17, -0.38]].map(([x, z]) => leg(root, x!, z!)) };
};
