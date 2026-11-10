import {
  AdditiveBlending, CircleGeometry, ConeGeometry, DoubleSide, Group, Mesh, MeshStandardMaterial, OctahedronGeometry, ShaderMaterial, TorusGeometry,
  type BufferGeometry,
} from 'three';
import { merge, part } from '../geometry';
import { hdr } from '../materials';
import type { CourseSpace } from '../space';

const veilShader = () => new ShaderMaterial({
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

// Halo ring in the XY plane: flame petals outside, studs on both faces, like the aureole behind a temple statue.
function ringGeometry(radius: number): BufferGeometry {
  const parts = [part(new TorusGeometry(radius, 0.5, 16, 96), '#ffffff'), part(new TorusGeometry(radius + 0.95, 0.1, 6, 96), '#ffffff')];
  for (let i = 0; i < 32; i++) {
    const a = i * Math.PI / 16, big = i % 2 === 0, out = radius + (big ? 1.25 : 1.05);
    parts.push(part(new ConeGeometry(big ? 0.34 : 0.22, big ? 1.5 : 0.9, 6), '#ffffff', { at: [Math.cos(a) * out, Math.sin(a) * out, 0], rot: [0, 0, a - Math.PI / 2] }));
    for (const face of [-1, 1]) parts.push(part(new OctahedronGeometry(big ? 0.24 : 0.15), '#ffffff', { at: [Math.cos(a) * radius, Math.sin(a) * radius, face * 0.46] }));
  }
  return merge(parts);
}

export class FinishPortal {
  readonly group = new Group();
  private ring: Mesh;
  private veil: ShaderMaterial = veilShader();

  constructor(space: CourseSpace) {
    const radius = space.widthAt(space.length) / 2 + 1.6;
    this.ring = new Mesh(ringGeometry(radius), new MeshStandardMaterial({ color: '#ffd36b', emissive: hdr('#ffb340', 1.5), metalness: 0.6, roughness: 0.3 }));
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
