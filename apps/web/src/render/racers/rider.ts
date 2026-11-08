import { CapsuleGeometry, Group, SphereGeometry, Vector3, type Object3D } from 'three';
import { robe, wardrobe } from './wardrobe';
import type { Material } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { CharacterId, VehicleId } from '@mong-racing/shared';
import { batchRigidParts, common, mesh, rod, type Vec } from './rig-parts';

type Pose = { at: Vec; lean: number; grip: Vec; boot: Vec };
const POSES: Record<VehicleId, Pose> = {
  car: { at: [0, 0.5, -0.1], lean: 0.05, grip: [0.19, 0.84, 0.11], boot: [0.11, 0.45, 0.24] },
  carriage: { at: [0, 0.7, 0.5], lean: 0.15, grip: [0.2, 1.02, 0.84], boot: [0.17, 0.64, 0.75] },
  bicycle: { at: [0, 0.92, -0.08], lean: 0.4, grip: [0.24, 0.96, 0.42], boot: [0.13, 0.37, 0.03] },
  motorcycle: { at: [0, 0.88, -0.18], lean: 0.5, grip: [0.27, 1.02, 0.55], boot: [0.23, 0.44, 0.01] },
  horse: { at: [0, 1.36, -0.05], lean: 0.3, grip: [0.17, 1.62, 0.23], boot: [0.32, 0.91, -0.05] },
  tuktuk: { at: [0, 0.69, 0.15], lean: 0.08, grip: [0.22, 1, 0.53], boot: [0.13, 0.50, 0.5] },
  palanquin: { at: [0, 1.23, -0.1], lean: 0.02, grip: [0.36, 1.42, 0.12], boot: [0.15, 1.13, 0.32] },
  segway: { at: [0, 0.85, -0.04], lean: 0.06, grip: [0.25, 1.23, 0.27], boot: [0.17, 0.41, 0] },
  wheelchair: { at: [0, 0.64, -0.08], lean: 0.08, grip: [0.40, 0.69, -0.11], boot: [0.13, 0.23, 0.42] },
  scooter: { at: [0, 0.6, -0.08], lean: 0.12, grip: [0.21, 1.08, 0.36], boot: [0.055, 0.22, -0.12] },
};

function limbs(kind: VehicleId, cloth: Material, body: Group, side: number) {
  const local = (point: Vec): Vec => new Vector3(side * point[0], point[1], point[2])
    .sub(body.position).applyQuaternion(body.quaternion.clone().invert()).toArray();
  const hand = local(POSES[kind].grip), foot = local(POSES[kind].boot);
  if (kind === 'scooter') foot[2] += side * 0.14;
  const elbow: Vec = [side * 0.23, (0.32 + hand[1]) / 2, hand[2] * 0.42];
  const knee: Vec = [foot[0], foot[1] * 0.44, foot[2] * 0.55 + (kind === 'scooter' ? 0.03 : 0.12)];
  rod([side * 0.13, 0.40, 0], elbow, 0.056, cloth, body);
  rod(elbow, hand, 0.062, cloth, body);
  mesh(new SphereGeometry(0.053, 10, 8), common.skin, body, hand);
  rod([side * 0.085, 0.07, 0], knee, 0.073, common.dark, body);
  rod(knee, foot, 0.056, common.dark, body);
  mesh(new RoundedBoxGeometry(0.12, 0.085, 0.19, 1, 0.035), common.wood, body, foot, [-body.rotation.x, 0, 0]);
}

export function rider(kind: VehicleId, character: CharacterId, parent: Object3D): Group {
  const { at, lean } = POSES[kind];
  const outfit = wardrobe(character);
  const g = new Group();
  g.position.set(...at); g.rotation.x = lean;
  parent.add(g);
  mesh(new CapsuleGeometry(0.16, 0.3, 4, 10), outfit.top, g, [0, 0.26, 0]);
  mesh(new SphereGeometry(0.19, 16, 12), common.skin, g, [0, 0.66, 0.02]);
  mesh(new SphereGeometry(0.2, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), common.dark, g, [0, 0.69, -0.01]);
  mesh(new SphereGeometry(0.035, 8, 6), common.dark, g, [0.07, 0.67, 0.19]);
  mesh(new SphereGeometry(0.035, 8, 6), common.dark, g, [-0.07, 0.67, 0.19]);
  for (const side of [-1, 1]) limbs(kind, outfit.top, g, side);
  robe(character, outfit, g);
  batchRigidParts(g);
  return g;
}
