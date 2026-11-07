import { Color, Mesh, PlaneGeometry, ShaderMaterial, Vector3 } from 'three';
import type { Palette } from '../theme';

const fragmentShader = /* glsl */`
  uniform vec3 uTint, uShadow, uFog, uCamera; uniform float uTime, uFogDensity;
  varying vec3 vWorld;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
  }
  float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }
  void main() {
    vec2 p = vWorld.xz * 0.011 + vec2(uTime * 0.012, uTime * 0.005);
    float n = fbm(p); float m = fbm(p * 2.2 + n * 1.5 - uTime * 0.01);
    float c = smoothstep(0.32, 0.78, n * 0.6 + m * 0.55);
    vec3 col = mix(uShadow, uTint, c) + uTint * pow(c, 5.0) * 0.35;
    float dist = length(vWorld - uCamera) * uFogDensity * 0.55;
    gl_FragColor = vec4(mix(col, uFog, 1.0 - exp(-dist * dist)), 1.0);
  }`;

export class CloudSea {
  readonly mesh: Mesh;
  private uniforms = {
    uTint: { value: new Color() }, uShadow: { value: new Color() }, uFog: { value: new Color() },
    uCamera: { value: new Vector3() }, uTime: { value: 0 }, uFogDensity: { value: 0.004 },
  };

  constructor() {
    const material = new ShaderMaterial({
      uniforms: this.uniforms, fog: false, fragmentShader,
      vertexShader: 'varying vec3 vWorld; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    });
    this.mesh = new Mesh(new PlaneGeometry(7000, 7000), material);
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.frustumCulled = false;
  }

  update(palette: Palette, camera: Vector3, time: number) {
    this.mesh.position.set(camera.x, -42, camera.z);
    const u = this.uniforms;
    u.uTint.value.copy(palette.cloud); u.uShadow.value.copy(palette.cloudShadow); u.uFog.value.copy(palette.fog);
    u.uCamera.value.copy(camera); u.uTime.value = time; u.uFogDensity.value = palette.fogDensity;
  }
}
