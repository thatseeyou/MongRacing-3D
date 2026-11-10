import { Color, Group, InstancedMesh, Matrix4, MeshStandardMaterial, Quaternion, Vector3, type BufferGeometry, type Material } from 'three';
import { seeded } from '../math';
import type { CourseSpace } from '../space';
import type { Palette, Theme } from '../theme';
import { glowMaterial, sceneryMaterial } from '../materials';
import { bambooGrove } from './props/bamboo';
import { broadleafTree } from './props/broadleaf';
import { cloudPuff } from './props/cloud';
import { house } from './props/house';
import { island } from './props/island';
import { lanternPost } from './props/lantern';
import type { PropModel } from './props/model';
import { pavilion } from './props/pavilion';

const BIOMES: Record<string, [string, number][]> = {
  village: [['house', 3], ['lantern', 2], ['blossom0', 1]],
  'flower-bridge': [['blossom0', 2], ['blossom1', 2], ['blossom2', 1], ['lantern', 1]],
  bamboo: [['bamboo0', 2], ['bamboo1', 2], ['bamboo2', 2], ['lantern', 1]],
  'cloud-garden': [['golden0', 2], ['golden1', 2], ['pavilion', 1], ['lantern', 1]],
  'maple-pass': [['maple0', 2], ['maple1', 2], ['maple2', 1], ['bamboo0', 1], ['pavilion', 1]],
  'moonlit-lake': [['lantern', 3], ['pavilion', 2], ['blossom1', 1], ['house', 1]],
};

const MODELS: Record<string, (detailed: boolean) => PropModel> = {
  house, lantern: lanternPost, pavilion,
};
for (let i = 0; i < 3; i++) {
  MODELS[`blossom${i}`] = detailed => broadleafTree('cherry', 11 + i, detailed);
  MODELS[`bamboo${i}`] = detailed => bambooGrove(31 + i, detailed);
  MODELS[`golden${i}`] = detailed => broadleafTree('golden', 51 + i, detailed);
  MODELS[`maple${i}`] = detailed => broadleafTree('maple', 61 + i, detailed);
  MODELS[`island${i}`] = detailed => island(71 + i, detailed);
}

const up = new Vector3(0, 1, 0);
const transform = (at: Vector3, yaw: number, scale: number | Vector3) =>
  new Matrix4().compose(at, new Quaternion().setFromAxisAngle(up, yaw), typeof scale === 'number' ? new Vector3(scale, scale, scale) : scale);

function pick(kinds: [string, number][], random: () => number): string {
  let roll = random() * kinds.reduce((sum, [, w]) => sum + w, 0);
  for (const [kind, weight] of kinds) if ((roll -= weight) <= 0) return kind;
  return kinds[0]![0];
}

function populate(space: CourseSpace, theme: Theme, random: () => number, density: number, add: (kind: string, m: Matrix4) => void) {
  for (let s = -70; s < space.length + 160; s += (16 + random() * 18) / density) for (const side of [-1, 1]) {
    if (random() < 0.15) continue;
    const r = 3.5 + random() * 4, offset = space.widthAt(s) / 2 + 2.5 + r + random() * (random() < 0.3 ? 60 : 14);
    const center = space.coursePoint(s, side * offset, -(1.2 + random() * 4));
    if (space.nearRoad(center, 6.5 + r)) continue;
    add(`island${Math.floor(random() * 3)}`, transform(center, random() * 6.3, new Vector3(r, r * (0.8 + random() * 0.5), r)));
    const biome = BIOMES[theme.sectionAt(s)]!;
    for (let k = 0, n = 1 + Math.floor(random() * (r > 5.5 ? 3 : 2)); k < n; k++) {
      const angle = random() * Math.PI * 2, distance = random() * r * 0.55;
      const at = center.clone().add(new Vector3(Math.cos(angle) * distance, 0, Math.sin(angle) * distance));
      add(pick(biome, random), transform(at, random() * 6.3, 0.8 + random() * 0.45));
    }
  }
}

function roadsideLanterns(space: CourseSpace, add: (kind: string, m: Matrix4) => void) {
  for (let s = 6, i = 0; s < space.length; s += 20, i++) {
    const side = i % 2 ? 1 : -1;
    add('lantern', transform(space.coursePoint(s, side * (space.widthAt(s) / 2 + 0.45), -0.25), space.yawAt(s) + (side > 0 ? 0 : Math.PI), 1));
  }
}

function cloudPuffs(space: CourseSpace, random: () => number, count: number, detailed: boolean, material: Material): InstancedMesh[] {
  return [0, 1, 2].map(variant => {
    const matrices: Matrix4[] = [];
    while (matrices.length < Math.ceil(count / 3)) {
      const s = -100 + random() * (space.length + 300), side = random() < 0.5 ? -1 : 1;
      const at = space.coursePoint(s, side * (14 + random() * 150), -(8 + random() * 24)), scale = 1.6 + random() * 4.5;
      if (!space.nearRoad(at, 8 + scale * 2)) matrices.push(transform(at, random() * 6.3, scale));
    }
    return instanced(cloudPuff(90 + variant, detailed), material, matrices, false);
  });
}

function instanced(geometry: BufferGeometry, material: Material, matrices: Matrix4[], shadows: boolean): InstancedMesh {
  const mesh = new InstancedMesh(geometry, material, matrices.length);
  matrices.forEach((m, i) => mesh.setMatrixAt(i, m));
  mesh.castShadow = mesh.receiveShadow = shadows;
  mesh.computeBoundingSphere();
  return mesh;
}

export class Scenery {
  readonly group = new Group();
  private cloudMaterial = new MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1, emissive: new Color('#ffffff'), emissiveIntensity: 0.3 });

  constructor(low: boolean, space: CourseSpace, theme: Theme) {
    const random = seeded(101), placed = new Map<string, Matrix4[]>();
    const add = (kind: string, m: Matrix4) => { if (!placed.has(kind)) placed.set(kind, []); placed.get(kind)!.push(m); };
    populate(space, theme, random, low ? 0.55 : 1, add);
    roadsideLanterns(space, add);
    for (const [kind, matrices] of placed) {
      const model = MODELS[kind]!(!low);
      this.group.add(instanced(model.body, sceneryMaterial, matrices, !low));
      if (model.glow) this.group.add(instanced(model.glow, glowMaterial, matrices, false));
    }
    this.group.add(...cloudPuffs(space, random, low ? 90 : 180, !low, this.cloudMaterial));
  }

  update(palette: Palette) { this.cloudMaterial.emissive.copy(palette.cloud).multiplyScalar(0.35); }
}
