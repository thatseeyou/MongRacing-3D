import { CylinderGeometry, Group, MeshStandardMaterial, SphereGeometry } from 'three';
import type { CharacterId } from '@mong-racing/shared';
import { characters } from '../../characters';
import { common, mesh, rod, type Vec } from './rig-parts';

const silk = (color: string) => new MeshStandardMaterial({ color, roughness: 0.72 });
export function wardrobe(id: CharacterId) {
  const { top, hem, sash } = characters[id];
  return { top: silk(top), hem: silk(hem), sash: silk(sash) };
}
type Outfit = ReturnType<typeof wardrobe>;

function headdress(id: CharacterId, outfit: Outfit, g: Group) {
  const hair = characters[id].hair;
  const bun = (at: Vec, size: number) => mesh(new SphereGeometry(size, 12, 9), common.dark, g, at);
  if (hair === 'gat' || hair === 'plume' || hair === 'cap') {
    if (hair !== 'cap') mesh(new CylinderGeometry(0.31, 0.32, 0.02, 24), common.dark, g, [0, 0.79, 0]);
    mesh(new CylinderGeometry(0.11, 0.16, 0.19, hair === 'cap' ? 4 : 20), common.dark, g, [0, 0.87, 0]);
    if (hair === 'plume') mesh(new SphereGeometry(0.065), outfit.sash, g, [0.05, 0.98, -0.07], [-0.65, 0, -0.25], [0.65, 1.8, 0.6]);
  } else if (hair === 'twins') {
    for (const side of [-1, 1]) bun([side * 0.15, 0.82, -0.06], 0.09);
  } else if (hair === 'braid' || hair === 'ribbon') {
    for (let i = 0; i < 4; i++) bun([0, 0.69 - i * 0.085, -0.15], 0.084 - i * 0.011);
    mesh(new CylinderGeometry(0.045, 0.065, 0.13, 5), outfit.sash, g, [0, 0.37, -0.16]);
    if (hair === 'ribbon') for (const side of [-1, 1])
      mesh(new SphereGeometry(0.065), outfit.sash, g, [side * 0.056, 0.45, -0.19], [0, 0, side * 0.4], [1, 0.6, 0.45]);
  } else {
    const high = hair !== 'pin';
    bun([0, high ? 0.86 : 0.68, high ? -0.03 : -0.17], 0.105);
    if (hair === 'band') mesh(new CylinderGeometry(0.198, 0.2, 0.045, 20), outfit.sash, g, [0, 0.74, 0]);
    if (hair === 'pin' || hair === 'crown') {
      const y = high ? 0.89 : 0.70, z = high ? -0.03 : -0.18;
      rod([-0.17, y, z], [0.15, y + 0.04, z], 0.014, common.gold, g);
      mesh(new SphereGeometry(0.042), common.gold, g, [0.15, y + 0.04, z]);
    }
  }
}

export function robe(id: CharacterId, outfit: Outfit, g: Group) {
  const { cut } = characters[id], skirt = cut === 'skirt';
  const waist = skirt ? 0.33 : 0.22, bottom = cut === 'tunic' ? 0.01 : -0.09;
  mesh(new CylinderGeometry(0.155, skirt ? 0.28 : 0.21, waist - bottom, 16), outfit.hem, g,
    [0, (waist + bottom) / 2, 0], [0, 0, 0], [1, 1, 0.88]);
  rod([-0.09, 0.50, 0.09], [0.095, 0.32, 0.128], 0.022, common.ivory, g);
  rod([0.09, 0.50, 0.09], [0, 0.42, 0.145], 0.022, common.ivory, g);
  mesh(new CylinderGeometry(0.164, 0.168, 0.056, 16), outfit.sash, g, [0, waist, 0]);
  rod([0.10, waist, 0.12], [0.14, waist - 0.16, 0.15], 0.022, outfit.sash, g);
  headdress(id, outfit, g);
}
