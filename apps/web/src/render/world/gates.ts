import {
  AdditiveBlending, CylinderGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, RingGeometry, Sprite, type BufferGeometry,
} from 'three';
import { glowMaterial, haloMaterial, hdr, sceneryMaterial } from '../materials';
import { merge, part } from '../geometry';
import type { CourseSpace } from '../space';
import { arch, type PropModel } from './props';

type Marker = { root: Group; scroll: Mesh; halo: Sprite; ring: Mesh; phase: number };
type GateView = { id: string; markers: Marker[]; consumed: boolean };

const gold = new MeshStandardMaterial({ color: '#ffd166', emissive: hdr('#ffae2e', 1.6), metalness: 0.7, roughness: 0.25 });
const spent = new MeshStandardMaterial({ color: '#8a8794', roughness: 0.8 });
const ringGold = new MeshBasicMaterial({ color: hdr('#ffc94d', 2.2), blending: AdditiveBlending, transparent: true, depthWrite: false });
const halo = haloMaterial('#ffcf5a', 1.6);

function scrollGeometry(): BufferGeometry {
  return merge([
    part(new CylinderGeometry(0.15, 0.15, 0.9, 14), '#ffffff', { rot: [0, 0, Math.PI / 2] }),
    part(new CylinderGeometry(0.22, 0.22, 0.08, 14), '#ffffff', { at: [0.48, 0, 0], rot: [0, 0, Math.PI / 2] }),
    part(new CylinderGeometry(0.22, 0.22, 0.08, 14), '#ffffff', { at: [-0.48, 0, 0], rot: [0, 0, Math.PI / 2] }),
  ]);
}

function marker(space: CourseSpace, scroll: BufferGeometry, ring: BufferGeometry, s: number, d: number, phase: number): Marker {
  const root = new Group(), mesh = new Mesh(scroll, gold), glow = new Sprite(halo), base = new Mesh(ring, ringGold);
  mesh.castShadow = true;
  glow.scale.setScalar(2.4);
  base.rotation.x = -Math.PI / 2; base.position.y = -1.05;
  root.add(mesh, glow, base);
  space.placeOnCourse(root, s, d, 1.1);
  return { root, scroll: mesh, halo: glow, ring: base, phase };
}

export class Gates {
  readonly group = new Group();
  private gates: GateView[] = [];

  constructor(space: CourseSpace) {
    const scroll = scrollGeometry(), ring = new RingGeometry(0.62, 0.86, 40), arches = new Map<number, PropModel>();
    for (const gate of space.course.gates) {
      const width = space.widthAt(gate.s);
      if (!arches.has(width)) arches.set(width, arch(width));
      const model = arches.get(width)!, frame = new Group();
      frame.add(new Mesh(model.body, sceneryMaterial), new Mesh(model.glow!, glowMaterial));
      space.placeOnCourse(frame, gate.s - 1.2, 0);
      const markers = gate.markers.map((m, i) => marker(space, scroll, ring, m.s, m.d, i * 1.7 + gate.s));
      this.group.add(frame, ...markers.map(m => m.root));
      this.gates.push({ id: gate.id, markers, consumed: false });
    }
  }

  update(time: number, consumed: ReadonlySet<string>) {
    for (const gate of this.gates) {
      const used = consumed.has(gate.id);
      for (const m of gate.markers) {
        m.scroll.rotation.y = time * 1.6 + m.phase;
        m.scroll.position.y = Math.sin(time * 2.2 + m.phase) * 0.14;
        m.ring.scale.setScalar(1 + Math.sin(time * 3 + m.phase) * 0.08);
        if (used === gate.consumed) continue;
        m.scroll.material = used ? spent : gold;
        m.halo.visible = m.ring.visible = !used;
      }
      gate.consumed = used;
    }
  }
}
