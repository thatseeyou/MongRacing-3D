import { BoxGeometry, CapsuleGeometry, ConeGeometry, CylinderGeometry, Group, SphereGeometry, TorusGeometry, type Object3D } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { VehicleId } from '@mong-racing/shared';
import { batchRigidParts, common, mesh, paint, rod, wheel, type Paint, type Wheel } from './rig-parts';
import { palanquin, segway, tuktuk, wheelchair } from './additional-vehicles';
import { rider } from './rider';

export type VehicleRig = { root: Group; wheels: Wheel[]; legs: Object3D[]; paint: Paint };
type Builder = (root: Group, p: Paint) => Pick<VehicleRig, 'wheels' | 'legs'>;

const box = (w: number, h: number, d: number) => new BoxGeometry(w, h, d);

const car: Builder = (root, p) => {
  mesh(new RoundedBoxGeometry(1.15, 0.38, 2.05, 2, 0.16), p.body, root, [0, 0.43, 0]);
  mesh(new RoundedBoxGeometry(1.02, 0.21, 0.83, 2, 0.10), p.body, root, [0, 0.62, 0.53]);
  mesh(box(0.13, 0.016, 0.62), common.ivory, root, [0, 0.727, 0.52]);
  mesh(box(0.88, 0.31, 0.055), common.glass, root, [0, 0.82, 0.17], [0.28, 0, 0]);
  mesh(new RoundedBoxGeometry(0.87, 0.26, 0.32, 2, 0.11), common.dark, root, [0, 0.74, -0.48]);
  mesh(box(0.98, 0.08, 0.09), common.metal, root, [0, 0.33, -1.02]);
  for (const x of [0.38, -0.38]) {
    mesh(new SphereGeometry(0.09, 10, 8), common.headlight, root, [x, 0.5, 1.0]);
    mesh(box(0.22, 0.08, 0.04), common.taillight, root, [x, 0.52, -1.0]);
  }
  mesh(box(0.18, 0.09, 0.02), common.gold, root, [0, 0.47, -1.025]);
  mesh(new TorusGeometry(0.19, 0.023, 6, 20), common.dark, root, [0, 0.84, 0.11], [0.36, 0, 0]);
  rider('car', p, root, [0, 0.5, -0.1], 0.05);
  return { wheels: [[0.6, 0.65], [-0.6, 0.65], [0.6, -0.65], [-0.6, -0.65]].map(([x, z]) => wheel(root, [x!, 0.24, z!], 0.24, 'disc')), legs: [] };
};

const carriage: Builder = (root, p) => {
  mesh(box(1.15, 0.12, 1.7), common.wood, root, [0, 0.58, 0]);
  mesh(box(1.05, 0.95, 1.2), p.body, root, [0, 1.12, -0.25]);
  mesh(new ConeGeometry(0.95, 0.55, 4), common.dark, root, [0, 1.87, -0.25], [0, Math.PI / 4, 0], [1, 1, 1.3]);
  mesh(new SphereGeometry(0.1, 10, 8), common.gold, root, [0, 2.2, -0.25]);
  for (const x of [0.53, -0.53]) {
    mesh(box(0.04, 0.4, 0.55), common.headlight, root, [x, 1.2, -0.25]);
    mesh(new SphereGeometry(0.1, 10, 8), common.headlight, root, [x, 1.35, 0.6], [0, 0, 0], [1, 1.3, 1]);
  }
  mesh(box(0.76, 0.52, 0.04), common.wood, root, [0, 1.24, -0.87]);
  for (const x of [-0.22, 0, 0.22])
    mesh(box(0.16, 0.36, 0.035), common.ivory, root, [x, 1.24, -0.9]);
  mesh(box(0.76, 0.035, 0.035), common.gold, root, [0, 1.25, -0.93]);
  mesh(box(1.1, 0.05, 1.25), p.neon, root, [0, 0.66, -0.25]);
  rider('carriage', p, root, [0, 0.7, 0.5], 0.15);
  const wheels = [wheel(root, [0.64, 0.46, -0.5], 0.46, 'ring', common.gold), wheel(root, [-0.64, 0.46, -0.5], 0.46, 'ring', common.gold),
    wheel(root, [0.6, 0.32, 0.6], 0.32, 'ring', common.gold), wheel(root, [-0.6, 0.32, 0.6], 0.32, 'ring', common.gold)];
  return { wheels, legs: [] };
};

