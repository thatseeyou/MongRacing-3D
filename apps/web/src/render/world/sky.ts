import { BackSide, Color, Mesh, ShaderMaterial, SphereGeometry, Vector3 } from 'three';
import type { Palette } from '../theme';

export const SUN_DIRECTION = new Vector3(0.45, 0.42, 0.79).normalize();

const fragmentShader = /* glsl */`
  uniform vec3 uTop, uHorizon, uSunColor, uSunDir; uniform float uStars, uAurora, uTime;
  varying vec3 vDir;
  float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  void main() {
    vec3 d = normalize(vDir); float h = d.y;
    vec3 col = mix(uHorizon, uTop, smoothstep(-0.02, 0.6, h));
    col = mix(col, uHorizon * 0.75, smoothstep(0.0, -0.35, h));
    float sun = max(dot(d, uSunDir), 0.0);
    col += uSunColor * (pow(sun, 900.0) * 9.0 + pow(sun, 18.0) * 0.45 + pow(sun, 3.0) * 0.12);
    vec3 cell = floor(d * 240.0);
    float star = step(0.9965, hash(cell)) * smoothstep(0.35, 0.0, length(fract(d * 240.0) - 0.5));
    float twinkle = 0.55 + 0.45 * sin(uTime * 2.6 + hash(cell + 3.0) * 40.0);
    col += vec3(1.0, 0.94, 0.86) * star * twinkle * uStars * smoothstep(0.04, 0.35, h) * 3.0;
    float band = sin(d.x * 5.5 + uTime * 0.12 + sin(d.z * 3.7 + uTime * 0.09) * 2.2);
    float aurora = smoothstep(0.55, 1.0, band) * smoothstep(0.12, 0.42, h) * (1.0 - smoothstep(0.55, 0.9, h));
    col += mix(vec3(0.25, 1.4, 0.8), vec3(1.0, 0.35, 1.4), d.z * 0.5 + 0.5) * aurora * uAurora;
    gl_FragColor = vec4(col, 1.0);
  }`;

export class Sky {
  readonly mesh: Mesh;
  private uniforms = {
    uTop: { value: new Color() }, uHorizon: { value: new Color() }, uSunColor: { value: new Color() },
    uSunDir: { value: SUN_DIRECTION.clone() }, uStars: { value: 0 }, uAurora: { value: 0 }, uTime: { value: 0 },
  };

  constructor() {
    const material = new ShaderMaterial({
      uniforms: this.uniforms, side: BackSide, depthWrite: false, fog: false, fragmentShader,
      vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    });
    this.mesh = new Mesh(new SphereGeometry(3000, 48, 24), material);
    this.mesh.renderOrder = -10;
    this.mesh.frustumCulled = false;
  }

  update(palette: Palette, cameraPosition: Vector3, time: number) {
    this.mesh.position.copy(cameraPosition);
    const u = this.uniforms;
    u.uTop.value.copy(palette.skyTop); u.uHorizon.value.copy(palette.skyHorizon); u.uSunColor.value.copy(palette.sun);
    u.uStars.value = palette.stars; u.uAurora.value = palette.aurora; u.uTime.value = time;
  }
}
