import {
  BoxGeometry, CatmullRomCurve3, CylinderGeometry, ExtrudeGeometry, LatheGeometry, Shape, SphereGeometry, SplineCurve, TubeGeometry,
  Vector2, Vector3, type BufferGeometry, type Material, type Mesh, type Object3D,
} from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mesh, type Vec } from './rig-parts';

export type Pt = [number, number];

// Profiles are [radius, y] listed bottom to top; the reverse order turns the faces inward.
export function lathe(profile: Pt[], segments = 20, smooth = true): LatheGeometry {
  const pts = profile.map(([r, y]) => new Vector2(r, y));
  const curve = smooth ? new SplineCurve(pts).getPoints(profile.length * 2) : pts;
  curve.forEach(p => { p.x = Math.max(0, p.x); });
  return new LatheGeometry(curve, segments);
}

export function pleated(profile: Pt[], folds: number, depth: number, segments = folds * 3): BufferGeometry {
  const geometry = lathe(profile, segments), pos = geometry.getAttribute('position'), normal = geometry.getAttribute('normal');
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox!;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), fall = (max.y - pos.getY(i)) / (max.y - min.y);
    const k = 1 + depth * fall * Math.sin(Math.atan2(z, x) * folds);
    pos.setXYZ(i, x * k, pos.getY(i), z * k);
  }
  geometry.computeVertexNormals();
  // The lathe seam duplicates its first column, so each copy only sees half of its neighbours.
  const rows = pos.count / (segments + 1), last = segments * rows, a = new Vector3(), b = new Vector3();
  for (let j = 0; j < rows; j++) {
    a.fromBufferAttribute(normal, j).add(b.fromBufferAttribute(normal, last + j)).normalize();
    normal.setXYZ(j, a.x, a.y, a.z); normal.setXYZ(last + j, a.x, a.y, a.z);
  }
  return geometry;
}

export const box = (w: number, h: number, d: number) => new BoxGeometry(w, h, d);
export const panel = (w: number, h: number, d: number, radius = 0.06) => new RoundedBoxGeometry(w, h, d, 2, radius);

// Smooth lathe normals smear across the corners of a low-sided solid such as a 4-sided roof.
export function faceted(geometry: BufferGeometry): BufferGeometry {
  const flat = geometry.toNonIndexed();
  flat.computeVertexNormals();
  return flat;
}

// Side outline as [z, y], extruded across X with rounded edges.
export function slab(outline: Pt[], width: number, bevel = 0.03, smooth = false): BufferGeometry {
  const loop = smooth
    ? new CatmullRomCurve3(outline.map(([z, y]) => new Vector3(z, y, 0)), true, 'centripetal').getPoints(outline.length * 3).slice(0, -1)
    : outline.map(([z, y]) => new Vector3(z, y, 0));
  const shape = new Shape(loop.map(p => new Vector2(p.x, p.y))), depth = width - bevel * 2;
  const solid = new ExtrudeGeometry(shape, { depth, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2 });
  // ExtrudeGeometry is flat-shaded; smooth everything gentler than a real corner.
  return toCreasedNormals(solid, 0.7).translate(0, 0, -depth / 2).rotateY(-Math.PI / 2);
}

// Arch band in the Z-Y plane (a fender or hoop), extruded across X.
export function arch(inner: number, outer: number, from: number, to: number, width: number, bevel = 0.015): BufferGeometry {
  const steps = 10, ring = (r: number, flip: boolean): Pt[] => Array.from({ length: steps + 1 }, (_, i) => {
    const a = from + (to - from) * (flip ? steps - i : i) / steps;
    return [Math.cos(a) * r, Math.sin(a) * r] as Pt;
  });
  return slab([...ring(outer, false), ...ring(inner, true)], width, bevel);
}

export const ball = (radius: number, material: Material, parent: Object3D, at: Vec, scale?: Vec, detail = 10) =>
  mesh(new SphereGeometry(radius, detail, Math.max(4, Math.round(detail * 0.7))), material, parent, at, [0, 0, 0], scale);

export function tube(points: Vec[], radius: number, material: Material, parent: Object3D, closed = false, radial = 6): Mesh {
  const curve = new CatmullRomCurve3(points.map(p => new Vector3(...p)), closed, 'centripetal');
  // TubeGeometry leaves its ends open, and single-sided materials would show a hole there.
  if (!closed) for (const end of [points[0]!, points[points.length - 1]!]) ball(radius, material, parent, end, undefined, 6);
  return mesh(new TubeGeometry(curve, points.length * 3, radius, radial, closed), material, parent);
}

const UP = new Vector3(0, 1, 0);
// Tapered segment with a ball joint at its start so chained limbs bend without gaps.
export function taper(from: Vec, to: Vec, r0: number, r1: number, material: Material, parent: Object3D, radial = 8): Mesh {
  const a = new Vector3(...from), dir = new Vector3(...to).sub(a);
  const m = mesh(new CylinderGeometry(r1, r0, dir.length(), radial), material, parent);
  m.position.copy(a).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(UP, dir.normalize());
  mesh(new SphereGeometry(r0, radial, 5), material, parent, from);
  return m;
}
