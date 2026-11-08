import { Color, CylinderGeometry, IcosahedronGeometry, OctahedronGeometry, Quaternion, Shape, ShapeGeometry, Vector3, type BufferGeometry } from 'three';
import { jitter, merge, part } from '../geometry';
import { seeded } from '../math';
import type { PropModel } from './props';

const UP = new Vector3(0, 1, 0);
const TAU = Math.PI * 2;

function branch(from: Vector3, to: Vector3, base: number, tip: number, color: string) {
  const direction = to.clone().sub(from);
  const geometry = new CylinderGeometry(tip, base, direction.length(), 6);
  geometry.applyQuaternion(new Quaternion().setFromUnitVectors(UP, direction.normalize()));
  return part(geometry, color, { at: from.clone().lerp(to, 0.5).toArray() });
}

function outline(points: [number, number][]) {
  const shape = new Shape();
  points.forEach(([x, y], i) => i ? shape.lineTo(x, y) : shape.moveTo(x, y));
  shape.closePath();
  return new ShapeGeometry(shape).toNonIndexed();
}

const blossom = outline(Array.from({ length: 20 }, (_, i) => {
  const radius = [0.34, 1, 0.84, 1][i % 4]!;
  const angle = i * TAU / 20 + Math.PI / 2;
  return [Math.cos(angle) * radius, Math.sin(angle) * radius];
}));
const maple = outline([[0, -0.5], [-0.68, -0.35], [-0.38, -0.15], [-1, 0.35], [-0.4, 0.19], [-0.58, 0.84],
  [-0.18, 0.44], [0, 1.15], [0.18, 0.44], [0.58, 0.84], [0.4, 0.19], [1, 0.35], [0.38, -0.15], [0.68, -0.35]]);
const fan = outline([[0, -0.6], [-0.85, 0.2], [-0.96, 0.55], [-0.64, 0.9], [-0.22, 1], [0, 0.7],
  [0.22, 1], [0.64, 0.9], [0.96, 0.55], [0.85, 0.2]]);

const crowns = {
  cherry: { leaf: blossom, shade: '#bf6a83', sun: '#ffe3df', accent: '#fff2de', width: 1.16, height: 0.77, spread: 1.17 },
  maple: { leaf: maple, shade: '#a93c32', sun: '#ef742e', accent: '#ffab46', width: 1.45, height: 0.44, spread: 1.38 },
  golden: { leaf: fan, shade: '#ac792e', sun: '#efc648', accent: '#ffe988', width: 1.0, height: 0.90, spread: 0.84 },
};
type Species = keyof typeof crowns;

function crown(at: Vector3, species: Species, seed: number, detailed: boolean) {
  const random = seeded(seed);
  const style = crowns[species], size = 0.75 + random() * 0.33;
  const radius = size * style.width, height = size * style.height;
  const geometry = jitter(new IcosahedronGeometry(1, 1), 0.23, random);
  const core = part(geometry, '#ffffff', { scale: [radius, height, radius] });
  const pos = core.getAttribute('position'), colors = core.getAttribute('color');
  const shade = new Color(style.shade), sun = new Color(style.sun), tint = new Color();
  for (let i = 0; i < pos.count; i++) {
    const t = Math.min(1, Math.max(0, 0.48 + 0.43 * pos.getY(i) / height + 0.14 * pos.getX(i) / radius));
    tint.copy(shade).lerp(sun, t);
    colors.setXYZ(i, tint.r, tint.g, tint.b);
  }
  const pieces = [core];
  for (let i = 0, count = detailed ? 9 : 2; i < count; i++) {
    const angle = i * 2.4 + random() * 0.55, y = random() * 1.5 - 0.65;
    const ring = Math.sqrt(1 - y * y);
    const leaf = style.leaf.clone().rotateZ(random() - 0.5).rotateX(-Math.asin(y)).rotateY(angle);
    pieces.push(part(leaf, i % 3 ? style.sun : style.accent, {
      at: [Math.sin(angle) * ring * radius, y * height, Math.cos(angle) * ring * radius],
      scale: size * (0.17 + random() * 0.12),
    }));
  }
  return merge(pieces).translate(at.x, at.y, at.z);
}

