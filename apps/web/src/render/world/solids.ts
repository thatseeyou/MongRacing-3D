import {
  BoxGeometry, CatmullRomCurve3, Color, CylinderGeometry, IcosahedronGeometry, LatheGeometry, Quaternion, TubeGeometry, Vector2, Vector3,
  type BufferGeometry,
} from 'three';
import { jitter, part } from '../geometry';

export type Pt = [number, number];
export type Vec = [number, number, number];
const UP = new Vector3(0, 1, 0);

// Profiles are [radius, y] walked counter-clockwise (out along the bottom, up, in along the top); the reverse turns faces inward.
export const lathe = (profile: Pt[], segments = 8) => new LatheGeometry(profile.map(([r, y]) => new Vector2(r, y)), segments);

export const block = (size: Vec, color: string, at: Vec, rot?: Vec) => part(new BoxGeometry(...size), color, { at, rot });

export const drum = (top: number, bottom: number, height: number, color: string, at: Vec, radial = 6, rot?: Vec) =>
  part(new CylinderGeometry(top, bottom, height, radial), color, { at, rot });

export function limb(from: Vector3, to: Vector3, base: number, tip: number, color: string, radial = 6): BufferGeometry {
  const direction = to.clone().sub(from);
  const geometry = new CylinderGeometry(tip, base, direction.length(), radial);
  geometry.applyQuaternion(new Quaternion().setFromUnitVectors(UP, direction.normalize()));
  return part(geometry, color, { at: from.clone().lerp(to, 0.5).toArray() });
}

// Ends stay open, so bury both in a neighbouring part.
export const tube = (points: Vec[], radius: number, radial = 4, steps = points.length * 2) =>
  new TubeGeometry(new CatmullRomCurve3(points.map(p => new Vector3(...p)), false, 'centripetal'), steps, radius, radial);

export const rock = (radius: number, random: () => number, detail = 0) => jitter(new IcosahedronGeometry(radius, detail), radius * 0.45, random);

// Colors whole triangles so bands stay crisp instead of blending across a face.
export function paintFaces(geometry: BufferGeometry, pick: (x: number, y: number, z: number) => Color): BufferGeometry {
  const pos = geometry.getAttribute('position'), colors = geometry.getAttribute('color');
  for (let i = 0; i < pos.count; i += 3) {
    const c = pick((pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3, (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3, (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3);
    for (let k = 0; k < 3; k++) colors.setXYZ(i + k, c.r, c.g, c.b);
  }
  return geometry;
}

export const placed = (geometry: BufferGeometry, at: Vec, scale = 1, yaw = 0) =>
  geometry.scale(scale, scale, scale).rotateY(yaw).translate(...at);
