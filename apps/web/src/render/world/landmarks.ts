import { CanvasTexture, Group, Mesh, MeshBasicMaterial, PlaneGeometry } from 'three';
import type { CourseSpace } from '../space';
import { glowMaterial, sceneryMaterial } from '../materials';
import { bridge } from './bridge';
import { lake } from './lake';
import { FinishPortal } from './portal';
import { arch } from './props/arch';

function checker(): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 32;
  const ctx = canvas.getContext('2d')!;
  for (let x = 0; x < 16; x++) for (let y = 0; y < 2; y++) {
    ctx.fillStyle = (x + y) % 2 ? '#1d1a2e' : '#fff6e0';
    ctx.fillRect(x * 16, y * 16, 16, 16);
  }
  return new CanvasTexture(canvas);
}

function line(space: CourseSpace, s: number, texture: CanvasTexture): Group {
  const group = new Group(), plane = new Mesh(new PlaneGeometry(space.widthAt(s), 1.6), new MeshBasicMaterial({ map: texture, polygonOffset: true, polygonOffsetFactor: -2 }));
  plane.rotation.x = -Math.PI / 2;
  group.add(plane);
  space.placeOnCourse(group, s, 0, 0.03);
  return group;
}

function startArch(space: CourseSpace, detailed: boolean): Group {
  const group = new Group(), model = arch(space.widthAt(0), detailed);
  const body = new Mesh(model.body, sceneryMaterial);
  body.castShadow = true;
  group.add(body, new Mesh(model.glow!, glowMaterial));
  space.placeOnCourse(group, -1.5, 0);
  return group;
}

export class Landmarks {
  readonly group = new Group();
  private portal: FinishPortal;

  constructor(space: CourseSpace, detailed: boolean) {
    const texture = checker(), sections = space.course.config.sections;
    this.portal = new FinishPortal(space);
    this.group.add(line(space, 1, texture), line(space, space.length, texture), startArch(space, detailed), this.portal.group);
    for (const section of sections.filter(s => s.id === 'flower-bridge' || s.id === 'moonlit-lake')) {
      this.group.add(lake(space, (section.startS + section.endS) / 2 + 10, detailed));
    }
    for (const section of sections.filter(s => s.id === 'flower-bridge')) this.group.add(...bridge(space, section, detailed));
  }

  update(time: number) { this.portal.update(time); }
}
