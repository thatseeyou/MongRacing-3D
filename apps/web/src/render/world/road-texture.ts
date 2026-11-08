import { CanvasTexture, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace } from 'three';
import type { CourseId } from '@mong-racing/shared';
import { seeded } from '../math';

export const ROAD_TILE_M = 16;
const W = 512, H = 1024, TAU = Math.PI * 2;
type Brush = CanvasRenderingContext2D;
type Random = () => number;

function texture(width: number, height: number, paint: (ctx: Brush) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  paint(canvas.getContext('2d')!);
  const map = new CanvasTexture(canvas);
  map.wrapS = map.wrapT = RepeatWrapping;
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

function ground(ctx: Brush, base: string, random: Random) {
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 175; i++) {
    const x = random() * W, y = random() * H, r = 12 + random() * 67;
    const color = i % 2 ? '63,52,42' : '235,217,178';
    for (const cy of [y - H, y, y + H]) {
      if (cy + r < 0 || cy - r > H) continue;
      const wash = ctx.createRadialGradient(x, cy, 0, x, cy, r);
      wash.addColorStop(0, `rgba(${color},0.22)`);
      wash.addColorStop(1, `rgba(${color},0)`);
      ctx.fillStyle = wash;
      ctx.fillRect(x - r, cy - r, r * 2, r * 2);
    }
  }
}

function grain(ctx: Brush, random: Random) {
  for (let i = 0; i < 18000; i++) {
    ctx.fillStyle = i % 2 ? 'rgba(255,240,212,0.16)' : 'rgba(46,35,30,0.15)';
    ctx.fillRect(random() * W, random() * H, 0.7 + random() * 2, 0.8 + random());
  }
}

function pebbles(ctx: Brush, random: Random, count: number, size: number, palette: string[]) {
  for (let i = 0; i < count; i++) {
    const x = random() * W, y = random() * H, r = (0.2 + random() ** 2) * size;
    const stone = new Path2D();
    for (let k = 0; k < 6; k++) {
      const a = (k + random() * 0.48) * TAU / 6;
      const dx = Math.cos(a) * r, dy = Math.sin(a) * r * 0.82;
      if (k === 0) stone.moveTo(dx, dy); else stone.lineTo(dx, dy);
    }
    stone.closePath();
    const face = palette[Math.floor(random() * palette.length)]!;
    const wrappedY = y < r ? y + H : y - H;
    for (const cy of [y, wrappedY]) {
      if (cy + r * 2 < 0 || cy - r > H) continue;
      ctx.save(); ctx.translate(x, cy);
      ctx.fillStyle = 'rgba(44,37,30,0.4)'; ctx.fill(stone);
      ctx.translate(-r * 0.08, -r * 0.23);
      ctx.fillStyle = face; ctx.fill(stone); ctx.restore();
    }
  }
}

function earth(ctx: Brush, random: Random) {
  ground(ctx, '#b18a63', random);
  for (const center of [0.36, 0.64]) {
    for (const width of [34, 23, 12]) {
      ctx.beginPath();
      for (let y = -16; y <= H + 16; y += 8) {
        const phase = y * TAU / H;
        const x = W * center + 5 * Math.sin(phase) + 2 * Math.sin(phase * 3 + center);
        if (y === -16) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.lineWidth = width; ctx.strokeStyle = 'rgba(99,71,49,0.075)'; ctx.stroke();
    }
  }
  pebbles(ctx, random, 780, 3.5, ['#a68869', '#bda080', '#91765e']);
}

function gravel(ctx: Brush, random: Random) {
  ground(ctx, '#8a8172', random);
  pebbles(ctx, random, 13500, 5, ['#aaa593', '#998d7c', '#7e8279', '#b6ab99', '#77776e', '#a19f91']);
}

function flagstones(ctx: Brush, random: Random) {
  ground(ctx, '#676d64', random);
  const rowHeight = 32;
  for (let y = 0; y < H; y += rowHeight) {
    let x = -random() * 64;
    while (x < W) {
      const width = 39 + random() * 45, chip = 2 + random() * 4;
      const shade = Math.floor(109 + random() * 23);
      const face = ctx.createLinearGradient(0, y, 0, y + rowHeight);
      face.addColorStop(0, `rgb(${shade + 31},${shade + 43},${shade + 48})`);
      face.addColorStop(0.10, `rgb(${shade},${shade + 15},${shade + 23})`);
      face.addColorStop(1, `rgb(${shade - 5},${shade + 8},${shade + 16})`);
      ctx.fillStyle = face;
      ctx.beginPath(); ctx.moveTo(x + chip, y + 1); ctx.lineTo(x + width - 3, y + 1);
      ctx.lineTo(x + width - 1, y + 5); ctx.lineTo(x + width - 2, y + rowHeight - 3);
      ctx.lineTo(x + width - chip, y + rowHeight - 1); ctx.lineTo(x + 1, y + rowHeight - 2);
      ctx.lineTo(x + 1, y + chip); ctx.closePath(); ctx.fill();
      x += width;
    }
  }
}

const surfaces = {
  'cloud-road': { paint: earth, edge: '#977c60', roughness: 1 },
  'bamboo-pass': { paint: gravel, edge: '#797968', roughness: 0.97 },
  'moon-lake': { paint: flagstones, edge: '#778492', roughness: 0.75 },
} satisfies Record<CourseId, { paint: (ctx: Brush, random: Random) => void; edge: string; roughness: number }>;

export function roadMaterial(courseId: CourseId) {
  const surface = surfaces[courseId];
  const map = texture(W, H, ctx => {
    const random = seeded(152);
    surface.paint(ctx, random);
    grain(ctx, random);
  });
  return new MeshStandardMaterial({ map, roughness: surface.roughness });
}

export function curbMaterial(courseId: CourseId) {
  const map = texture(32, 128, ctx => {
    ctx.fillStyle = surfaces[courseId].edge;
    ctx.fillRect(0, 0, 32, 128);
    const random = seeded(21);
    for (let i = 0; i < 350; i++) {
      ctx.fillStyle = i % 2 ? '#ffffff16' : '#19171420';
      ctx.fillRect(random() * 32, random() * 128, 1, 2);
    }
    ctx.fillStyle = '#373634'; ctx.fillRect(0, 0, 32, 3);
    ctx.fillStyle = '#e7d8bf60'; ctx.fillRect(0, 3, 32, 2);
  });
  return new MeshStandardMaterial({ map, roughness: 0.95 });
}