export function broadleafTree(species: Species, seed: number, detailed: boolean): PropModel {
  const random = seeded(seed), wood = species === 'cherry' ? '#654452' : '#6b4b38';
  const base = new Vector3(), fork = new Vector3(random() - 0.5, 1.45, random() - 0.5);
  const top = fork.clone().add(new Vector3(-0.24, 1.45, 0.28));
  const body = [branch(base, fork, 0.39, 0.25, wood), branch(fork, top, 0.26, 0.16, wood)];
  for (let i = 0; i < 4; i++) {
    const a = i * TAU / 4 + random() * 0.45;
    const root = new Vector3(0.7 * Math.cos(a), 0.045, 0.7 * Math.sin(a));
    body.push(branch(root, base.clone().lerp(fork, 0.28), 0.06, 0.19, wood));
  }
  const glow: BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    const angle = i * 2.4 + random() * 0.5;
    const spread = (2.1 - i * 0.17) * crowns[species].spread;
    const start = fork.clone().lerp(top, i / 5);
    const elbow = start.clone().add(new Vector3(Math.cos(angle) * spread * 0.52, 0.55, Math.sin(angle) * spread * 0.52));
    body.push(branch(start, elbow, 0.17 - i * 0.013, 0.09, wood));
    for (const offset of [-0.48, 0.48]) {
      const tip = elbow.clone().add(new Vector3(Math.cos(angle + offset) * 0.98, 0.62 + random() * 0.62, Math.sin(angle + offset) * 0.98));
      body.push(branch(elbow, tip, 0.096, 0.036, wood), crown(tip, species, Math.floor(random() * 1e6), detailed));
      if (species === 'golden' && offset > 0) {
        const fruit = tip.clone().add(new Vector3(0, -1.02, 0));
        body.push(branch(tip, fruit, 0.024, 0.014, wood));
        glow.push(part(new IcosahedronGeometry(0.12), '#ffdf80', { at: fruit.toArray(), scale: [1, 1.5, 1] }));
      }
    }
  }
  return { body: merge(body), glow: glow.length ? merge(glow) : undefined };
}

function bambooSpray(y: number, yaw: number, detailed: boolean) {
  const twig = branch(new Vector3(), new Vector3(1.28, 0.42, 0), 0.036, 0.012, '#64784b');
  const pieces = [twig];
  for (let i = 0, count = detailed ? 7 : 3; i < count; i++) {
    const t = (i + 1) / count, side = i % 2 ? 1 : -1;
    const blade = new OctahedronGeometry(1).scale(0.48, 0.054, 0.125);
    blade.rotateZ(-0.25 - t * 0.25).rotateY(side * 0.62);
    pieces.push(part(blade, i % 3 ? '#628e57' : '#99b767', { at: [1.12 * t + 0.29, 0.36 * t - 0.08, -side * 0.17] }));
  }
  return merge(pieces).rotateY(yaw).translate(0, y, 0);
}

export function bambooGrove(seed: number, detailed: boolean): PropModel {
  const random = seeded(seed), stems = [];
  for (let i = 0; i < 7; i++) {
    const x = (random() - 0.5) * 3.4, z = (random() - 0.5) * 3.4, h = 8 + random() * 7;
    const lean = (random() - 0.5) * 0.16;
    const stem = [part(new CylinderGeometry(0.075, 0.12, h, 6), i % 2 ? '#698955' : '#95b86b', { at: [0, h / 2, 0] })];
    for (let n = 1.6; n < h; n += 1.6) {
      stem.push(part(new CylinderGeometry(0.115, 0.125, 0.09, 6), '#536747', { at: [0, n, 0] }));
      if (n > h * 0.42) stem.push(bambooSpray(n, random() * TAU, detailed));
    }
    stems.push(merge(stem).rotateZ(lean).translate(x, 0, z));
  }
  return { body: merge(stems) };
}
