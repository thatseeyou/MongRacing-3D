import { Color, Matrix4, type Camera, type Texture } from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const fragmentShader = /* glsl */`
  uniform sampler2D tDiffuse, tDepth;
  uniform mat4 uPreviousClip;
  uniform float uShutter, uFlash, uTime;
  uniform vec3 uFlashColor;
  varying vec2 vUv;

  void main() {
    vec2 c = vUv - 0.5;
    float depth = texture2D(tDepth, vUv).r;
    vec4 previous = uPreviousClip * vec4(c * 2.0, depth * 2.0 - 1.0, 1.0);
    vec2 velocity = (c - 0.5 * previous.xy / max(0.01, previous.w)) * uShutter;
    // The chase rig follows the driver, so camera motion only smears the passing scenery.
    velocity *= smoothstep(0.16, 0.46, length(c * vec2(1.35, 1.0)));
    velocity *= min(1.0, 0.022 / max(0.0001, length(velocity)));
    float distant = smoothstep(0.994, 1.0, depth);
    vec2 radius = 1.55 * distant / vec2(textureSize(tDiffuse, 0));
    vec3 col = texture2D(tDiffuse, vUv).rgb;
    for (int i = 1; i <= 6; i++) {
      float a = float(i) * 2.4;
      vec2 lens = vec2(cos(a), sin(a)) * radius;
      col += texture2D(tDiffuse, vUv + lens + (float(i) - 3.5) * velocity / 5.0).rgb;
    }
    col /= 7.0;
    col = mix(col, vec3(0.48, 0.58, 0.68), 0.21 * smoothstep(0.999, 1.0, depth));
    float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
    col = mix(vec3(luma), col, 0.89) * vec3(1.04, 1.01, 0.98);
    col *= 1.0 - 0.28 * smoothstep(0.27, 0.79, length(c));
    col = mix(col, uFlashColor, uFlash * smoothstep(0.05, 0.75, length(c) + 0.2));
    float grain = fract(52.982 * fract(dot(gl_FragCoord.xy + fract(uTime) * 7.0, vec2(0.06711, 0.00584))));
    gl_FragColor = vec4(col + (grain - 0.5) * 0.005, 1.0);
  }`;

export class FilmPass extends ShaderPass {
  private last = new Matrix4();
  private time = 0;

  constructor() {
    super({
      name: 'FilmPass',
      uniforms: {
        tDiffuse: { value: null }, tDepth: { value: null }, uPreviousClip: { value: new Matrix4() },
        uShutter: { value: 0 }, uFlash: { value: 0 }, uFlashColor: { value: new Color() }, uTime: { value: 0 },
      },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader,
    });
    this.enabled = false;
  }

  prepare(camera: Camera, depth: Texture, time: number, flash: number, color: Color, motion: boolean) {
    const dt = time - this.time, u = this.uniforms;
    camera.updateMatrixWorld();
    u.uPreviousClip!.value.copy(this.last).multiply(camera.matrixWorld).multiply(camera.projectionMatrixInverse);
    this.last.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    u.uShutter!.value = motion && this.time && dt > 0 && dt <= 0.05 ? Math.min(1, 1 / (90 * dt)) : 0;
    u.tDepth!.value = depth;
    u.uTime!.value = this.time = time;
    u.uFlash!.value = flash;
    u.uFlashColor!.value.copy(color);
  }
}
