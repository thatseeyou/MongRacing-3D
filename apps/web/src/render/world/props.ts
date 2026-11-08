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
    body: merge([part(cyl(0.07, 0.1, 2.6), '#3b2a22', { at: [0, 1.3, 0] }), part(box(0.8, 0.08, 0.08), '#3b2a22', { at: [0.3, 2.55, 0] })]),
    glow: merge([part(new SphereGeometry(0.26, 12, 8), '#ff6a3d', { at: [0.62, 2.2, 0], scale: [1, 1.3, 1] })]),
  };
}

export function blossomTree(seed: number): PropModel {
  const random = seeded(seed), parts = [part(cyl(0.18, 0.3, 3.2, 6), '#5a3a3a', { at: [0, 1.6, 0], rot: [0, 0, 0.12] })];
  for (let i = 0; i < 5; i++) {
    const angle = i * 1.3 + random();
    parts.push(part(blob(1.0 + random() * 0.6, seed + i), i % 2 ? '#ffb7d0' : '#ff8fb8', { at: [Math.cos(angle) * 1.1, 3.4 + random() * 1.1, Math.sin(angle) * 1.1] }));
  }
  return { body: merge(parts) };
}

export function bambooGrove(seed: number): PropModel {
  const random = seeded(seed), parts = [];
  for (let i = 0; i < 7; i++) {
    const x = (random() - 0.5) * 3.4, z = (random() - 0.5) * 3.4, h = 8 + random() * 7, lean = (random() - 0.5) * 0.12;
    parts.push(part(cyl(0.09, 0.12, h, 6), i % 2 ? '#6fae4f' : '#88c95e', { at: [x, h / 2, z], rot: [lean, 0, lean] }));
    for (let n = 1.6; n < h; n += 1.6) parts.push(part(cyl(0.13, 0.13, 0.08, 6), '#4d7f39', { at: [x + lean * n, n, z - lean * n] }));
    parts.push(part(blob(0.9, seed + i), '#5fa34a', { at: [x + lean * h, h, z - lean * h], scale: [1.4, 0.6, 1.4] }));
  }
  return { body: merge(parts) };
}

export function goldenTree(seed: number, leaves: [string, string] = ['#f3c450', '#ffd970']): PropModel {
  const random = seeded(seed), parts = [part(cyl(0.22, 0.36, 3.6, 7), '#6a4a3a', { at: [0, 1.8, 0] })], glow = [];
  for (let i = 0; i < 4; i++) {
    const angle = i * 1.7 + random();
    parts.push(part(blob(1.3 + random() * 0.5, seed + i), i % 2 ? leaves[0] : leaves[1], { at: [Math.cos(angle) * 1.2, 3.9 + random(), Math.sin(angle) * 1.2] }));
    glow.push(part(new SphereGeometry(0.16, 8, 6), '#ffe9a0', { at: [Math.cos(angle) * 1.7, 3.1, Math.sin(angle) * 1.7] }));
  }
  return { body: merge(parts), glow: merge(glow) };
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
      part(cyl(1, 0.92, 0.5, 9), '#8fbf7a', { at: [0, -0.25, 0] }),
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
