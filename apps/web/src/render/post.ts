import { Color, DepthTexture, HalfFloatType, Vector2, WebGLRenderTarget, type Camera, type Scene, type WebGLRenderer } from 'three';
import { FilmPass } from './film';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export type PostState = { blur: number; aberration: number; vignette: number; flash: number; flashColor: Color };

const dreamShader = {
  name: 'DreamShader',
  uniforms: {
    tDiffuse: { value: null }, uBlur: { value: 0 }, uAberration: { value: 0 }, uVignette: { value: 0.35 },
    uFlash: { value: 0 }, uFlashColor: { value: new Color() }, uTime: { value: 0 },
  },
  vertexShader: /* glsl */`varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse; uniform float uBlur, uAberration, uVignette, uFlash, uTime; uniform vec3 uFlashColor;
    varying vec2 vUv;
    vec3 split(vec2 uv, vec2 dir) {
      return vec3(texture2D(tDiffuse, uv + dir).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv - dir).b);
    }
    void main() {
      vec2 c = vUv - 0.5; float r = length(c);
      vec2 ab = c * uAberration * r;
      int samples = uBlur < 0.002 ? 1 : 8;
      vec3 col = vec3(0.0);
      for (int i = 0; i < 8; i++) {
        if (i >= samples) break;
        col += split(vUv - c * uBlur * smoothstep(0.18, 0.7, r) * float(i) / 7.0, ab);
      }
      col /= float(samples);
      col *= 1.0 - uVignette * smoothstep(0.28, 0.9, r);
      col = mix(col, uFlashColor, uFlash * smoothstep(0.05, 0.75, r + 0.2));
      float grain = fract(sin(dot(vUv * (fract(uTime) + 1.0), vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
      gl_FragColor = vec4(col + grain * 0.012, 1.0);
    }`,
};

export class PostFx {
  private film = new FilmPass();
  motion = true;
  private composer: EffectComposer;
  private bloom = new UnrealBloomPass(new Vector2(1, 1), 0.55, 0.45, 1.0);
  private dream = new ShaderPass(dreamShader);

  constructor(renderer: WebGLRenderer, scene: Scene, private camera: Camera) {
    this.composer = new EffectComposer(renderer, new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 4 }));
    this.composer.addPass(new RenderPass(scene, camera));
    this.composer.addPass(this.bloom);
    this.composer.addPass(this.dream);
    this.composer.addPass(this.film);
    this.composer.addPass(new OutputPass());
  }

  setRealism(enabled: boolean) {
    const target = this.composer.readBuffer;
    if (enabled && !target.depthTexture) {
      target.dispose();
      target.depthTexture = new DepthTexture(target.width, target.height);
    }
    this.film.enabled = enabled;
    this.dream.enabled = this.bloom.enabled = !enabled;
  }

  setQuality(low: boolean) { this.bloom.strength = low ? 0.35 : 0.55; }

  setSize(width: number, height: number, pixelRatio: number) {
    this.composer.setPixelRatio(pixelRatio);
    this.composer.setSize(width, height);
  }

  render(state: PostState, time: number) {
    const u = this.dream.uniforms as Record<string, { value: unknown }>;
    u.uBlur!.value = state.blur; u.uAberration!.value = state.aberration; u.uVignette!.value = state.vignette;
    u.uFlash!.value = state.flash; (u.uFlashColor!.value as Color).copy(state.flashColor); u.uTime!.value = time;
    if (this.film.enabled) this.film.prepare(this.camera, this.composer.readBuffer.depthTexture!, time, state.flash, state.flashColor, this.motion);
    this.composer.render();
  }

  dispose() { this.composer.passes.forEach(pass => pass.dispose()); this.composer.dispose(); }
}
