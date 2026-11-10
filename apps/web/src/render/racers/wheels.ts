import { BoxGeometry, CylinderGeometry, Group, TorusGeometry, type Material, type Object3D } from 'three';
import { batchRigidParts, common, mesh, type Vec } from './rig-parts';
import { ball, lathe, type Pt } from './shapes';

export type Wheel = { pivot: Object3D; radius: number };

const AXLE: Vec = [0, 0, Math.PI / 2], FACING: Vec = [0, Math.PI / 2, 0];
const mirrored = (half: Pt[], r: number, w: number): Pt[] =>
  [...half, ...half.map(([x, y]) => [x, -y] as Pt).reverse()].map(([x, y]) => [x * r, y * w] as Pt);

const TREAD: Pt[] = [[0.6, -0.42], [0.82, -0.5], [0.96, -0.4], [1, -0.24], [0.965, -0.2], [0.965, -0.1], [1, -0.06]];
const DISH: Pt[] = [[0, -0.34], [0.2, -0.26], [0.5, -0.3], [0.56, -0.4], [0.62, -0.36]];
// Runs inward on the outer face so the lip's normals point away from the wheel.
const LIP: Pt[] = [[0.63, 0.33], [0.6, 0.41], [0.52, 0.4]];

function disc(pivot: Group, r: number, rim: Material) {
  const w = r * 0.7, segments = r > 0.2 ? 20 : 16;
  mesh(lathe(mirrored(TREAD, r, w), segments, false), common.tire, pivot, [0, 0, 0], AXLE);
  mesh(lathe(mirrored(DISH, r, w), 12, false), common.dark, pivot, [0, 0, 0], AXLE);
  for (const side of [-1, 1]) {
    const lip = side > 0 ? LIP : LIP.map(([x, y]) => [x, -y] as Pt).reverse();
    mesh(lathe(lip.map(([x, y]) => [x * r, y * w] as Pt), segments, false), rim, pivot, [0, 0, 0], AXLE);
    ball(r * 0.13, rim, pivot, [side * w * 0.33, 0, 0], [0.5, 1, 1], 6);
    for (let i = 0; i < 5; i++) {
      const a = i * Math.PI * 0.4, at: Vec = [side * w * 0.3, Math.cos(a) * r * 0.33, Math.sin(a) * r * 0.33];
      mesh(new BoxGeometry(w * 0.08, r * 0.46, r * 0.12), rim, pivot, at, [a, 0, 0]);
    }
  }
}

function ring(pivot: Group, r: number, rim: Material) {
  mesh(new TorusGeometry(r, r * 0.11, 8, 32), common.tire, pivot, [0, 0, 0], FACING);
  mesh(new TorusGeometry(r * 0.88, r * 0.045, 5, 28), rim, pivot, [0, 0, 0], FACING);
  mesh(new CylinderGeometry(r * 0.1, r * 0.1, r * 0.34, 12), rim, pivot, [0, 0, 0], AXLE);
  for (const side of [-1, 1]) ball(r * 0.075, common.metal, pivot, [side * r * 0.17, 0, 0], [0.6, 1, 1], 6);
  for (let i = 0; i < 8; i++)
    mesh(new CylinderGeometry(r * 0.026, r * 0.026, r * 1.78, 5), rim, pivot, [0, 0, 0], [i * Math.PI / 8, 0, 0]);
}

export function wheel(parent: Object3D, at: Vec, radius: number, kind: 'disc' | 'ring', rim: Material = common.metal): Wheel {
  const pivot = new Group();
  pivot.position.set(...at);
  parent.add(pivot);
  (kind === 'disc' ? disc : ring)(pivot, radius, rim);
  batchRigidParts(pivot);
  return { pivot, radius };
}
