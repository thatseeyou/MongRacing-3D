import { BufferAttribute, Color, ConeGeometry, InstancedMesh, Matrix4, Quaternion, ShaderMaterial, Vector3 } from 'three';
import { seeded } from '../math';
import type { CourseSpace } from '../space';
import { SUN_DIRECTION } from './sky';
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

function mountainGeometry() {
  const geometry = new ConeGeometry(1, 1, 20, 8, true);
  geometry.translate(0, 0.5, 0);
  const position = geometry.attributes.position!;
  const colors = new Float32Array(position.count * 3);
  const low = new Color('#3a3456'), high = new Color('#f4ecff'), c = new Color();
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
    const angle = Math.atan2(z, x);
    const ridge = 1 + 0.23 * Math.sin(angle * 5 + y) + 0.13 * Math.cos(angle * 3 - 2 * y);
    const radius = ridge * (1 + 0.35 * Math.sin(y * Math.PI));
    position.setXYZ(i, x * radius + y * y * 0.28, y, z * radius - y * y * 0.16);
    c.copy(low).lerp(high, Math.pow(Math.max(0, position.getY(i)), 2.2));
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  return geometry;
}

function placements(count: number, space: CourseSpace) {
  const random = seeded(21), course = Array.from({ length: 40 }, (_, i) => space.coursePoint(i * space.length / 39, 0));
  const center = space.coursePoint(space.length / 2, 0), result: Matrix4[] = [];
  while (result.length < count) {
    const angle = random() * Math.PI * 2, distance = 500 + random() * 1300;
    const at = new Vector3(center.x + Math.cos(angle) * distance, -70, center.z + Math.sin(angle) * distance * 1.4);
    if (course.some(p => Math.hypot(p.x - at.x, p.z - at.z) < 320)) continue;
    const height = 180 + random() * 380, width = 140 + random() * 260;
    result.push(new Matrix4().compose(at, new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), random() * 6.3), new Vector3(width, height, width * (0.7 + random() * 0.5))));
  }
  return result;
}

export class Mountains {
  readonly mesh: InstancedMesh;
  private uniforms = { uTint: { value: new Color() }, uHaze: { value: new Color() }, uCamera: { value: new Vector3() }, uSunDir: { value: SUN_DIRECTION } };

  constructor(count: number, space: CourseSpace) {
    const material = new ShaderMaterial({ uniforms: this.uniforms, vertexShader, fragmentShader, vertexColors: true, fog: false });
    this.mesh = new InstancedMesh(mountainGeometry(), material, count);
    placements(count, space).forEach((m, i) => this.mesh.setMatrixAt(i, m));
    this.mesh.frustumCulled = false;
  }

  update(palette: Palette, camera: Vector3) {
    this.uniforms.uTint.value.copy(palette.mountain).multiplyScalar(1.6);
    this.uniforms.uHaze.value.copy(palette.fog).lerp(palette.skyHorizon, 0.4);
    this.uniforms.uCamera.value.copy(camera);
  }
}
