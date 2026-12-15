import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial } from 'three';
import { seeded } from '../math';
import type { RealisticAssets } from '../realistic-assets';
import type { CourseSpace } from '../space';
import type { Theme } from '../theme';
import { sweep, type Column } from './sweep';
import { ROAD_RUNOFF } from './track';
import { roadside } from './scenery';

const from = -ROAD_RUNOFF.before;

function road(space: CourseSpace, assets: RealisticAssets) {
  const id = space.course.config.courseId;
  const tile = id === 'moon-lake' ? 4 : 3;
  const columns = Array.from({ length: 49 }, (_, i) => {
    const across = 1 - i / 24;
    return { d: (s: number) => across * space.widthAt(s) / 2, lift: 0, u: across * 6 / tile };
  });
  const geometry = sweep(space, columns, from, space.length + ROAD_RUNOFF.after, 2, tile);
  const light: number[] = [], uv = geometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) {
    const x = uv.getX(i) * tile, s = uv.getY(i) * tile;
    const offset = x + Math.sin(s * 0.12) * 0.09 + Math.cos(s * 0.061) * 0.18;
    const rut = Math.pow(Math.abs(Math.sin(offset * 2.1)), 10);
    const wear = id === 'moon-lake' ? 1 : 1 - rut * (0.18 + Math.sin(s * 0.36 + x) * 0.08);
    const shade = wear * (1 - 0.5 * Math.pow(Math.abs(x / 6), 8));
    light.push(shade, shade, shade);
  }
  geometry.setAttribute('color', new Float32BufferAttribute(light, 3));
  const material = new MeshStandardMaterial({ vertexColors: true, ...assets.roads[id], roughness: 0.88, color: id === 'moon-lake' ? '#c1d7f2' : '#ffffff' });
  material.normalScale.setScalar(id === 'bamboo-pass' ? 0.52 : 0.9);
  const mesh = new Mesh(geometry, material);
  mesh.receiveShadow = true;
  return mesh;
}

function verge(space: CourseSpace, side: number, material: MeshStandardMaterial) {
  const profile = [[-0.04, -0.015], [0.12, 0.04], [0.45, 0.05], [2, 0], [6, -0.18], [10, -0.65], [16, -3.5], [26, -12]] as const;
  const columns: Column[] = profile.map(([offset, lift]) => ({
    d: s => side * (space.widthAt(s) / 2 + offset), u: offset / 3,
    lift: s => lift + (offset > 1 ? Math.sin(s * 0.27 + offset) * 0.11 + Math.cos(s * 0.07) * 0.14 : 0),
  }));
  const geometry = sweep(space, side > 0 ? columns.reverse() : columns, from, space.length + ROAD_RUNOFF.after, 2, 3);
  const turf = new Mesh(geometry, material);
  turf.receiveShadow = true;
  return turf;
}

function grassClump() {
  const random = seeded(805), positions: number[] = [], colors: number[] = [];
  const dark = new Color('#383c14'), light = new Color('#bec468');
  for (let i = 0; i < 72; i++) {
    const x = random() - 0.5, z = random() * 1.8 - 0.9, angle = random() * Math.PI;
    const w = 0.009 + 0.02 * random(), dx = Math.cos(angle) * w, dz = Math.sin(angle) * w;
    positions.push(x - dx, 0, z - dz, x + dx, 0, z + dz, x + x * 0.35, 0.12 + random() * 0.32, z + random() * 0.16);
    colors.push(...dark, ...dark, ...light);
  }
  const blades = new BufferGeometry();
  blades.setAttribute('position', new Float32BufferAttribute(positions, 3));
  blades.setAttribute('color', new Float32BufferAttribute(colors, 3));
  blades.computeVertexNormals();
  return blades;
}

export function valley(space: CourseSpace, theme: Theme, low: boolean, assets: RealisticAssets) {
  const group = new Group();
  const turf = new MeshStandardMaterial({ map: assets.ground, color: '#a4b673', roughness: 1 });
  group.add(road(space, assets), verge(space, -1, turf), verge(space, 1, turf));
  const blades = low ? null : { geometry: grassClump(), material: new MeshStandardMaterial({ side: DoubleSide, vertexColors: true }) };
  const scenery = roadside(space, theme, low, assets, blades);
  group.add(scenery.group);
  return { group, update: scenery.update };
}
