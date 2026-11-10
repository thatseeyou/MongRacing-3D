import { ConeGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Quaternion, Vector3, type Material } from 'three';
import { jitter, merge } from '../geometry';
import { seeded } from '../math';
import type { CourseSpace } from '../space';
import { curbMaterial, roadMaterial, ROAD_TILE_M } from './road-texture';
import { sweep, type Column } from './sweep';

// The road is drawn beyond both ends of the course; anything that must stay off it needs this extent.
export const ROAD_RUNOFF = { before: 90, after: 180 };
const FROM = -ROAD_RUNOFF.before, PAST_FINISH = ROAD_RUNOFF.after, STEP = 2;
const neg = (f: (s: number) => number) => (s: number) => -f(s);

function road(space: CourseSpace, half: (offset?: number) => (s: number) => number): Mesh {
  const material = roadMaterial(space.course.config.courseId);
  const columns: Column[] = [{ d: half(), lift: 0, u: 1 }, { d: neg(half()), lift: 0, u: 0 }];
  const mesh = new Mesh(sweep(space, columns, FROM, space.length + PAST_FINISH, STEP, ROAD_TILE_M), material);
  mesh.receiveShadow = true;
  return mesh;
}

// Depth of the hanging rock varies along s so the underside is craggy instead of an extruded prism.
const crag = (phase: number, depth: number) => (s: number) => -depth * (1 + 0.28 * Math.sin(s / 7.3 + phase) + 0.2 * Math.sin(s / 2.9 + phase * 2.7));
const KEEL = crag(3.1, 3.9);

function skirt(space: CourseSpace, half: (offset?: number) => (s: number) => number, material: Material): Mesh {
  const columns: Column[] = [
    { d: neg(half()), lift: 0, u: 0 }, { d: neg(half(0.3)), lift: -0.7, u: 0.1 }, { d: neg(half(0.05)), lift: crag(0.4, 1.7), u: 0.2 },
    { d: neg(half(-1.5)), lift: crag(1.9, 2.9), u: 0.35 }, { d: () => 0, lift: KEEL, u: 0.5 }, { d: half(-1.5), lift: crag(4.4, 2.9), u: 0.65 },
    { d: half(0.05), lift: crag(5.6, 1.7), u: 0.8 }, { d: half(0.3), lift: -0.7, u: 0.9 }, { d: half(), lift: 0, u: 1 },
  ];
  return new Mesh(sweep(space, columns, FROM, space.length + PAST_FINISH, STEP, 8), material);
}

function stalactites(space: CourseSpace, material: Material): InstancedMesh {
  const random = seeded(63), up = new Vector3(0, 1, 0), matrices: Matrix4[] = [];
  const spike = (r: number, h: number, x: number, z: number) => jitter(new ConeGeometry(r, h, 6, 2).toNonIndexed(), r * 0.4, random).rotateX(Math.PI).translate(x, -h / 2, z);
  const cluster = merge([spike(0.55, 2.6, 0, 0), spike(0.36, 1.7, 0.6, 0.25), spike(0.3, 1.3, -0.45, -0.4), spike(0.22, 0.9, 0.1, 0.65)]);
  for (let s = FROM + 6; s < space.length + PAST_FINISH; s += 7 + random() * 6) {
    const scale = 0.7 + random() * 1.1, at = space.coursePoint(s, (random() - 0.5) * 2.4, KEEL(s) + 0.6);
    matrices.push(new Matrix4().compose(at, new Quaternion().setFromAxisAngle(up, random() * 6.3), new Vector3(scale, scale * (0.8 + random() * 0.6), scale)));
  }
  const mesh = new InstancedMesh(cluster, material, matrices.length);
  matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
  mesh.computeBoundingSphere();
  return mesh;
}

function curbs(space: CourseSpace, half: (offset?: number) => (s: number) => number): Mesh[] {
  const material = curbMaterial(space.course.config.courseId);
  // Inner face, chamfer, top, chamfer, outer face: listed from the road outward.
  const section = [[-0.05, 0, 0], [-0.05, 0.24, 0.24], [-0.01, 0.3, 0.3], [0.08, 0.3, 0.55], [0.12, 0.25, 0.62], [0.12, -0.2, 1]] as const;
  const left: Column[] = section.map(([offset, lift, u]) => ({ d: neg(half(offset)), lift, u }));
  const right: Column[] = section.map(([offset, lift, u]) => ({ d: half(offset), lift, u: 1 - u })).reverse();
  return [left, right].map(columns => new Mesh(sweep(space, columns, FROM, space.length + PAST_FINISH, STEP, 1.6), material));
}

export class Track {
  readonly group = new Group();

  constructor(space: CourseSpace) {
    const half = (offset = 0) => (s: number) => space.widthAt(s) / 2 + offset;
    const rock = new MeshStandardMaterial({ color: '#7a5f8c', roughness: 0.9, flatShading: true });
    this.group.add(road(space, half), skirt(space, half, rock), stalactites(space, rock), ...curbs(space, half));
  }
}
