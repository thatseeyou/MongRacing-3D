import { CapsuleGeometry, CylinderGeometry, Group, SphereGeometry, Vector3, type Object3D } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { VehicleId } from '@mong-racing/shared';
import { batchRigidParts, common, mesh, rod, type Paint, type Vec } from './rig-parts';

function headwear(kind: VehicleId, p: Paint, g: Group) {
  if (kind === 'carriage') {
    mesh(new CylinderGeometry(0.31, 0.32, 0.018, 24), common.dark, g, [0, 0.77, 0]);
    mesh(new CylinderGeometry(0.10, 0.15, 0.19, 20), common.dark, g, [0, 0.86, 0]);
    mesh(new CylinderGeometry(0.15, 0.155, 0.035, 20), common.gold, g, [0, 0.79, 0]);
    return;
  }
  const shell = kind === 'car' ? common.wood : kind === 'scooter' ? common.ivory : p.body;
  mesh(new SphereGeometry(0.205, 20, 12, 0, Math.PI * 2, 0, kind === 'motorcycle' ? 2.3 : 1.65),
    shell, g, [0, 0.71, 0.015], [0, 0, 0], [1, 1, 1.05]);
  if (kind === 'motorcycle' || kind === 'car') {
    mesh(new SphereGeometry(0.209, 20, 6, 0.36, Math.PI - 0.72, 1.19, 0.49),
      kind === 'car' ? common.gold : common.dark, g, [0, 0.71, 0.02], [0, 0, 0], [1, 1, 1.06]);
  } else if (kind === 'horse' || kind === 'bicycle') {
    mesh(new SphereGeometry(0.16, 12, 8), common.dark, g, [0, 0.75, 0.16], [0, 0, 0], [1, 0.13, 0.85]);
    if (kind === 'horse') mesh(new SphereGeometry(0.08, 10, 8), common.ivory, g, [0, 0.94, -0.09], [-0.65, 0, 0], [0.52, 1.6, 0.62]);
  }
}

type Pose = { grip: Vec; boot: Vec };
const POSES: Record<VehicleId, Pose> = {
  car: { grip: [0.19, 0.84, 0.11], boot: [0.11, 0.45, 0.24] },
  carriage: { grip: [0.2, 1.02, 0.84], boot: [0.17, 0.64, 0.75] },
  bicycle: { grip: [0.24, 0.96, 0.42], boot: [0.13, 0.37, 0.03] },
  motorcycle: { grip: [0.27, 1.02, 0.55], boot: [0.23, 0.44, 0.01] },
  horse: { grip: [0.17, 1.62, 0.23], boot: [0.32, 0.91, -0.05] },
  tuktuk: { grip: [0.22, 1, 0.53], boot: [0.13, 0.50, 0.5] },
  palanquin: { grip: [0.36, 1.42, 0.12], boot: [0.15, 1.13, 0.32] },
  segway: { grip: [0.25, 1.23, 0.27], boot: [0.17, 0.41, 0] },
  wheelchair: { grip: [0.40, 0.69, -0.11], boot: [0.13, 0.23, 0.42] },
  scooter: { grip: [0.21, 1.08, 0.36], boot: [0.055, 0.22, -0.12] },
};

function limbs(kind: VehicleId, p: Paint, body: Group, side: number) {
  const local = (point: Vec): Vec => new Vector3(side * point[0], point[1], point[2])
    .sub(body.position).applyQuaternion(body.quaternion.clone().invert()).toArray();
  const hand = local(POSES[kind].grip), foot = local(POSES[kind].boot);
  if (kind === 'scooter') foot[2] += side * 0.14;
  const elbow: Vec = [side * 0.23, (0.32 + hand[1]) / 2, hand[2] * 0.42];
  const knee: Vec = [foot[0], foot[1] * 0.44, foot[2] * 0.55 + (kind === 'scooter' ? 0.03 : 0.12)];
  rod([side * 0.13, 0.40, 0], elbow, 0.056, p.body, body);
  rod(elbow, hand, 0.044, p.body, body);
  mesh(new SphereGeometry(0.053, 10, 8), common.dark, body, hand);
  rod([side * 0.085, 0.07, 0], knee, 0.073, common.dark, body);
  rod(knee, foot, 0.056, common.dark, body);
  mesh(new RoundedBoxGeometry(0.12, 0.085, 0.19, 1, 0.035), common.wood, body, foot, [-body.rotation.x, 0, 0]);
}

export function rider(kind: VehicleId, p: Paint, parent: Object3D, at: Vec, lean: number): Group {
  const standing = kind === 'scooter';
  const g = new Group();
  g.position.set(...at); g.rotation.x = lean;
  parent.add(g);
  mesh(new CapsuleGeometry(0.16, 0.3, 4, 10), p.body, g, [0, 0.26, 0]);
  mesh(new SphereGeometry(0.19, 16, 12), common.skin, g, [0, 0.66, 0.02]);
  mesh(new SphereGeometry(0.2, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), common.dark, g, [0, 0.69, -0.01]);
  mesh(new SphereGeometry(0.035, 8, 6), common.dark, g, [0.07, 0.67, 0.19]);
  mesh(new SphereGeometry(0.035, 8, 6), common.dark, g, [-0.07, 0.67, 0.19]);
  for (const side of [-1, 1]) limbs(kind, p, g, side);
  headwear(kind, p, g);
  if (standing) {
    mesh(new RoundedBoxGeometry(0.26, 0.31, 0.15, 2, 0.05), common.wood, g, [0, 0.28, -0.18]);
    mesh(new CylinderGeometry(0.06, 0.06, 0.30, 10), common.ivory, g, [0, 0.43, -0.19], [0, 0, Math.PI / 2]);
  }
  batchRigidParts(g);
  return g;
}
