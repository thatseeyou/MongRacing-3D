import { Group, Mesh, MeshStandardMaterial } from 'three';
import type { CourseSpace } from '../space';
import { curbMaterial, roadMaterial, ROAD_TILE_M } from './road-texture';
import { sweep, type Column } from './sweep';

const FROM = -90, PAST_FINISH = 180, STEP = 2;
const neg = (f: (s: number) => number) => (s: number) => -f(s);

function road(space: CourseSpace, half: (offset?: number) => (s: number) => number): Mesh {
  const material = roadMaterial(space.course.config.courseId);
  const columns: Column[] = [{ d: half(), lift: 0, u: 1 }, { d: neg(half()), lift: 0, u: 0 }];
  const mesh = new Mesh(sweep(space, columns, FROM, space.length + PAST_FINISH, STEP, ROAD_TILE_M), material);
  mesh.receiveShadow = true;
  return mesh;
}

function skirt(space: CourseSpace, half: (offset?: number) => (s: number) => number): Mesh {
  const columns: Column[] = [
    { d: neg(half()), lift: 0, u: 0 }, { d: neg(half(0.25)), lift: -1.1, u: 0.2 }, { d: neg(half(-1.6)), lift: -3.4, u: 0.4 },
    { d: half(-1.6), lift: -3.4, u: 0.6 }, { d: half(0.25), lift: -1.1, u: 0.8 }, { d: half(), lift: 0, u: 1 },
  ];
  const material = new MeshStandardMaterial({ color: '#7a5f8c', roughness: 0.9, flatShading: true });
  return new Mesh(sweep(space, columns, FROM, space.length + PAST_FINISH, STEP * 2, 8), material);
}

function curbs(space: CourseSpace, half: (offset?: number) => (s: number) => number): Mesh[] {
  const material = curbMaterial(space.course.config.courseId);
  const left: Column[] = [{ d: neg(half(-0.05)), lift: 0, u: 0 }, { d: neg(half(-0.05)), lift: 0.3, u: 0.3 }, { d: neg(half(0.12)), lift: 0.3, u: 0.6 }, { d: neg(half(0.12)), lift: -0.2, u: 1 }];
  const right: Column[] = [{ d: half(0.12), lift: -0.2, u: 0 }, { d: half(0.12), lift: 0.3, u: 0.4 }, { d: half(-0.05), lift: 0.3, u: 0.7 }, { d: half(-0.05), lift: 0, u: 1 }];
  return [left, right].map(columns => new Mesh(sweep(space, columns, FROM, space.length + PAST_FINISH, STEP, 1.6), material));
}

export class Track {
  readonly group = new Group();

  constructor(space: CourseSpace) {
    const half = (offset = 0) => (s: number) => space.widthAt(s) / 2 + offset;
    this.group.add(road(space, half), skirt(space, half), ...curbs(space, half));
  }
}