const bicycle: Builder = (root, p) => {
  rod([0, 0.38, 0], [0, 0.82, 0.42], 0.035, p.body, root);
  rod([0, 0.38, 0], [0, 0.86, -0.12], 0.035, p.body, root);
  rod([0, 0.86, -0.12], [0, 0.82, 0.42], 0.03, p.body, root);
  rod([0, 0.82, 0.42], [0, 0.36, 0.54], 0.03, common.metal, root);
  rod([0, 0.38, 0], [0, 0.36, -0.52], 0.03, common.metal, root);
  mesh(new CylinderGeometry(0.02, 0.02, 0.55, 6), common.metal, root, [0, 0.96, 0.42], [0, 0, Math.PI / 2]);
  mesh(box(0.14, 0.05, 0.24), common.dark, root, [0, 0.9, -0.14]);
  mesh(new CylinderGeometry(0.16, 0.12, 0.16, 10, 1, true), common.wood, root, [0, 0.85, 0.66]);
  mesh(new SphereGeometry(0.07, 8, 6), p.neon, root, [0, 0.95, 0.66]);
  for (const side of [-1, 1]) {
    rod([0, 0.86, -0.12], [side * 0.07, 0.36, -0.52], 0.022, p.body, root);
    mesh(new RoundedBoxGeometry(0.13, 0.24, 0.28, 1, 0.04), common.wood, root, [side * 0.14, 0.60, -0.49]);
  }
  rod([-0.15, 0.37, 0.03], [0.15, 0.37, 0.03], 0.025, common.metal, root);
  rider('bicycle', p, root, [0, 0.92, -0.08], 0.4);
  return { wheels: [wheel(root, [0, 0.36, 0.54], 0.36, 'ring', p.neon), wheel(root, [0, 0.36, -0.52], 0.36, 'ring', p.neon)], legs: [] };
};

const motorcycle: Builder = (root, p) => {
  mesh(new CapsuleGeometry(0.2, 0.85, 4, 12), p.body, root, [0, 0.6, 0], [Math.PI / 2, 0, 0]);
  mesh(new SphereGeometry(0.24, 14, 10), p.body, root, [0, 0.8, 0.25], [0, 0, 0], [1, 0.8, 1.4]);
  mesh(box(0.28, 0.1, 0.5), common.dark, root, [0, 0.82, -0.28]);
  mesh(new SphereGeometry(0.1, 10, 8), common.headlight, root, [0, 0.85, 0.76]);
  mesh(new CylinderGeometry(0.02, 0.02, 0.62, 6), common.metal, root, [0, 1.02, 0.55], [0, 0, Math.PI / 2]);
  mesh(new CylinderGeometry(0.06, 0.05, 0.6, 8), common.metal, root, [0.22, 0.42, -0.35], [Math.PI / 2 - 0.2, 0, 0]);
  mesh(box(0.05, 0.05, 1.1), p.neon, root, [0.21, 0.6, 0]);
  mesh(box(0.05, 0.05, 1.1), p.neon, root, [-0.21, 0.6, 0]);
  for (const side of [-1, 1]) {
    rod([side * 0.12, 0.32, 0.64], [side * 0.12, 0.93, 0.49], 0.04, common.metal, root);
  }
  mesh(new RoundedBoxGeometry(0.34, 0.14, 0.42, 2, 0.06), p.body, root, [0, 0.77, -0.58], [-0.2, 0, 0]);
  mesh(box(0.23, 0.06, 0.04), common.taillight, root, [0, 0.77, -0.79]);
  rider('motorcycle', p, root, [0, 0.88, -0.18], 0.5);
  return { wheels: [wheel(root, [0, 0.32, 0.64], 0.32, 'disc'), wheel(root, [0, 0.32, -0.62], 0.32, 'disc')], legs: [] };
};

