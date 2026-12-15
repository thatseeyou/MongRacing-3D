import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, MeshStandardMaterial, Vector3 } from 'three';
import { merge } from '../../geometry';
import { seeded } from '../../math';
import type { RealisticAssets } from '../../realistic-assets';
import { limb } from '../solids';

type Leaves = { xyz: number[]; uv: number[]; rgb: number[]; indices: number[] };

function canopy(data: Leaves, center: Vector3, radius: number, count: number, random: () => number) {
  const shade = new Color('#495336'), sun = new Color('#fafecc');
  for (let i = 0; i < count; i++) {
    const yaw = random() * Math.PI * 2, y = random() * 2 - 1, reach = radius * Math.sqrt(1 - y * y) * Math.sqrt(random());
    const x = Math.cos(yaw), z = Math.sin(yaw);
    const tip = center.clone().add(new Vector3(reach * x, radius * y * 0.75, reach * z));
    const w = (0.12 + random() * 0.16) * radius;
    const u = new Vector3(-z, random() - 0.5, x).multiplyScalar(w);
    const v = new Vector3(x, random() * 2 - 1.2, z).multiplyScalar(w * 1.4);
    const color = shade.clone().lerp(sun, Math.max(0, (0.6 + y * 0.4) * (0.5 + random() * 0.5)));
    const k = data.xyz.length / 3;
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
      data.xyz.push(...tip.clone().addScaledVector(u, a).addScaledVector(v, b));
      data.uv.push(0.56 + a * 0.126, 0.8 + b * 0.193);
      data.rgb.push(...color);
    }
    data.indices.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
}

export function woodland(assets: RealisticAssets, low: boolean) {
  const random = seeded(225), bark = '#514439', top = new Vector3(0.34, 6, 0.1);
  const timber = [limb(new Vector3(), top, 0.27, 0.075, bark, 9)];
  const data: Leaves = { xyz: [], uv: [], rgb: [], indices: [] };
  for (let i = 0; i < 14; i++) {
    const a = i * 2.4, base = top.clone().multiplyScalar(0.27 + i * 0.05);
    const end = base.clone().add(new Vector3(Math.cos(a) * 2, 1.2 + random(), Math.sin(a) * 2).multiplyScalar(1.35 - i * 0.056));
    timber.push(limb(base, end, 0.09, 0.025, bark));
    canopy(data, end, 1.25, low ? 50 : 116, random);
  }
  const leaves = new BufferGeometry();
  leaves.setAttribute('position', new Float32BufferAttribute(data.xyz, 3));
  leaves.setAttribute('uv', new Float32BufferAttribute(data.uv, 2));
  leaves.setAttribute('color', new Float32BufferAttribute(data.rgb, 3));
  leaves.setIndex(data.indices);
  leaves.computeVertexNormals();
  const material = new MeshStandardMaterial({ map: assets.leaves, alphaMap: assets.mask, alphaTest: 0.45, side: DoubleSide, vertexColors: true });
  return { timber: merge(timber), leaves, material };
}
