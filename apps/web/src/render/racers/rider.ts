import { Group, Vector3, type Object3D } from 'three';
import type { CharacterId, VehicleId } from '@mong-racing/shared';
import { hand, head, shoe, torso } from './figure';
import { helmet } from './realistic-rig';
import { headdress } from './headdress';
import { batchRigidParts, common, rod, type Vec } from './rig-parts';
import { taper } from './shapes';
import { robe, wardrobe, type Outfit } from './wardrobe';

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

const mix = (a: Vec, b: Vec, t: number): Vec => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

function arm(outfit: Outfit, body: Group, side: number, grip: Vec) {
  const elbow: Vec = [side * 0.23, (0.32 + grip[1]) / 2, grip[2] * 0.42];
  taper([side * 0.135, 0.40, 0], elbow, 0.068, 0.07, outfit.top, body);
  taper(elbow, mix(elbow, grip, 0.8), 0.072, 0.078, outfit.top, body);
  rod(mix(elbow, grip, 0.8), mix(elbow, grip, 0.86), 0.08, common.ivory, body);
  hand(body, grip, side);
}

function leg(body: Group, side: number, foot: Vec, forward: number) {
  const knee: Vec = [foot[0], foot[1] * 0.44, foot[2] * 0.55 + forward];
  taper([side * 0.085, 0.07, 0], knee, 0.084, 0.078, common.dark, body);
  taper(knee, mix(knee, foot, 0.78), 0.08, 0.06, common.dark, body);
  rod(mix(knee, foot, 0.78), mix(knee, foot, 0.9), 0.062, common.ivory, body);
  shoe(body, foot, -body.rotation.x);
}

function limbs(kind: VehicleId, outfit: Outfit, body: Group, side: number) {
  const local = (point: Vec): Vec => new Vector3(side * point[0], point[1], point[2])
    .sub(body.position).applyQuaternion(body.quaternion.clone().invert()).toArray();
  const foot = local(POSES[kind].boot), standing = kind === 'scooter';
  if (standing) foot[2] += side * 0.14;
  arm(outfit, body, side, local(POSES[kind].grip));
  leg(body, side, foot, standing ? 0.03 : 0.12);
}

export function rider(kind: VehicleId, character: CharacterId, parent: Object3D, realistic = false): Group {
  const { at, lean } = POSES[kind], outfit = wardrobe(character), g = new Group();
  g.position.set(...at); g.rotation.x = lean;
  parent.add(g);
  torso(g, outfit.top);
  if (realistic) helmet(g, outfit);
  else head(g);
  for (const side of [-1, 1]) limbs(kind, outfit, g, side);
  robe(character, outfit, g);
  if (!realistic) headdress(character, outfit, g);
  batchRigidParts(g);
  return g;
}
