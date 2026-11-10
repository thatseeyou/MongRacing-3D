import { InstancedMesh, Matrix4, Mesh, Quaternion, Vector3, type BufferGeometry, type Object3D } from 'three';
import { merge, part } from '../geometry';
import { sceneryMaterial } from '../materials';
import type { CourseSpace } from '../space';
import { WATER_Y } from './lake';
import { block, drum, lathe, limb, type Pt } from './solids';
import { sweep, type Column } from './sweep';

type Section = CourseSpace['course']['config']['sections'][number];
const RED = '#b8342c', STONE = '#a7a2ad', UP = new Vector3(0, 1, 0);
const yawMatrix = (at: Vector3, yaw: number) => new Matrix4().compose(at, new Quaternion().setFromAxisAngle(UP, yaw), new Vector3(1, 1, 1));

// One pair of legs in road-local space: y=0 is the road surface, the water lies `drop` below.
function pier(span: number, drop: number, detailed: boolean): BufferGeometry {
  const parts: BufferGeometry[] = [], x = span / 2;
  const shaft: Pt[] = [[0.6, -drop], [0.55, -drop * 0.6], [0.47, -4], [0.45, -1.5]];
  const footing: Pt[] = [[1.15, -drop - 0.5], [1.15, -drop + 0.5], [0.88, -drop + 0.7], [0.88, -drop + 1.3], [0.6, -drop + 1.6]];
  for (const side of [-1, 1]) {
    const leg = [part(lathe(shaft, 10), RED)];
    if (detailed) {
      leg.push(part(lathe(footing, 8), STONE));
      for (let y = -5; y > -drop + 2; y -= 3) leg.push(drum(0.58, 0.6, 0.16, '#e8b84a', [0, y, 0], 10));
    }
    parts.push(...leg.map(g => g.translate(side * x, 0, 0)));
  }
  if (!detailed) return merge(parts);
  const low = Math.max(-drop + 3, -9.5);
  parts.push(block([span, 0.4, 0.5], RED, [0, -5.6, 0]), block([span, 0.4, 0.5], RED, [0, low, 0]));
  for (const side of [-1, 1]) parts.push(limb(new Vector3(side * x, low, 0), new Vector3(-side * x, -5.6, 0), 0.12, 0.12, '#8a2a25', 5));
  return merge(parts);
}

function piers(space: CourseSpace, { startS, endS }: Section, detailed: boolean): Mesh {
  const parts: BufferGeometry[] = [];
  for (let s = startS + 60; s <= endS - 40; s += 30) {
    const geometry = pier(space.widthAt(s) - 2.8, space.elevationAt(s) - WATER_Y, detailed);
    parts.push(geometry.applyMatrix4(yawMatrix(space.coursePoint(s, 0), space.yawAt(s))));
  }
  const mesh = new Mesh(merge(parts), sceneryMaterial);
  mesh.castShadow = true;
  return mesh;
}

const BUD: Pt[] = [[0.05, 0.95], [0.11, 1.02], [0.1, 1.1], [0.04, 1.18], [0, 1.2]];
const postGeometry = () => merge([block([0.14, 0.95, 0.14], RED, [0, 0.475, 0]), block([0.2, 0.06, 0.2], '#e8b84a', [0, 0.95, 0]), part(lathe(BUD, 6), '#e8b84a')]);

// Closed box section; the corner order keeps faces outward for either side of the road.
function rail(space: CourseSpace, d: (s: number) => number, lift: number, from: number, to: number): Mesh {
  const corner = (dx: number, dy: number, u: number): Column => ({ d: s => d(s) + dx, lift: lift + dy, u });
  const columns = [corner(0.035, 0.04, 0), corner(-0.035, 0.04, 0.25), corner(-0.035, -0.04, 0.5), corner(0.035, -0.04, 0.75), corner(0.035, 0.04, 1)];
  return new Mesh(sweep(space, columns, from, to, 2, 4, () => [0.48, 0.035, 0.025]), sceneryMaterial);
}

function railings(space: CourseSpace, { startS, endS }: Section): Object3D[] {
  // The run ends on a post so the open rail ends are never exposed.
  const from = startS + 20, to = from + Math.floor((endS - 40 - startS) / 4) * 4, matrices: Matrix4[] = [], rails: Mesh[] = [];
  for (const side of [-1, 1]) {
    const d = (s: number) => side * (space.widthAt(s) / 2 + 0.035);
    for (let s = from; s <= to; s += 4) matrices.push(yawMatrix(space.coursePoint(s, d(s), 0.3), space.yawAt(s)));
    rails.push(rail(space, d, 1.12, from, to), rail(space, d, 0.72, from, to));
  }
  const posts = new InstancedMesh(postGeometry(), sceneryMaterial, matrices.length);
  matrices.forEach((m, i) => posts.setMatrixAt(i, m));
  posts.castShadow = true;
  posts.computeBoundingSphere();
  return [posts, ...rails];
}

export function bridge(space: CourseSpace, section: Section, detailed: boolean): Object3D[] {
  return [piers(space, section, detailed), ...(detailed ? railings(space, section) : [])];
}
