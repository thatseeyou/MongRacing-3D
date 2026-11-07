import { AdditiveBlending, Color, DoubleSide, Group, Mesh, MeshBasicMaterial, RingGeometry, type Euler, type Vector3 } from 'three';

type Wave = { mesh: Mesh; material: MeshBasicMaterial; age: number; duration: number; radius: number };

export class Shockwaves {
  readonly group = new Group();
  private waves: Wave[] = [];
  private geometry = new RingGeometry(0.82, 1, 64);

  constructor(capacity = 24) {
    for (let i = 0; i < capacity; i++) {
      const material = new MeshBasicMaterial({ transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide });
      const mesh = new Mesh(this.geometry, material);
      mesh.visible = false;
      this.group.add(mesh);
      this.waves.push({ mesh, material, age: 1, duration: 1, radius: 1 });
    }
  }

  spawn(at: Vector3, color: Color, radius: number, duration: number, rotation?: Euler) {
    const wave = this.waves.reduce((oldest, w) => (w.age / w.duration > oldest.age / oldest.duration ? w : oldest));
    wave.mesh.position.copy(at);
    if (rotation) wave.mesh.rotation.copy(rotation); else wave.mesh.rotation.set(-Math.PI / 2, 0, 0);
    wave.material.color.copy(color).multiplyScalar(3);
    Object.assign(wave, { age: 0, duration, radius });
    wave.mesh.visible = true;
  }

  update(dt: number) {
    for (const wave of this.waves) {
      if (!wave.mesh.visible) continue;
      wave.age += dt;
      const t = wave.age / wave.duration;
      if (t >= 1) { wave.mesh.visible = false; continue; }
      wave.mesh.scale.setScalar(0.2 + wave.radius * (1 - Math.pow(1 - t, 3)));
      wave.material.opacity = (1 - t) * (1 - t) * 0.7;
    }
  }
}
