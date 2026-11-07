import { CanvasTexture, LinearFilter, SRGBColorSpace, Sprite, SpriteMaterial } from 'three';

const W = 512, H = 128;

function draw(ctx: CanvasRenderingContext2D, number: number, name: string, color: string, self: boolean) {
  ctx.clearRect(0, 0, W, H);
  ctx.font = '600 52px "Pretendard", "Apple SD Gothic Neo", "Noto Sans KR", system-ui, sans-serif';
  const label = self ? `${name} · 나` : name;
  const width = Math.min(W - 8, ctx.measureText(label).width + 132);
  const x = (W - width) / 2;
  ctx.fillStyle = self ? 'rgba(255, 214, 102, 0.95)' : 'rgba(18, 14, 38, 0.72)';
  ctx.beginPath(); ctx.roundRect(x, 18, width, 88, 44); ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.arc(x + 46, 62, 32, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(number), x + 46, 64);
  ctx.textAlign = 'left';
  ctx.fillStyle = self ? '#2a1a00' : '#fff';
  ctx.fillText(label, x + 92, 64, width - 108);
}

export function nameplate(number: number, name: string, color: string, self: boolean): Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  draw(canvas.getContext('2d')!, number, name, color, self);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.minFilter = LinearFilter;
  const sprite = new Sprite(new SpriteMaterial({ map: texture, depthTest: false, transparent: true }));
  sprite.scale.set(2.6, 0.65, 1);
  sprite.renderOrder = 10;
  return sprite;
}

export function disposeNameplate(sprite: Sprite) {
  sprite.material.map?.dispose();
  sprite.material.dispose();
}
