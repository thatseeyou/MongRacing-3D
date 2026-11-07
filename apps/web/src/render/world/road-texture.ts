import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';
import { seeded } from '../space';

export const ROAD_TILE_M = 16;
const W = 512, H = 1024;

function canvas(draw: (ctx: CanvasRenderingContext2D) => void) {
  const element = document.createElement('canvas');
  element.width = W; element.height = H;
  draw(element.getContext('2d')!);
  return element;
}

function paintStone(ctx: CanvasRenderingContext2D) {
  const random = seeded(3);
  ctx.fillStyle = '#2e2440';
  ctx.fillRect(0, 0, W, H);
  for (let y = 0; y < H; y += 64) for (let x = (y / 64) % 2 ? -48 : 0; x < W; x += 96) {
    const shade = 70 + Math.floor(random() * 26);
    ctx.fillStyle = `rgb(${shade + 6},${shade - 8},${shade + 30})`;
    ctx.fillRect(x + 3, y + 3, 90, 58);
  }
  for (let i = 0; i < 2500; i++) {
    ctx.fillStyle = `rgba(255,220,255,${random() * 0.05})`;
    ctx.fillRect(random() * W, random() * H, 2 + random() * 3, 2 + random() * 3);
  }
}

function paintInlay(ctx: CanvasRenderingContext2D, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 22, H); ctx.fillRect(W - 22, 0, 22, H);
  for (let y = 0; y < H; y += 128) ctx.fillRect(W / 2 - 4, y + 20, 8, 72);
}

function texture(element: HTMLCanvasElement, srgb: boolean) {
  const t = new CanvasTexture(element);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.anisotropy = 8;
  if (srgb) t.colorSpace = SRGBColorSpace;
  return t;
}

export function roadTextures() {
  const map = canvas(ctx => { paintStone(ctx); paintInlay(ctx, '#c99a3c'); });
  const glow = canvas(ctx => { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); paintInlay(ctx, '#ffcf6a'); });
  return { map: texture(map, true), emissive: texture(glow, true) };
}
