import { AdditiveBlending, BoxGeometry, CylinderGeometry, Group, Mesh, MeshBasicMaterial, RingGeometry, SphereGeometry, TorusGeometry, type BufferGeometry } from 'three';
import { merge, part } from '../geometry';
import { hdr, sceneryMaterial } from '../materials';
import { seeded } from '../math';
import type { CourseSpace } from '../space';

const basket = (color: string) => [
  part(new CylinderGeometry(0.75, 0.55, 0.8, 12, 1, true), color, { at: [0, 0.4, 0] }),
  part(new TorusGeometry(0.75, 0.07, 6, 16), '#6b4a2a', { at: [0, 0.8, 0], rot: [Math.PI / 2, 0, 0] }),
];

function heap(colors: string[], seed: number, count: number, radius: number): BufferGeometry[] {
  const random = seeded(seed);
  return Array.from({ length: count }, (_, i) => part(new SphereGeometry(radius * (0.7 + random() * 0.5), 8, 6), colors[i % colors.length]!,
    { at: [(random() - 0.5) * 0.9, 0.85 + random() * 0.25, (random() - 0.5) * 0.9] }));
}

const MODELS: Record<string, () => BufferGeometry> = {
  'stone-basket': () => merge([...basket('#b08a5a'), ...heap(['#8d8a9a', '#a7a3b5', '#6f6c7d'], 1, 6, 0.26)]),
  'flower-basket': () => merge([...basket('#c99a62'), ...heap(['#ff7aa8', '#ffd166', '#ffffff', '#c58bff'], 2, 10, 0.18)]),
  'small-cart': () => merge([
    part(new BoxGeometry(1.3, 0.5, 0.9), '#9a5b34', { at: [0, 0.75, 0] }),
    part(new CylinderGeometry(0.4, 0.4, 0.1, 14), '#3d2a1e', { at: [0, 0.4, 0.5], rot: [Math.PI / 2, 0, 0] }),
    part(new CylinderGeometry(0.4, 0.4, 0.1, 14), '#3d2a1e', { at: [0, 0.4, -0.5], rot: [Math.PI / 2, 0, 0] }),
    part(new BoxGeometry(1.1, 0.06, 0.06), '#6b3a22', { at: [1.1, 0.75, 0.3] }), part(new BoxGeometry(1.1, 0.06, 0.06), '#6b3a22', { at: [1.1, 0.75, -0.3] }),
    ...heap(['#f2a33a', '#e8603c'], 3, 6, 0.2),
  ]),
  'bamboo-bundle': () => merge([
    ...Array.from({ length: 7 }, (_, i) => part(new CylinderGeometry(0.12, 0.12, 2.2, 7), i % 2 ? '#7cbf55' : '#5f9f42',
      { at: [Math.floor(i / 3) * 0.2 - 0.2, 0.15 + (i % 3) * 0.22, (i % 3) * 0.22 - 0.22], rot: [0, 0, Math.PI / 2] })),
    part(new TorusGeometry(0.4, 0.05, 6, 14), '#c9a46a', { at: [0.5, 0.35, 0], rot: [0, Math.PI / 2, 0] }),
    part(new TorusGeometry(0.4, 0.05, 6, 14), '#c9a46a', { at: [-0.5, 0.35, 0], rot: [0, Math.PI / 2, 0] }),
  ]),
};

export class Obstacles {
  readonly group = new Group();
  private warn = new MeshBasicMaterial({ color: hdr('#ff7a45', 1.5), blending: AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.6 });

  constructor(space: CourseSpace) {
    const ring = new RingGeometry(0.92, 1.05, 40), cache = new Map<string, BufferGeometry>();
    for (const obstacle of space.course.config.obstacles) {
      const build = MODELS[obstacle.visual];
      if (!build) throw new Error(`unknown obstacle visual: ${obstacle.visual}`);
      if (!cache.has(obstacle.visual)) cache.set(obstacle.visual, build());
      const root = new Group(), body = new Mesh(cache.get(obstacle.visual)!, sceneryMaterial), base = new Mesh(ring, this.warn);
      body.scale.setScalar(obstacle.radiusM / 0.8);
      body.castShadow = true;
      base.rotation.x = -Math.PI / 2; base.position.y = 0.04; base.scale.setScalar(obstacle.radiusM);
      root.add(body, base);
      space.placeOnCourse(root, obstacle.s, obstacle.d);
      this.group.add(root);
    }
  }

  update(time: number) { this.warn.opacity = 0.35 + Math.sin(time * 4) * 0.25; }
}
