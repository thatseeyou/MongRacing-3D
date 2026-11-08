import {
  Color, CylinderGeometry, Group, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial,
  Quaternion, TorusGeometry, Vector3, type BufferGeometry, type Material, type Object3D,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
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

export function batchRigidParts(parent: Group) {
  const batches = new Map<Material, Mesh[]>();
  for (const child of parent.children) {
    if (!(child instanceof Mesh) || Array.isArray(child.material) || child.material.transparent) continue;
    const batch = batches.get(child.material) ?? [];
    batch.push(child);
    batches.set(child.material, batch);
  }
  for (const [material, parts] of batches) {
    if (parts.length < 2) continue;
    const geometries = parts.map(part => {
      part.updateMatrix();
      const geometry = part.geometry.index ? part.geometry.toNonIndexed() : part.geometry;
      return geometry.applyMatrix4(part.matrix);
    });
    const combined = mergeGeometries(geometries);
    if (!combined) throw new Error('incompatible rigid vehicle parts');
    mesh(combined, material, parent);
    parts.forEach(part => { parent.remove(part); part.geometry.dispose(); });
    geometries.forEach((geometry, i) => { if (geometry !== parts[i]!.geometry) geometry.dispose(); });
  }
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
