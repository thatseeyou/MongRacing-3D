import type { Group, Material } from 'three';
import { common, mesh, rod, type Vec } from '../rig-parts';
import { faceted, lathe, tube, type Pt } from '../shapes';

// Curved four-sided roof: `profile` is [radius, y] from the underside centre out to the eave and up to the peak.
export function hipRoof(root: Group, tiles: Material, profile: Pt[], z: number, sx: number, sz: number) {
  mesh(faceted(lathe(profile, 4, false).rotateY(Math.PI / 4)), tiles, root, [0, 0, z], [0, 0, 0], [sx, 1, sz]);
  const k = Math.SQRT1_2, eave = profile[1]!;
  const corner = ([r, y]: Pt, x: number, depth: number, lift = 0.012): Vec => [x * r * k * sx, y + lift, z + depth * r * k * sz];
  for (const s of [-1, 1]) {
    rod(corner(eave, -1, s), corner(eave, 1, s), 0.02, common.gold, root);
    rod(corner(eave, s, -1), corner(eave, s, 1), 0.02, common.gold, root);
    for (const d of [-1, 1]) {
      const ridge = profile.filter((_, i) => i % 2 === 1).map((pt, i) => corner(pt, s, d, i ? 0.012 : 0.06));
      tube(ridge, 0.024, common.gold, root, false, 6);
    }
  }
}
