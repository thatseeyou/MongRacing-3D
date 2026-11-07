import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, NormalBlending, Points, ShaderMaterial, Vector3 } from 'three';

export type Emit = {
  at: Vector3; count: number; color: Color; color2?: Color; speed: number; spread?: number; up?: number;
  size: [number, number]; life: [number, number]; gravity?: number; drag?: number; velocity?: Vector3;
};

export function pointMaterial(additive: boolean): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { uScale: { value: 500 } }, transparent: true, depthWrite: false,
    blending: additive ? AdditiveBlending : NormalBlending,
    vertexShader: /* glsl */`
      attribute float aSize; attribute float aAlpha; attribute vec3 aColor; uniform float uScale;
      varying vec3 vColor; varying float vAlpha;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = min(aSize * uScale / max(0.1, -mv.z), 128.0);
        vColor = aColor; vAlpha = aAlpha * smoothstep(0.8, 3.5, -mv.z);
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vColor; varying float vAlpha;
      void main() {
        float a = smoothstep(0.5, 0.05, length(gl_PointCoord - 0.5)) * vAlpha;
        if (a < 0.003) discard;
        gl_FragColor = vec4(vColor, a);
      }`,
  });
}

export function pointGeometry(capacity: number) {
  const geometry = new BufferGeometry();
  const attr = (name: string, size: number) => { const a = new BufferAttribute(new Float32Array(capacity * size), size); geometry.setAttribute(name, a); return a.array as Float32Array; };
  return { geometry, position: attr('position', 3), color: attr('aColor', 3), size: attr('aSize', 1), alpha: attr('aAlpha', 1) };
}

const range = ([a, b]: [number, number]) => a + Math.random() * (b - a);
const c = new Color();

export class Particles {
  readonly points: Points;
  private buffers;
  private velocity: Float32Array; private life: Float32Array; private maxLife: Float32Array; private baseSize: Float32Array;
  private gravity: Float32Array; private drag: Float32Array;
  private cursor = 0;

  constructor(private capacity: number, additive: boolean) {
    this.buffers = pointGeometry(capacity);
    [this.velocity, this.life, this.maxLife, this.baseSize, this.gravity, this.drag] =
      [capacity * 3, capacity, capacity, capacity, capacity, capacity].map(n => new Float32Array(n)) as [Float32Array, Float32Array, Float32Array, Float32Array, Float32Array, Float32Array];
    this.points = new Points(this.buffers.geometry, pointMaterial(additive));
    this.points.frustumCulled = false;
  }

  setScale(scale: number) { (this.points.material as ShaderMaterial).uniforms.uScale!.value = scale; }

  emit(e: Emit) {
    for (let n = 0; n < e.count; n++) {
      const i = this.cursor, spread = e.spread ?? 0;
      this.cursor = (this.cursor + 1) % this.capacity;
      const dir = new Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(e.speed * (0.4 + Math.random() * 0.6));
      if (e.velocity) dir.add(e.velocity);
      dir.y += e.up ?? 0;
      this.velocity.set([dir.x, dir.y, dir.z], i * 3);
      this.buffers.position.set([e.at.x + (Math.random() - 0.5) * spread, e.at.y + (Math.random() - 0.5) * spread, e.at.z + (Math.random() - 0.5) * spread], i * 3);
      c.copy(e.color);
      if (e.color2) c.lerp(e.color2, Math.random());
      this.buffers.color.set([c.r, c.g, c.b], i * 3);
      this.life[i] = this.maxLife[i] = range(e.life);
      this.baseSize[i] = range(e.size);
      this.gravity[i] = e.gravity ?? 0; this.drag[i] = e.drag ?? 1;
    }
  }

  update(dt: number) {
    const { position, size, alpha } = this.buffers;
    for (let i = 0; i < this.capacity; i++) {
      if (this.life[i] <= 0) { if (alpha[i]) alpha[i] = size[i] = 0; continue; }
      this.life[i] -= dt;
      const k = Math.max(0, this.life[i] / this.maxLife[i]), damp = Math.max(0, 1 - this.drag[i] * dt);
      this.velocity[i * 3] *= damp; this.velocity[i * 3 + 1] = this.velocity[i * 3 + 1] * damp - this.gravity[i] * dt; this.velocity[i * 3 + 2] *= damp;
      for (let a = 0; a < 3; a++) position[i * 3 + a] += this.velocity[i * 3 + a] * dt;
      alpha[i] = Math.min(1, k * 2.5) * Math.min(1, (1 - k) * 14 + 0.25);
      size[i] = this.baseSize[i] * (0.35 + 0.65 * k);
    }
    for (const name of ['position', 'aSize', 'aAlpha', 'aColor']) this.buffers.geometry.attributes[name].needsUpdate = true;
  }

  dispose() { this.buffers.geometry.dispose(); (this.points.material as ShaderMaterial).dispose(); }
}
