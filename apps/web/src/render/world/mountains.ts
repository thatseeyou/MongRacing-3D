import { BufferAttribute, Color, ConeGeometry, InstancedMesh, Matrix4, Quaternion, ShaderMaterial, Vector3, type BufferGeometry } from 'three';
import { merge } from '../geometry';
import { seeded } from '../math';
import type { CourseSpace } from '../space';
import { SUN_DIRECTION } from './sky';
import { ROAD_RUNOFF } from './track';
import type { Palette } from '../theme';

const vertexShader = /* glsl */`
  varying vec3 vColor; varying vec3 vWorld;
  void main() {
    vec4 local = vec4(position, 1.0);
    #ifdef USE_INSTANCING
      local = instanceMatrix * local;
    #endif
    vec4 w = modelMatrix * local; vWorld = w.xyz; vColor = color;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;

// Ink-wash look: each ridge fades into the haze by distance instead of scene fog, so far layers stay visible.
const fragmentShader = /* glsl */`
  uniform vec3 uTint, uHaze, uCamera, uSunDir; varying vec3 vColor; varying vec3 vWorld;
  void main() {
    float haze = smoothstep(250.0, 1700.0, length(vWorld - uCamera));
    vec3 normal = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
    float light = max(dot(normal, uSunDir), 0.0);
    vec3 rock = vColor * uTint * (0.64 + light * 1.45);
    float mist = 1.0 - smoothstep(-18.0, 115.0, vWorld.y);
    vec3 col = mix(rock, uHaze, 0.12 + 0.58 * haze + 0.19 * mist);
    col = mix(col, uHaze, (1.0 - smoothstep(-55.0, -10.0, vWorld.y)) * 0.7);
    gl_FragColor = vec4(col, 1.0);
  }`;

// Unit cone carved into ridges, gullies and ledges; angular frequencies stay whole so the seam closes.
function peak(radial: number, rows: number, phase: number): BufferGeometry {
  const geometry = new ConeGeometry(1, 1, radial, rows, true).translate(0, 0.5, 0), position = geometry.attributes.position!;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i), angle = Math.atan2(z, x);
    const ridge = 1 + 0.23 * Math.sin(angle * 5 + y + phase) + 0.13 * Math.cos(angle * 3 - 2 * y)
      + (0.08 * Math.sin(angle * 11 + 4 * y + phase) + 0.05 * Math.sin(y * 16 + angle * 2)) * (1 - y);
    const radius = ridge * (1 + 0.35 * Math.sin(y * Math.PI));
    position.setXYZ(i, x * radius + y * y * 0.28, y, z * radius - y * y * 0.16);
  }
  return geometry;
}

// [x, z, radius, height] of the pinnacles and foothills; they stay inside the summit's own footprint.
const SPIRES = [[0.78, 0.12, 0.2, 0.78], [-0.62, 0.52, 0.17, 0.7], [0.1, -0.8, 0.22, 0.66]];
const FOOTHILLS = [[0.62, -0.38, 0.5, 0.36], [-0.6, -0.22, 0.52, 0.3]];

function mountainGeometry() {
  const geometry = merge([
    peak(28, 12, 0),
    ...SPIRES.map(([x, z, r, h], i) => peak(10, 6, i + 1).scale(r!, h!, r!).translate(x!, 0, z!)),
    ...FOOTHILLS.map(([x, z, r, h], i) => peak(14, 4, i + 4).scale(r!, h!, r! * 0.8).translate(x!, 0, z!)),
  ]);
  const position = geometry.attributes.position!, colors = new Float32Array(position.count * 3);
  const low = new Color('#3a3456'), high = new Color('#f4ecff'), c = new Color();
  for (let i = 0; i < position.count; i++) {
    c.copy(low).lerp(high, Math.pow(Math.max(0, position.getY(i)), 2.2));
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  return geometry;
}

// Farthest any vertex sits from the summit axis, in unit-geometry terms.
function reachOf(geometry: BufferGeometry) {
  const position = geometry.attributes.position!;
  let reach = 0;
  for (let i = 0; i < position.count; i++) reach = Math.max(reach, Math.hypot(position.getX(i), position.getZ(i)));
  return reach;
}

// Clearance is measured from each mountain's edge, not its centre, so wide ones cannot swallow the road.
function placements(count: number, space: CourseSpace, reach: number) {
  const random = seeded(21), road: Vector3[] = [];
  for (let s = -ROAD_RUNOFF.before; s <= space.length + ROAD_RUNOFF.after; s += 40) road.push(space.coursePoint(s, 0));
  const center = space.coursePoint(space.length / 2, 0), result: Matrix4[] = [];
  while (result.length < count) {
    const angle = random() * Math.PI * 2, distance = 500 + random() * 1300;
    const at = new Vector3(center.x + Math.cos(angle) * distance, -70, center.z + Math.sin(angle) * distance * 1.4);
    const height = 180 + random() * 380, width = 140 + random() * 260, depth = width * (0.7 + random() * 0.5);
    const clearance = Math.max(320, reach * Math.max(width, depth) + 80);
    if (road.some(p => Math.hypot(p.x - at.x, p.z - at.z) < clearance)) continue;
    result.push(new Matrix4().compose(at, new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), random() * 6.3), new Vector3(width, height, depth)));
  }
  return result;
}

export class Mountains {
  readonly mesh: InstancedMesh;
  private uniforms = { uTint: { value: new Color() }, uHaze: { value: new Color() }, uCamera: { value: new Vector3() }, uSunDir: { value: SUN_DIRECTION } };

  constructor(count: number, space: CourseSpace) {
    const material = new ShaderMaterial({ uniforms: this.uniforms, vertexShader, fragmentShader, vertexColors: true, fog: false });
    const geometry = mountainGeometry();
    this.mesh = new InstancedMesh(geometry, material, count);
    placements(count, space, reachOf(geometry)).forEach((m, i) => this.mesh.setMatrixAt(i, m));
    this.mesh.frustumCulled = false;
  }

  update(palette: Palette, camera: Vector3) {
    this.uniforms.uTint.value.copy(palette.mountain).multiplyScalar(1.6);
    this.uniforms.uHaze.value.copy(palette.fog).lerp(palette.skyHorizon, 0.4);
    this.uniforms.uCamera.value.copy(camera);
  }
}
