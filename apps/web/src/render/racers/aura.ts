import {
  AdditiveBlending, CircleGeometry, Color, DoubleSide, Group, IcosahedronGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  PlaneGeometry, RingGeometry, ShaderMaterial, SphereGeometry, type Object3D,
} from 'three';
import { haloTexture, hdr } from '../materials';

export type AuraState = { shield: boolean; cloud: boolean; targeted: boolean; self: boolean };

const shieldMaterial = () => new ShaderMaterial({
  uniforms: { uColor: { value: hdr('#ffd36b', 1.6) }, uTime: { value: 0 } }, transparent: true, depthWrite: false, blending: AdditiveBlending,
  vertexShader: 'varying vec3 vN; varying vec3 vV; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
  fragmentShader: /* glsl */`
    uniform vec3 uColor; uniform float uTime; varying vec3 vN; varying vec3 vV;
    void main() {
      float rim = pow(clamp(1.0 - abs(dot(vN, vV)), 0.0, 1.0), 2.5);
      float hex = 0.5 + 0.5 * sin(vN.y * 30.0 + uTime * 4.0) * sin(vN.x * 30.0 - uTime * 3.0);
      gl_FragColor = vec4(uColor, rim * 0.9 + hex * rim * 0.4);
    }`,
});

const flat = (geometry: CircleGeometry | RingGeometry | PlaneGeometry, color: Color, opacity = 1) => {
  const m = new Mesh(geometry, new MeshBasicMaterial({ color, map: geometry instanceof CircleGeometry ? haloTexture() : null, transparent: true, opacity, blending: AdditiveBlending, depthWrite: false, side: DoubleSide }));
  m.rotation.x = -Math.PI / 2;
  return m;
};

// Visual layers around one racer; holds no game state beyond what the frame passes in.
export class Aura {
  readonly group = new Group();
  private shield: Mesh;
  private cards: Group = new Group();
  private cloud: Group = new Group();
  private selfRing: Mesh;
  private warning: Mesh;
  private glow: Mesh;
  private shadow = new Mesh(new PlaneGeometry(2.7, 4.5), new MeshBasicMaterial({
    color: 0x08060a, map: haloTexture(), transparent: true, depthWrite: false,
  }));

  constructor(color: string) {
    this.shield = new Mesh(new SphereGeometry(1.05, 32, 20), shieldMaterial());
    this.shield.position.y = 0.75;
    const paper = new MeshBasicMaterial({ color: hdr('#fff1c2', 1.8), side: DoubleSide });
    for (let i = 0; i < 4; i++) this.cards.add(new Mesh(new PlaneGeometry(0.22, 0.34), paper));
    const puff = new MeshStandardMaterial({ color: '#ffffff', emissive: new Color('#c9d8ff'), emissiveIntensity: 0.5, flatShading: true, roughness: 1 });
    for (let i = 0; i < 7; i++) {
      const m = new Mesh(new IcosahedronGeometry(0.32 + (i % 3) * 0.08, 1), puff);
      m.position.set(Math.cos(i * 0.9) * 0.55, 0, Math.sin(i * 0.9) * 0.7);
      this.cloud.add(m);
    }
    this.glow = flat(new CircleGeometry(1.5, 32), hdr(color, 1.1), 0.75);
    this.selfRing = flat(new RingGeometry(0.95, 1.12, 48), hdr('#ffe08a', 2.5));
    this.warning = flat(new RingGeometry(1.15, 1.4, 48), hdr('#a66bff', 3));
    this.glow.position.y = this.selfRing.position.y = this.warning.position.y = 0.05;
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.position.y = 0.035;
    this.group.add(this.shadow, this.shield, this.cards, this.cloud, this.glow, this.selfRing, this.warning);
  }

  update(state: AuraState, time: number, realistic: boolean, lift: number) {
    this.shield.visible = this.cards.visible = state.shield;
    (this.shield.material as ShaderMaterial).uniforms.uTime!.value = time;
    this.cards.children.forEach((card, i) => {
      const a = time * 2.4 + i * Math.PI / 2;
      card.position.set(Math.cos(a) * 0.95, 0.8 + Math.sin(time * 3 + i) * 0.15, Math.sin(a) * 0.95);
      card.rotation.y = -a;
    });
    this.cloud.visible = state.cloud;
    this.cloud.rotation.y = time * 0.8;
    this.glow.visible = !realistic;
    this.shadow.visible = realistic;
    this.shadow.material.opacity = 0.96 / (1 + 2.5 * lift);
    this.selfRing.visible = state.self && !realistic;
    this.selfRing.rotation.z = time;
    this.warning.visible = state.targeted;
    this.warning.scale.setScalar(1 + Math.sin(time * 10) * 0.12);
  }

  dispose(visit: (o: Object3D) => void) { this.group.traverse(visit); }
}
