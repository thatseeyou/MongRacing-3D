import { CircleGeometry, Color, Group, Mesh, ShaderMaterial, SphereGeometry, Sprite, Vector3, MeshBasicMaterial } from 'three';
import type { InkView, WispView } from '@mong-racing/shared';
import type { CourseSpace } from '../space';
import { haloMaterial, hdr } from '../materials';
import type { Particles } from './particles';

const inkMaterial = () => new ShaderMaterial({
  uniforms: { uTime: { value: 0 }, uAlpha: { value: 0 } }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3,
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */`
    uniform float uTime, uAlpha; varying vec2 vUv;
    void main() {
      vec2 p = vUv - 0.5; float r = length(p) * 2.0, a = atan(p.y, p.x);
      float edge = 0.86 + 0.1 * sin(a * 7.0 + uTime * 2.0) + 0.04 * sin(a * 13.0 - uTime * 3.0);
      float body = 1.0 - smoothstep(edge - 0.08, edge, r);
      float swirl = 0.5 + 0.5 * sin(a * 3.0 + r * 9.0 - uTime * 2.5);
      vec3 col = mix(vec3(0.02, 0.01, 0.05), vec3(0.35, 0.12, 0.6), swirl * r * 0.8);
      col += vec3(0.9, 0.5, 1.6) * smoothstep(edge - 0.12, edge - 0.02, r) * body * 0.8;
      gl_FragColor = vec4(col, body * uAlpha * 0.92);
    }`,
});

type Ink = { group: Group; material: ShaderMaterial; age: number };
type Wisp = { group: Group; last: Vector3 };

export class Hazards {
  readonly group = new Group();
  private inks = new Map<string, Ink>();
  private wisps = new Map<string, Wisp>();
  private disc = new CircleGeometry(1, 48);
  private core = new SphereGeometry(0.26, 16, 12);
  private coreMaterial = new MeshBasicMaterial({ color: hdr('#b98cff', 5) });
  private halo = haloMaterial('#8f6bff', 2.4);

  constructor(private glow: Particles) {}

  update(space: CourseSpace, inks: InkView[], wisps: WispView[], tick: number, dt: number, time: number, targetOf: (id: string) => Vector3 | null) {
    this.syncInks(space, inks, tick, dt, time);
    this.syncWisps(space, wisps, tick, targetOf);
  }

  private syncInks(space: CourseSpace, inks: InkView[], tick: number, dt: number, time: number) {
    const live = new Set(inks.map(i => i.entityId));
    for (const [id, ink] of this.inks) if (!live.has(id)) { this.group.remove(ink.group); ink.material.dispose(); this.inks.delete(id); }
    for (const view of inks) {
      let ink = this.inks.get(view.entityId);
      if (!ink) {
        const material = inkMaterial(), mesh = new Mesh(this.disc, material), group = new Group();
        mesh.rotation.x = -Math.PI / 2;
        group.add(mesh);
        space.placeOnCourse(group, view.s, view.d, 0.05);
        this.group.add(group);
        ink = { group, material, age: 0 };
        this.inks.set(view.entityId, ink);
      }
      ink.age += dt;
      ink.group.scale.setScalar(view.radiusM * Math.min(1, 0.3 + ink.age * 3));
      ink.material.uniforms.uTime!.value = time;
      ink.material.uniforms.uAlpha!.value = Math.min(1, Math.max(0, (view.expiresTick - tick) / 30));
    }
  }

  private syncWisps(space: CourseSpace, wisps: WispView[], tick: number, targetOf: (id: string) => Vector3 | null) {
    const live = new Set(wisps.map(w => w.entityId));
    for (const [id, wisp] of this.wisps) if (!live.has(id)) { this.burst(wisp.last); this.group.remove(wisp.group); this.wisps.delete(id); }
    for (const view of wisps) {
      let wisp = this.wisps.get(view.entityId);
      if (!wisp) {
        const group = new Group(), halo = new Sprite(this.halo);
        halo.scale.setScalar(2.4);
        group.add(new Mesh(this.core, this.coreMaterial), halo);
        this.group.add(group);
        wisp = { group, last: new Vector3() };
        this.wisps.set(view.entityId, wisp);
      }
      const from = space.coursePoint(view.launchS, view.launchD, 1.3), target = targetOf(view.targetId);
      const to = target ? target.clone().setY(target.y + 1.1) : from;
      const t = Math.min(1, Math.max(0, (tick - view.launchTick) / Math.max(1, view.impactTick - view.launchTick)));
      wisp.group.position.lerpVectors(from, to, t * t * (3 - 2 * t)).y += Math.sin(Math.PI * t) * 3;
      wisp.last.copy(wisp.group.position);
      this.glow.emit({ at: wisp.group.position, count: 3, color: new Color(1.6, 0.9, 3.2), color2: new Color(0.6, 1.4, 3.4), speed: 0.8, size: [0.25, 0.5], life: [0.3, 0.6], spread: 0.2 });
    }
  }

  private burst(at: Vector3) {
    this.glow.emit({ at, count: 60, color: new Color(2.2, 1, 3.6), color2: new Color(0.8, 1.6, 3.6), speed: 7, size: [0.25, 0.6], life: [0.4, 0.9], drag: 2.5 });
  }

  clear() {
    for (const ink of this.inks.values()) { this.group.remove(ink.group); ink.material.dispose(); }
    this.inks.clear();
    for (const wisp of this.wisps.values()) this.group.remove(wisp.group);
    this.wisps.clear();
  }
}
