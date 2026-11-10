import { SphereGeometry, TorusGeometry, type Material, type Object3D } from 'three';
import { common, mesh, type Vec } from './rig-parts';
import { ball, lathe, slab, type Pt } from './shapes';

export const HEAD: Vec = [0, 0.66, 0.02];

// Face offsets are tuned for a head of radius 0.19; `size` rescales them for smaller figures.
export function head(g: Object3D, at: Vec = HEAD, size = 1) {
  const p = (x: number, y: number, z: number): Vec => [at[0] + x * size, at[1] + y * size, at[2] + z * size];
  mesh(new SphereGeometry(0.19 * size, 20, 14), common.skin, g, at, [0, 0, 0], [1, 1.03, 0.98]);
  for (const side of [-1, 1]) {
    ball(0.045 * size, common.skin, g, p(side * 0.185, -0.015, -0.01), [0.45, 1, 0.75], 8);
    ball(0.036 * size, common.dark, g, p(side * 0.07, -0.005, 0.168), [1, 1.25, 0.6], 10);
    ball(0.011 * size, common.ivory, g, p(side * 0.062, 0.014, 0.187), undefined, 6);
    mesh(new SphereGeometry(0.032 * size, 8, 5), common.dark, g, p(side * 0.075, 0.062, 0.157), [0, side * 0.5, 0], [1.1, 0.26, 0.5]);
    ball(0.036 * size, common.blush, g, p(side * 0.115, -0.058, 0.136), [1, 0.6, 0.35], 8);
  }
  ball(0.022 * size, common.skin, g, p(0, -0.035, 0.188), [1, 0.9, 0.9], 6);
  mesh(new TorusGeometry(0.028 * size, 0.007 * size, 5, 10, Math.PI), common.blush, g, p(0, -0.068, 0.171), [0.25, 0, Math.PI]);
}

const TORSO: Pt[] = [[0, -0.05], [0.09, -0.04], [0.145, 0.01], [0.15, 0.1], [0.14, 0.22], [0.158, 0.34], [0.155, 0.42], [0.11, 0.49], [0, 0.53]];
export const torso = (g: Object3D, cloth: Material) => mesh(lathe(TORSO), cloth, g, [0, 0, 0], [0, 0, 0], [1, 1, 0.92]);

export function hand(g: Object3D, at: Vec, side: number, size = 1) {
  ball(0.05 * size, common.skin, g, at, [0.85, 0.8, 1.05], 8);
  for (let i = 0; i < 4; i++)
    ball(0.017 * size, common.skin, g, [at[0] + (i - 1.5) * 0.021 * size, at[1] - 0.012 * size, at[2] + 0.04 * size], [1, 1.1, 1.2], 6);
  ball(0.02 * size, common.skin, g, [at[0] - side * 0.04 * size, at[1] + 0.005 * size, at[2] + 0.02 * size], [1, 1, 1.4], 6);
}

const SHOE: Pt[] = [[-0.09, -0.04], [0.06, -0.04], [0.105, -0.018], [0.118, 0.022], [0.086, 0.012], [0.05, 0.03], [0, 0.046], [-0.07, 0.046], [-0.096, 0.02]];
// Upturned-toe shoe; `pitch` undoes the wearer's lean so the sole stays level.
export const shoe = (g: Object3D, at: Vec, pitch = 0, material: Material = common.wood) =>
  mesh(slab(SHOE, 0.115, 0.015, true), material, g, at, [pitch, 0, 0]);
