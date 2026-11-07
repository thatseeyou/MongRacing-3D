import {
  AdditiveBlending, CanvasTexture, CircleGeometry, Color, CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, PlaneGeometry, ShaderMaterial, TorusGeometry,
} from 'three';
import type { CourseSpace } from '../space';
import { glowMaterial, hdr, sceneryMaterial } from '../materials';
import { arch, island } from './props';

function checker(): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 32;
  const ctx = canvas.getContext('2d')!;
  for (let x = 0; x < 16; x++) for (let y = 0; y < 2; y++) {
    ctx.fillStyle = (x + y) % 2 ? '#1d1a2e' : '#fff6e0';
    ctx.fillRect(x * 16, y * 16, 16, 16);
  }
  return new CanvasTexture(canvas);
}

function line(space: CourseSpace, s: number, texture: CanvasTexture): Group {
  const group = new Group(), plane = new Mesh(new PlaneGeometry(space.widthAt(s), 1.6), new MeshBasicMaterial({ map: texture, polygonOffset: true, polygonOffsetFactor: -2 }));
  plane.rotation.x = -Math.PI / 2;
  group.add(plane);
  space.placeOnCourse(group, s, 0, 0.03);
  return group;
}

function startArch(space: CourseSpace): Group {
  const group = new Group(), model = arch(space.widthAt(0));
  const body = new Mesh(model.body, sceneryMaterial);
  body.castShadow = true;
  group.add(body, new Mesh(model.glow!, glowMaterial));
  space.placeOnCourse(group, -1.5, 0);
  return group;
}

const portalShader = () => new ShaderMaterial({
  uniforms: { uTime: { value: 0 }, uA: { value: hdr('#ffd36b', 3) }, uB: { value: hdr('#b26bff', 3) } },
  transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide,
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */`
    uniform float uTime; uniform vec3 uA, uB; varying vec2 vUv;
    void main() {
      vec2 p = vUv - 0.5; float r = length(p) * 2.0, a = atan(p.y, p.x);
      float swirl = sin(a * 6.0 + r * 10.0 - uTime * 3.0) * 0.5 + 0.5;
      float rim = smoothstep(0.55, 1.0, r) * (1.0 - smoothstep(0.96, 1.0, r));
      vec3 col = mix(uB, uA, swirl) * (0.12 + rim * 0.9 + swirl * 0.1 * (1.0 - r));
      gl_FragColor = vec4(col, 1.0);
    }`,
});

class FinishPortal {
  readonly group = new Group();
  private ring: Mesh;
  private veil: ShaderMaterial = portalShader();

  constructor(space: CourseSpace) {
    const radius = space.widthAt(space.length) / 2 + 1.6;
    this.ring = new Mesh(new TorusGeometry(radius, 0.5, 16, 96), new MeshStandardMaterial({ color: '#ffd36b', emissive: hdr('#ffb340', 1.5), metalness: 0.6, roughness: 0.3 }));
    const veil = new Mesh(new CircleGeometry(radius, 64), this.veil);
    this.ring.position.y = veil.position.y = radius * 0.72;
    this.group.add(this.ring, veil);
    space.placeOnCourse(this.group, space.length, 0);
  }

  update(time: number) {
    this.veil.uniforms.uTime!.value = time;
    this.ring.rotation.z = Math.sin(time * 0.5) * 0.05;
  }
}

const WATER_Y = -10;
type Section = CourseSpace['course']['config']['sections'][number];

function pond(space: CourseSpace, at: number): Group {
  const group = new Group(), center = space.coursePoint(at, 0);
  const base = new Mesh(island(5).body, sceneryMaterial);
  base.scale.set(85, 26, 140);
  const water = new Mesh(new CircleGeometry(1, 64), new MeshStandardMaterial({ color: '#2fa3b3', emissive: new Color('#0d4f6a'), metalness: 0.4, roughness: 0.15 }));
  water.rotation.x = -Math.PI / 2; water.scale.set(78, 132, 1); water.position.y = 0.05;
  group.add(base, water);
  group.position.set(center.x, WATER_Y, center.z);
  group.rotation.y = space.yawAt(at);
  return group;
}

function bridgePillars(space: CourseSpace, { startS, endS }: Section): Mesh[] {
  const material = new MeshStandardMaterial({ color: '#b8342c', roughness: 0.6 }), pillars: Mesh[] = [];
  for (let s = startS + 60; s <= endS - 40; s += 30) for (const side of [-1, 1]) {
    const height = space.elevationAt(s) - 1.5 - WATER_Y;
    const pillar = new Mesh(new CylinderGeometry(0.45, 0.6, height, 10), material);
    space.coursePoint(s, side * (space.widthAt(s) / 2 - 1.4), -1.5 - height / 2, pillar.position);
    pillar.castShadow = true;
    pillars.push(pillar);
  }
  return pillars;
}

export class Landmarks {
  readonly group = new Group();
  private portal: FinishPortal;

  constructor(space: CourseSpace) {
    const texture = checker(), sections = space.course.config.sections;
    this.portal = new FinishPortal(space);
    this.group.add(line(space, 1, texture), line(space, space.length, texture), startArch(space), this.portal.group);
    for (const section of sections.filter(s => s.id === 'flower-bridge' || s.id === 'moonlit-lake')) {
      this.group.add(pond(space, (section.startS + section.endS) / 2 + 10));
    }
    for (const section of sections.filter(s => s.id === 'flower-bridge')) this.group.add(...bridgePillars(space, section));
  }

  update(time: number) { this.portal.update(time); }

}
