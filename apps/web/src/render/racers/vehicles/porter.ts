import { Group, TorusGeometry, type Object3D } from 'three';
import { hand, head, shoe } from '../figure';
import { batchRigidParts, common, mesh, rod } from '../rig-parts';
import { ball, lathe, taper, type Pt } from '../shapes';

const TUNIC: Pt[] = [[0, 0.44], [0.12, 0.46], [0.15, 0.56], [0.135, 0.74], [0.152, 0.9], [0.11, 1.0], [0, 1.03]];
const HAT_BRIM: Pt[] = [[0.08, 1.21], [0.23, 1.19], [0.236, 1.196], [0.23, 1.202], [0.08, 1.228]];
const HAT_CROWN: Pt[] = [[0.132, 1.2], [0.136, 1.26], [0.1, 1.31], [0, 1.33]];

function leg(body: Group, side: number) {
  const pivot = new Group();
  pivot.position.set(side * 0.1, 0.57, 0);
  body.add(pivot);
  taper([0, 0, 0], [0, -0.26, 0.01], 0.078, 0.07, common.dark, pivot);
  taper([0, -0.26, 0.01], [0, -0.44, 0], 0.072, 0.052, common.dark, pivot);
  rod([0, -0.4, 0], [0, -0.46, 0], 0.056, common.ivory, pivot);
  shoe(pivot, [0, -0.515, 0.03]);
  batchRigidParts(pivot);
  return pivot;
}

// Returns the two leg pivots so the caller can animate the walk.
export function porter(root: Group, z: number): Object3D[] {
  const body = new Group();
  body.position.z = z;
  root.add(body);
  mesh(lathe(TUNIC, 20), common.ivory, body, [0, 0, 0], [0, 0, 0], [1, 1, 0.9]);
  mesh(new TorusGeometry(0.14, 0.022, 6, 20), common.wood, body, [0, 0.68, 0], [Math.PI / 2, 0, 0], [1, 0.9, 1]);
  head(body, [0, 1.12, 0.01], 0.82);
  ball(0.15, common.dark, body, [0, 1.13, -0.02], undefined, 14);
  mesh(lathe(HAT_BRIM, 24, false), common.dark, body);
  mesh(lathe(HAT_CROWN, 20), common.dark, body);
  mesh(new TorusGeometry(0.135, 0.012, 6, 20), common.wood, body, [0, 1.215, 0], [Math.PI / 2, 0, 0]);
  const legs = [-1, 1].map(side => {
    taper([side * 0.135, 0.93, 0], [side * 0.21, 0.76, 0.12], 0.06, 0.058, common.ivory, body);
    taper([side * 0.21, 0.76, 0.12], [side * 0.19, 0.95, 0.18], 0.058, 0.05, common.ivory, body);
    hand(body, [side * 0.19, 0.995, 0.19], side, 0.85);
    return leg(body, side);
  });
  batchRigidParts(body);
  return legs;
}
