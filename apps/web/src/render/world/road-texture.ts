import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';
import { seeded } from '../math';

export const ROAD_TILE_M = 16;
const W = 512, H = 1024;

function canvas(draw: (ctx: CanvasRenderingContext2D) => void) {
  const element = document.createElement('canvas');
  element.width = W; element.height = H;
  draw(element.getContext('2d')!);
  return element;
}

function flagstone(ctx: CanvasRenderingContext2D, x: number, y: number, shade: number) {
  const face = ctx.createLinearGradient(x, y, x + 34, y + 68);
  face.addColorStop(0, `rgb(${shade + 21},${shade + 13},${shade + 36})`);
  face.addColorStop(0.08, `rgb(${shade + 5},${shade},${shade + 23})`);
  face.addColorStop(1, `rgb(${shade - 5},${shade - 8},${shade + 12})`);
  ctx.fillStyle = face;
  ctx.beginPath();
  ctx.roundRect(x + 1.5, y + 1.5, 125, 61, [5, 2, 4, 3]);
  ctx.fill();
}

function paintStone(ctx: CanvasRenderingContext2D) {
  const random = seeded(3);
  ctx.fillStyle = '#393444';
  ctx.fillRect(0, 0, W, H);
  for (let row = 0; row < H / 64; row++) {
    for (let col = 0; col < 4; col++) {
      const x = col * 128 - (row % 2) * 64;
      const shade = 71 + Math.floor(random() * 13);
      flagstone(ctx, x, row * 64, shade);
      if (x < 0) flagstone(ctx, x + W, row * 64, shade);
    }
  }
  for (let i = 0; i < 9000; i++) {
    ctx.fillStyle = i % 2 ? 'rgba(243,223,208,0.06)' : 'rgba(27,25,43,0.08)';
    ctx.fillRect(random() * W, random() * H, 1 + random() * 5, 1);
  }
}

function paintInlay(ctx: CanvasRenderingContext2D, color: string) {
  ctx.fillStyle = ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  for (const edge of [16, W - 16]) {
    ctx.fillRect(edge - 7, 0, 2, H);
    ctx.fillRect(edge + 5, 0, 2, H);
    for (let y = 0; y < H; y += 32) {
      ctx.beginPath();
      ctx.moveTo(edge, y); ctx.lineTo(edge + 5, y + 16);
      ctx.lineTo(edge, y + 32); ctx.lineTo(edge - 5, y + 16);
      ctx.closePath(); ctx.stroke();
    }
  }
  for (let y = 0; y < H; y += 128) {
    ctx.fillRect(W / 2 - 1.5, y + 16, 3, 54);
    ctx.beginPath();
    ctx.moveTo(W / 2, y + 76); ctx.lineTo(W / 2 + 4, y + 87);
    ctx.lineTo(W / 2, y + 98); ctx.lineTo(W / 2 - 4, y + 87);
    ctx.closePath(); ctx.fill();
  }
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
