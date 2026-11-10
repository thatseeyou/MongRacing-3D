import { Color, IcosahedronGeometry, Shape, ShapeGeometry, Vector3, type BufferGeometry } from 'three';
import { jitter, merge, part } from '../../geometry';
import { seeded } from '../../math';
import { limb, rock } from '../solids';
import type { PropModel } from './model';

const TAU = Math.PI * 2;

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
type Style = typeof crowns[Species];

// Leaves face outward along `yaw`, measured from +Z like the crown surface they sit on.
function leafAt(style: Style, at: [number, number, number], yaw: number, pitch: number, scale: number, accent: boolean, random: () => number) {
  const leaf = style.leaf.clone().rotateZ(random() - 0.5).rotateX(-pitch).rotateY(yaw);
  return part(leaf, accent ? style.accent : style.sun, { at, scale });
}

function crown(at: Vector3, species: Species, seed: number, detailed: boolean) {
  const random = seeded(seed), style = crowns[species], size = 0.75 + random() * 0.33;
  const radius = size * style.width, height = size * style.height;
  const core = part(jitter(new IcosahedronGeometry(1, 1), 0.23, random), '#ffffff', { scale: [radius, height, radius] });
  const pos = core.getAttribute('position'), colors = core.getAttribute('color');
  const shade = new Color(style.shade), sun = new Color(style.sun), tint = new Color();
  for (let i = 0; i < pos.count; i++) {
    const t = Math.min(1, Math.max(0, 0.48 + 0.43 * pos.getY(i) / height + 0.14 * pos.getX(i) / radius));
    tint.copy(shade).lerp(sun, t);
    colors.setXYZ(i, tint.r, tint.g, tint.b);
  }
  const pieces = [core];
  const surface = (angle: number, y: number, k = 1): [number, number, number] =>
    [Math.sin(angle) * Math.sqrt(1 - y * y) * radius * k, y * height * k, Math.cos(angle) * Math.sqrt(1 - y * y) * radius * k];
  for (let i = 0, count = detailed ? 12 : 2; i < count; i++) {
    const angle = i * 2.4 + random() * 0.55, y = random() * 1.5 - 0.65;
    pieces.push(leafAt(style, surface(angle, y), angle, Math.asin(y), size * (0.17 + random() * 0.12), i % 3 === 0, random));
  }
  // Smaller lobes break the single-blob silhouette.
  if (detailed) for (let i = 0; i < 3; i++) {
    const y = random() * 0.9 - 0.25;
    pieces.push(part(rock(0.42, random), y > 0.2 ? style.sun : style.shade, { at: surface(i * 2.1 + random() * 0.8, y, 0.8), scale: [radius, height, radius] }));
  }
  return merge(pieces).translate(at.x, at.y, at.z);
}

function twigs(tip: Vector3, heading: number, style: Style, wood: string, random: () => number): BufferGeometry[] {
  const parts: BufferGeometry[] = [];
  for (const turn of [-0.9, 1.1]) {
    const a = heading + turn + random() * 0.4, reach = 1.08 * style.width;
    const end = tip.clone().add(new Vector3(Math.cos(a) * reach, 0.2 + random() * 0.6, Math.sin(a) * reach));
    parts.push(limb(tip, end, 0.034, 0.012, wood, 4));
    for (const k of [-1, 1]) {
      const yaw = Math.PI / 2 - a + k * 0.5;
      parts.push(leafAt(style, [end.x + Math.sin(yaw) * 0.1, end.y, end.z + Math.cos(yaw) * 0.1], yaw, random() * 0.6, 0.2 + random() * 0.08, k > 0, random));
    }
  }
  return parts;
}

function trunk(fork: Vector3, top: Vector3, wood: string, detailed: boolean, random: () => number): BufferGeometry[] {
  const bend = new Vector3(fork.x * 0.7 + 0.12, 0.75, fork.z * 0.7 - 0.1), radial = detailed ? 8 : 6;
  const parts = [limb(new Vector3(), bend, 0.39, 0.31, wood, radial), limb(bend, fork, 0.31, 0.25, wood, radial), limb(fork, top, 0.26, 0.16, wood, radial)];
  for (let i = 0, count = detailed ? 6 : 4; i < count; i++) {
    const a = i * TAU / count + random() * 0.45;
    parts.push(limb(new Vector3(0.7 * Math.cos(a), 0.045, 0.7 * Math.sin(a)), bend.clone().multiplyScalar(0.55), 0.06, 0.19, wood));
  }
  if (detailed) parts.push(part(rock(0.13, random), wood, { at: [bend.x + 0.24, 0.9, bend.z] }), part(rock(0.1, random), wood, { at: [fork.x - 0.18, 1.3, fork.z + 0.1] }));
  return parts;
}

function litter(style: Style, random: () => number): BufferGeometry[] {
  return Array.from({ length: 10 }, (_, i) => {
    const a = random() * TAU, r = 0.6 + random() * 1.8;
    const leaf = style.leaf.clone().rotateX(-Math.PI / 2).rotateY(random() * TAU);
    return part(leaf, i % 3 ? style.sun : style.shade, { at: [Math.cos(a) * r, 0.03, Math.sin(a) * r], scale: 0.13 + random() * 0.06 });
  });
}

export function broadleafTree(species: Species, seed: number, detailed: boolean): PropModel {
  const random = seeded(seed), wood = species === 'cherry' ? '#654452' : '#6b4b38', style = crowns[species];
  const fork = new Vector3(random() - 0.5, 1.45, random() - 0.5), top = fork.clone().add(new Vector3(-0.24, 1.45, 0.28));
  const body = trunk(fork, top, wood, detailed, random), glow: BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    const angle = i * 2.4 + random() * 0.5, spread = (2.1 - i * 0.17) * style.spread;
    const start = fork.clone().lerp(top, i / 5);
    const elbow = start.clone().add(new Vector3(Math.cos(angle) * spread * 0.52, 0.55, Math.sin(angle) * spread * 0.52));
    body.push(limb(start, elbow, 0.17 - i * 0.013, 0.09, wood));
    for (const offset of [-0.48, 0.48]) {
      const tip = elbow.clone().add(new Vector3(Math.cos(angle + offset) * 0.98, 0.62 + random() * 0.62, Math.sin(angle + offset) * 0.98));
      body.push(limb(elbow, tip, 0.096, 0.036, wood), crown(tip, species, Math.floor(random() * 1e6), detailed));
      if (detailed) body.push(...twigs(tip, angle + offset, style, wood, random));
      if (species === 'golden' && offset > 0) {
        const fruit = tip.clone().add(new Vector3(0, -1.02, 0));
        body.push(limb(tip, fruit, 0.024, 0.014, wood));
        glow.push(part(new IcosahedronGeometry(0.12), '#ffdf80', { at: fruit.toArray(), scale: [1, 1.5, 1] }));
      }
    }
  }
  if (detailed) body.push(...litter(style, random));
  return { body: merge(body), glow: glow.length ? merge(glow) : undefined };
}
