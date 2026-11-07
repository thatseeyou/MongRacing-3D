import {
  CapsuleGeometry, Color, CylinderGeometry, Group, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial,
  Quaternion, SphereGeometry, TorusGeometry, Vector3, type BufferGeometry, type Material, type Object3D,
} from 'three';
import { hdr } from '../materials';

export type Vec = [number, number, number];
export type Wheel = { pivot: Object3D; radius: number };

export const RACER_COLORS = ['#ff5a5f', '#3d8bff', '#ffc531', '#b26bff', '#2fd4a7', '#ff8a3d', '#ff5fb0', '#9aa7b8'];

export const common = {
  tire: new MeshStandardMaterial({ color: '#1f1b26', roughness: 0.85 }),
  metal: new MeshStandardMaterial({ color: '#d4d6e2', metalness: 0.9, roughness: 0.22 }),
  wood: new MeshStandardMaterial({ color: '#8a5a36', roughness: 0.7 }),
  gold: new MeshStandardMaterial({ color: '#ffd166', metalness: 0.85, roughness: 0.28, emissive: new Color('#5a3a00') }),
  skin: new MeshStandardMaterial({ color: '#ffd9bf', roughness: 0.6 }),
  dark: new MeshStandardMaterial({ color: '#2b2233', roughness: 0.6 }),
  ivory: new MeshStandardMaterial({ color: '#f6efe4', roughness: 0.55 }),
  glass: new MeshStandardMaterial({ color: '#8fd3ff', roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.4 }),
  headlight: new MeshBasicMaterial({ color: hdr('#fff3c4', 4) }),
  taillight: new MeshBasicMaterial({ color: hdr('#ff3355', 3) }),
};

export type Paint = { body: Material; neon: Material };
export const paint = (color: string): Paint => ({
  body: new MeshPhysicalMaterial({ color, roughness: 0.32, metalness: 0.15, clearcoat: 0.9, clearcoatRoughness: 0.12 }),
  neon: new MeshBasicMaterial({ color: hdr(color, 2.6) }),
});

export function mesh(geometry: BufferGeometry, material: Material, parent: Object3D, at: Vec = [0, 0, 0], rot: Vec = [0, 0, 0], scale?: Vec): Mesh {
  const m = new Mesh(geometry, material);
  m.position.set(...at); m.rotation.set(...rot);
  if (scale) m.scale.set(...scale);
  m.castShadow = true;
  parent.add(m);
  return m;
}

const Y = new Vector3(0, 1, 0);
export function rod(from: Vec, to: Vec, radius: number, material: Material, parent: Object3D): Mesh {
  const a = new Vector3(...from), b = new Vector3(...to), dir = b.clone().sub(a);
  const m = mesh(new CylinderGeometry(radius, radius, dir.length(), 8), material, parent);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.copy(new Quaternion().setFromUnitVectors(Y, dir.normalize()));
  return m;
}

export function wheel(parent: Object3D, at: Vec, radius: number, kind: 'disc' | 'ring', rim: Material = common.metal): Wheel {
  const pivot = new Group();
  pivot.position.set(...at);
  parent.add(pivot);
  if (kind === 'disc') {
    mesh(new CylinderGeometry(radius, radius, radius * 0.7, 18), common.tire, pivot, [0, 0, 0], [0, 0, Math.PI / 2]);
    mesh(new CylinderGeometry(radius * 0.55, radius * 0.55, radius * 0.72, 10), rim, pivot, [0, 0, 0], [0, 0, Math.PI / 2]);
  } else {
    mesh(new TorusGeometry(radius, radius * 0.13, 8, 28), common.tire, pivot, [0, 0, 0], [0, Math.PI / 2, 0]);
    for (let i = 0; i < 3; i++) mesh(new CylinderGeometry(0.012, 0.012, radius * 2, 4), rim, pivot, [0, 0, 0], [i * Math.PI / 3, 0, 0]);
  }
  return { pivot, radius };
}

export function rider(p: Paint, parent: Object3D, at: Vec, lean: number, standing = false): Group {
  const g = new Group();
  g.position.set(...at); g.rotation.x = lean;
  parent.add(g);
  mesh(new CapsuleGeometry(0.16, 0.3, 4, 10), p.body, g, [0, 0.26, 0]);
  mesh(new SphereGeometry(0.19, 16, 12), common.skin, g, [0, 0.66, 0.02]);
  mesh(new SphereGeometry(0.2, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), common.dark, g, [0, 0.69, -0.01]);
  mesh(new SphereGeometry(0.035, 8, 6), common.dark, g, [0.07, 0.67, 0.19]);
  mesh(new SphereGeometry(0.035, 8, 6), common.dark, g, [-0.07, 0.67, 0.19]);
  mesh(new CapsuleGeometry(0.05, 0.28, 3, 6), p.body, g, [0.2, 0.34, 0.14], [1.2, 0, -0.2]);
  mesh(new CapsuleGeometry(0.05, 0.28, 3, 6), p.body, g, [-0.2, 0.34, 0.14], [1.2, 0, 0.2]);
  mesh(new CapsuleGeometry(0.06, 0.12, 3, 8), p.neon, g, [0, 0.47, -0.05], [Math.PI / 2, 0, 0], [1.6, 1, 1]);
  for (const x of [0.08, -0.08]) mesh(new CapsuleGeometry(0.065, standing ? 0.38 : 0.26, 3, 6), common.dark, g, [x, standing ? -0.22 : -0.08, standing ? 0 : 0.14], [standing ? 0 : 1.3, 0, 0]);
  return g;
}
