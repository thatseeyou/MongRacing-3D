import { IcosahedronGeometry, type BufferGeometry } from 'three';
import { jitter, merge, part } from '../../geometry';
import { seeded } from '../../math';
import type { Vec } from '../solids';

// Cumulus lobes get a squashed underside so the cluster reads as a cloud bank rather than a pile of balls.
function lobe(radius: number, detail: number, random: () => number, at: Vec): BufferGeometry {
  const geometry = jitter(new IcosahedronGeometry(radius, detail), radius * 0.35, random), pos = geometry.getAttribute('position');
  for (let i = 0; i < pos.count; i++) if (pos.getY(i) < -0.3 * radius) pos.setY(i, -0.3 * radius + (pos.getY(i) + 0.3 * radius) * 0.3);
  return part(geometry, '#ffffff', { at });
}

export function cloudPuff(seed: number, detailed: boolean): BufferGeometry {
  const random = seeded(seed), parts: BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) parts.push(lobe(1 + random() * 0.8, 1, random, [(i - 2.5) * 1.3, random() * 0.6, (random() - 0.5) * 1.6]));
  if (!detailed) return merge(parts);
  for (let i = 0; i < 3; i++) parts.push(lobe(0.75 + random() * 0.4, 1, random, [(i - 1) * 1.6 + random() - 0.5, 1.1 + random() * 0.5, (random() - 0.5) * 0.9]));
  for (let i = 0; i < 6; i++) {
    const end = i % 2 ? 1 : -1;
    parts.push(lobe(0.35 + random() * 0.3, 0, random, [end * (3.6 + random() * 1.6), random() * 0.3 - 0.1, (random() - 0.5) * 2.2]));
  }
  return merge(parts);
}
