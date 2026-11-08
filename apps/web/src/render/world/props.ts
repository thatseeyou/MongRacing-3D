import { BoxGeometry, ConeGeometry, CylinderGeometry, IcosahedronGeometry, SphereGeometry, type BufferGeometry } from 'three';
import { jitter, merge, part } from '../geometry';
import { seeded } from '../math';

export type PropModel = { body: BufferGeometry; glow?: BufferGeometry };
const box = (w: number, h: number, d: number) => new BoxGeometry(w, h, d);
const cyl = (top: number, bottom: number, h: number, seg = 8) => new CylinderGeometry(top, bottom, h, seg);
const blob = (r: number, seed: number) => jitter(new IcosahedronGeometry(r, 1), r * 0.35, seeded(seed));

function tiledRoof(width: number, depth: number, rise: number, eave: number) {
  const ribs = Math.ceil(width / 0.4);
  const roof = new BoxGeometry(width, 0.13, depth, ribs * 2, 1, 8);
  const vertices = roof.attributes.position!;
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i), z = vertices.getZ(i);
    const end = Math.abs(2 * x / width), slope = Math.abs(2 * z / depth);
    const pitch = rise * Math.max(0, 1 - slope) ** 1.6;
    const lift = rise * 0.5 * end ** 4 * (0.5 + slope);
    const tile = Math.round((x / width + 0.5) * ribs * 2) % 2 === 0 ? 0.045 : 0;
    vertices.setY(i, vertices.getY(i) + pitch + lift + tile);
  }
  roof.computeVertexNormals();
  return part(roof, '#34465e', { at: [0, eave, 0] });
}

export function house(): PropModel {
  return {
    body: merge([
      part(box(1, 1, 1), '#5b4636', { at: [0, 0.15, 0], scale: [3.6, 0.3, 3.0] }),
      part(box(1, 1, 1), '#f1e6d2', { at: [0, 1.3, 0], scale: [3.0, 2.0, 2.4] }),
      part(box(1, 1, 1), '#6b3a2a', { at: [0, 1.3, 0], scale: [3.08, 0.16, 2.48] }),
      tiledRoof(4.3, 3.65, 1.15, 2.41),
      part(box(1, 1, 1), '#2b3346', { at: [0, 2.32, 0], scale: [4.2, 0.18, 3.6] }),
      part(box(1, 1, 1), '#3b2a22', { at: [0, 0.95, 1.21], scale: [0.7, 1.3, 0.05] }),
    ]),
    glow: merge([
      part(box(1, 1, 1), '#ffb45c', { at: [-0.95, 1.55, 1.22], scale: [0.55, 0.5, 0.04] }),
      part(box(1, 1, 1), '#ffb45c', { at: [0.95, 1.55, 1.22], scale: [0.55, 0.5, 0.04] }),
    ]),
  };
}

export function lanternPost(): PropModel {
  return {
    body: merge([
      part(cyl(0.08, 0.11, 2.65), '#48382f', { at: [0, 1.32, 0] }),
      part(cyl(0.17, 0.23, 0.36), '#87858d', { at: [0, 0.18, 0] }),
      part(box(0.94, 0.09, 0.11), '#36534e', { at: [0.34, 2.61, 0] }),
      part(cyl(0.10, 0.32, 0.14), '#34465e', { at: [0.62, 2.49, 0] }),
      part(cyl(0.24, 0.14, 0.10), '#4d3840', { at: [0.62, 1.91, 0] }),
      part(cyl(0.025, 0.06, 0.22), '#bd543d', { at: [0.62, 1.76, 0] }),
    ]),
    glow: merge([part(cyl(0.22, 0.23, 0.50), '#ffad67', { at: [0.62, 2.2, 0], scale: [1, 1.3, 1] })]),
  };
}

export function pavilion(): PropModel {
  const parts = [part(cyl(2.4, 2.6, 0.5, 6), '#e8dccb', { at: [0, 0.25, 0] })];
  for (let i = 0; i < 6; i++) parts.push(part(cyl(0.12, 0.12, 2.6, 6), '#b8342c', { at: [Math.cos(i * Math.PI / 3) * 1.9, 1.8, Math.sin(i * Math.PI / 3) * 1.9] }));
  parts.push(part(new ConeGeometry(3.2, 1.6, 6), '#2a5a5a', { at: [0, 3.9, 0] }), part(new ConeGeometry(0.2, 0.9, 6), '#e8b84a', { at: [0, 5.0, 0] }));
  return { body: merge(parts), glow: merge([part(new SphereGeometry(0.3, 10, 8), '#ffd27a', { at: [0, 2.6, 0] })]) };
}

export function island(seed: number): PropModel {
  const random = seeded(seed);
  return {
    body: merge([
      part(cyl(1, 0.99, 0.12, 9), '#8fbf7a', { at: [0, -0.06, 0] }),
      part(cyl(0.99, 0.90, 0.31, 9), '#9a8578', { at: [0, -0.275, 0] }),
      part(cyl(0.92, 0.86, 0.14, 9), '#bda797', { at: [0, -0.48, 0] }),
      ...Array.from({ length: 5 }, (_, i) => {
        const angle = i * Math.PI * 0.4 + random() * 0.5;
        return part(new IcosahedronGeometry(1, 0), i % 2 ? '#657d58' : '#749a65',
          { at: [0.9 * Math.cos(angle), -0.17, 0.9 * Math.sin(angle)], scale: [0.16, 0.23 + random() * 0.2, 0.13] });
      }),
      part(jitter(new ConeGeometry(0.95, 2.2, 9, 3).toNonIndexed(), 0.25, random), '#8a6f8f', { at: [0, -1.6, 0], rot: [Math.PI, 0, 0] }),
    ]),
  };
}

export function arch(width: number): PropModel {
  const x = width / 2 + 0.5;
  return {
    body: merge([
      part(cyl(0.28, 0.32, 6.2, 10), '#b8342c', { at: [-x, 3.1, 0] }), part(cyl(0.28, 0.32, 6.2, 10), '#b8342c', { at: [x, 3.1, 0] }),
      tiledRoof(width + 3.2, 2.45, 1.05, 6.42),
      part(box(width + 1.8, 0.3, 0.65), '#356259', { at: [0, 6.32, 0] }),
      part(box(1, 1, 1), '#b8342c', { at: [0, 5.5, 0], scale: [width + 1.6, 0.26, 0.4] }),
      part(box(1, 1, 1), '#f2e4c4', { at: [0, 5.95, 0.05], scale: [2.2, 0.75, 0.3] }),
    ]),
    glow: merge([part(new SphereGeometry(0.3, 10, 8), '#ffc35a', { at: [-x + 0.9, 4.9, 0], scale: [1, 1.3, 1] }), part(new SphereGeometry(0.3, 10, 8), '#ffc35a', { at: [x - 0.9, 4.9, 0], scale: [1, 1.3, 1] })]),
  };
}

export function cloudPuff(seed: number): BufferGeometry {
  const random = seeded(seed), parts = [];
  for (let i = 0; i < 6; i++) parts.push(part(blob(1 + random() * 0.8, seed + i * 3), '#ffffff', { at: [(i - 2.5) * 1.3, random() * 0.6, (random() - 0.5) * 1.6] }));
  return merge(parts);
}
