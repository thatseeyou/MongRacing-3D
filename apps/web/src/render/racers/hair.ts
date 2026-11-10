import { BoxGeometry, ConeGeometry, SphereGeometry, TorusGeometry, type Group, type Material } from 'three';
import { common, mesh, rod, type Vec } from './rig-parts';
import { ball, lathe, tube } from './shapes';
import type { Outfit } from './wardrobe';

export type Style = (g: Group, outfit: Outfit) => void;
const FLAT = Math.PI / 2;

export function scalp(g: Group, fringe: boolean, long: boolean) {
  mesh(new SphereGeometry(0.2, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), common.dark, g, [0, 0.675, 0], [-0.4, 0, 0]);
  if (long) ball(0.172, common.dark, g, [0, 0.63, -0.045], [1.04, 1, 0.9], 14);
  if (!fringe) return;
  for (let i = -2; i <= 2; i++) {
    const a = i * 0.4, at: Vec = [Math.sin(a) * 0.168, 0.757 - Math.abs(i) * 0.012, 0.02 + Math.cos(a) * 0.164];
    mesh(new SphereGeometry(0.062, 8, 5), common.dark, g, at, [0, a, 0], [1, 0.78, 0.3]);
  }
}

function topknot(g: Group, y: number, z: number, tie: Material) {
  mesh(lathe([[0.05, y - 0.05], [0.078, y - 0.005], [0.06, y + 0.05], [0.035, y + 0.085], [0, y + 0.095]], 16), common.dark, g, [0, 0, z]);
  mesh(new TorusGeometry(0.052, 0.014, 6, 16), tie, g, [0, y - 0.04, z], [FLAT, 0, 0]);
}

function plait(g: Group, tie: Material) {
  for (let i = 0; i < 7; i++) {
    const s = i % 2 ? 1 : -1, z = -0.2 - Math.min(i, 2) * 0.012;
    mesh(new SphereGeometry(0.062 - i * 0.004, 8, 6), common.dark, g, [s * 0.016, 0.64 - i * 0.055, z], [0, 0, s * 0.5], [1.15, 0.8, 0.85]);
  }
  mesh(new TorusGeometry(0.03, 0.013, 6, 12), tie, g, [0, 0.27, -0.224], [FLAT, 0, 0]);
  mesh(new ConeGeometry(0.032, 0.09, 10), common.dark, g, [0, 0.215, -0.224], [Math.PI, 0, 0]);
}

const tails = (g: Group, from: Vec, spread: number, drop: number, material: Material) => {
  for (const side of [-1, 1])
    tube([from, [side * spread * 0.6, from[1] - drop * 0.45, from[2] - 0.04], [side * spread, from[1] - drop, from[2] - 0.035]], 0.013, material, g);
};

export const band: Style = (g, outfit) => {
  scalp(g, false, false);
  topknot(g, 0.88, -0.02, outfit.sash);
  mesh(lathe([[0.196, 0.718], [0.204, 0.723], [0.204, 0.757], [0.196, 0.762]], 28, false), outfit.sash, g, [0, 0, 0.005]);
  ball(0.026, common.gold, g, [0, 0.74, 0.207], [1, 1, 0.4]);
  ball(0.03, outfit.sash, g, [0, 0.74, -0.2]);
  tails(g, [0, 0.74, -0.2], 0.08, 0.24, outfit.sash);
};

export const knot: Style = (g, outfit) => {
  scalp(g, false, false);
  topknot(g, 0.89, -0.03, outfit.sash);
  rod([-0.13, 0.9, -0.03], [0.13, 0.93, -0.03], 0.01, common.wood, g);
  tails(g, [0, 0.86, -0.17], 0.07, 0.26, outfit.sash);
};

export const pin: Style = (g, outfit) => {
  scalp(g, false, true);
  ball(0.1, common.dark, g, [0, 0.6, -0.2], [1.25, 0.85, 0.8], 16);
  rod([-0.19, 0.6, -0.22], [0.17, 0.62, -0.22], 0.012, common.gold, g);
  ball(0.03, common.gold, g, [0.18, 0.62, -0.22]);
  ball(0.016, outfit.sash, g, [0.215, 0.622, -0.22]);
  ball(0.024, common.gold, g, [0, 0.862, 0.06], [1, 0.6, 1]);
  for (const side of [-1, 1]) mesh(new BoxGeometry(0.045, 0.26, 0.012), outfit.sash, g, [side * 0.035, 0.46, -0.27], [0.1, 0, side * 0.08]);
};

export const braid: Style = (g, outfit) => {
  scalp(g, true, true);
  plait(g, outfit.sash);
};

export const ribbon: Style = (g, outfit) => {
  braid(g, outfit);
  for (const side of [-1, 1])
    mesh(new TorusGeometry(0.05, 0.017, 6, 16), outfit.sash, g, [side * 0.066, 0.71, -0.228], [0, 0, side * 0.5], [1, 0.62, 1]);
  ball(0.03, outfit.sash, g, [0, 0.7, -0.232]);
  tails(g, [0, 0.7, -0.232], 0.075, 0.2, outfit.sash);
};

export const crown: Style = (g, outfit) => {
  scalp(g, false, true);
  ball(0.07, common.dark, g, [0, 0.87, -0.03], [1.3, 0.7, 1], 14);
  mesh(new TorusGeometry(0.13, 0.014, 6, 20, Math.PI), common.gold, g, [0, 0.8, 0.075], [-0.5, 0, 0]);
  ball(0.026, outfit.sash, g, [0, 0.918, 0.016]);
  for (const side of [-1, 1]) {
    mesh(new TorusGeometry(0.07, 0.034, 8, 18), common.dark, g, [side * 0.062, 0.93, -0.03], [0, side * 0.35, 0]);
    rod([side * 0.03, 0.89, -0.03], [side * 0.23, 0.9, -0.03], 0.008, common.gold, g);
    rod([side * 0.23, 0.9, -0.03], [side * 0.23, 0.74, -0.03], 0.004, common.gold, g);
    for (let i = 0; i < 3; i++) ball(0.014, i === 2 ? outfit.sash : common.gold, g, [side * 0.23, 0.85 - i * 0.055, -0.03], undefined, 8);
  }
};

export const twins: Style = (g, outfit) => {
  scalp(g, true, true);
  for (const side of [-1, 1]) {
    ball(0.09, common.dark, g, [side * 0.15, 0.83, -0.06], undefined, 14);
    mesh(new TorusGeometry(0.06, 0.014, 6, 14), outfit.sash, g, [side * 0.122, 0.795, -0.055], [FLAT, -side * 0.72, 0]);
    tube([[side * 0.17, 0.78, -0.09], [side * 0.225, 0.66, -0.13], [side * 0.215, 0.52, -0.14]], 0.012, outfit.sash, g);
    ball(0.02, common.gold, g, [side * 0.15, 0.922, -0.06], undefined, 8);
  }
};
