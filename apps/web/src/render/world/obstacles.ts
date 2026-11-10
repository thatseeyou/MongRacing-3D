import { AdditiveBlending, Group, Mesh, MeshBasicMaterial, RingGeometry, type BufferGeometry } from 'three';
import { hdr, sceneryMaterial } from '../materials';
import type { CourseSpace } from '../space';
import { OBSTACLE_MODELS } from './obstacle-models';

export class Obstacles {
  readonly group = new Group();
  private warn = new MeshBasicMaterial({ color: hdr('#ff7a45', 1.5), blending: AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.6 });

  constructor(space: CourseSpace) {
    const ring = new RingGeometry(0.92, 1.05, 40), cache = new Map<string, BufferGeometry>();
    for (const obstacle of space.course.config.obstacles) {
      const build = OBSTACLE_MODELS[obstacle.visual];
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