const horse: Builder = (root, p) => {
  mesh(new CapsuleGeometry(0.3, 0.75, 4, 14), common.ivory, root, [0, 1.0, 0], [Math.PI / 2, 0, 0]);
  mesh(new CapsuleGeometry(0.15, 0.45, 4, 10), common.ivory, root, [0, 1.38, 0.52], [0.6, 0, 0]);
  mesh(new RoundedBoxGeometry(0.24, 0.25, 0.5, 2, 0.085), common.ivory, root, [0, 1.66, 0.8], [0.5, 0, 0]);
  mesh(new CapsuleGeometry(0.075, 0.32, 3, 8), common.wood, root, [0, 1.52, 0.42], [0.6, 0, 0]);
  for (const x of [0.07, -0.07]) mesh(new ConeGeometry(0.05, 0.14, 5), common.ivory, root, [x, 1.86, 0.66]);
  mesh(new CapsuleGeometry(0.085, 0.5, 3, 8), common.wood, root, [0, 1.0, -0.66], [-0.7, 0, 0]);
  mesh(new SphereGeometry(0.32, 16, 10), p.body, root, [0, 1.1, -0.09], [0, 0, 0], [1.04, 0.80, 1.15]);
  mesh(new RoundedBoxGeometry(0.46, 0.12, 0.42, 2, 0.06), common.wood, root, [0, 1.32, -0.07]);
  for (const side of [-1, 1]) {
    rod([side * 0.13, 1.61, 0.88], [side * 0.17, 1.62, 0.23], 0.014, common.wood, root);
    mesh(new SphereGeometry(0.032, 8, 6), common.dark, root, [side * 0.11, 1.72, 0.8]);
  }
  rider('horse', p, root, [0, 1.36, -0.05], 0.3);
  const legs = [[0.17, 0.38], [-0.17, 0.38], [0.17, -0.38], [-0.17, -0.38]].map(([x, z]) => {
    const pivot = new Group();
    pivot.position.set(x!, 0.92, z!);
    root.add(pivot);
    mesh(new CapsuleGeometry(0.065, 0.62, 3, 8), common.ivory, pivot, [0, -0.4, 0]);
    mesh(new CylinderGeometry(0.08, 0.09, 0.1, 8), common.dark, pivot, [0, -0.82, 0]);
    return pivot;
  });
  return { wheels: [], legs };
};

const scooter: Builder = (root, p) => {
  mesh(new RoundedBoxGeometry(0.27, 0.065, 0.94, 1, 0.03), p.body, root, [0, 0.15, 0]);
  mesh(box(0.2, 0.03, 0.86), p.neon, root, [0, 0.1, 0]);
  rod([0, 0.15, 0.44], [0, 1.08, 0.36], 0.03, common.metal, root);
  mesh(new CylinderGeometry(0.025, 0.025, 0.5, 6), common.metal, root, [0, 1.08, 0.36], [0, 0, Math.PI / 2]);
  for (const x of [0.22, -0.22]) mesh(new CylinderGeometry(0.035, 0.035, 0.1, 6), p.neon, root, [x, 1.08, 0.36], [0, 0, Math.PI / 2]);
  mesh(new RoundedBoxGeometry(0.18, 0.045, 0.24, 2, 0.02), common.dark, root, [0, 0.25, -0.43], [0.16, 0, 0]);
  mesh(box(0.10, 0.035, 0.03), common.taillight, root, [0, 0.25, -0.54]);
  mesh(box(0.115, 0.14, 0.09), p.body, root, [0, 1.04, 0.38]);
  rider('scooter', p, root, [0, 0.6, -0.08], 0.12);
  return { wheels: [wheel(root, [0, 0.11, 0.44], 0.11, 'disc', p.neon), wheel(root, [0, 0.11, -0.44], 0.11, 'disc', p.neon)], legs: [] };
};

const BUILDERS: Record<VehicleId, Builder> = { car, carriage, bicycle, motorcycle, horse, scooter, tuktuk, palanquin, segway, wheelchair };

export function buildVehicle(kind: VehicleId, color: string): VehicleRig {
  const root = new Group(), p = paint(color);
  const rig = BUILDERS[kind](root, p);
  batchRigidParts(root);
  return { root, paint: p, ...rig };
}
