import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide, Mesh, ShaderMaterial, Vector3 } from 'three';

const material = (color: Color) => new ShaderMaterial({
  uniforms: { uColor: { value: color } }, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
  vertexShader: 'attribute float aFade; varying float vFade; void main() { vFade = aFade; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: 'uniform vec3 uColor; varying float vFade; void main() { gl_FragColor = vec4(uColor, vFade * vFade); }',
});

// A ribbon that remembers recent world positions; it retracts by dropping old points when inactive.
export class Trail {
  readonly mesh: Mesh;
  private points: { at: Vector3; side: Vector3 }[] = [];
  private positions: Float32Array;
  private fade: Float32Array;

  constructor(color: Color, private width: number, private length = 26) {
    const geometry = new BufferGeometry();
    this.positions = new Float32Array(length * 2 * 3);
    this.fade = new Float32Array(length * 2);
    geometry.setAttribute('position', new BufferAttribute(this.positions, 3));
    geometry.setAttribute('aFade', new BufferAttribute(this.fade, 1));
    const index: number[] = [];
    for (let i = 0; i < length - 1; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    geometry.setIndex(index);
    this.mesh = new Mesh(geometry, material(color));
    this.mesh.frustumCulled = false;
  }

  update(active: boolean, at: Vector3, side: Vector3) {
    if (active) {
      this.points.unshift({ at: at.clone(), side: side.clone() });
      if (this.points.length > this.length) this.points.length = this.length;
    } else this.points.length = Math.max(0, this.points.length - 2);
    this.mesh.visible = this.points.length > 1;
    const v = new Vector3();
    for (let i = 0; i < this.length; i++) {
      const p = this.points[Math.min(i, this.points.length - 1)];
      const k = i < this.points.length ? 1 - i / this.length : 0;
      for (const edge of [0, 1]) {
        if (p) v.copy(p.at).addScaledVector(p.side, (edge ? 1 : -1) * this.width * k); else v.set(0, 0, 0);
        v.toArray(this.positions, (i * 2 + edge) * 3);
        this.fade[i * 2 + edge] = k;
      }
    }
    this.mesh.geometry.attributes.position!.needsUpdate = true;
    this.mesh.geometry.attributes.aFade!.needsUpdate = true;
  }
}
