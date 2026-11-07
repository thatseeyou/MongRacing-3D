import { BufferAttribute, BufferGeometry, Color, Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export type Place = { at?: [number, number, number]; rot?: [number, number, number]; scale?: number | [number, number, number] };
const matrix = new Matrix4();

// Every part is converted to non-indexed with a color attribute so mergeGeometries always sees matching layouts.
export function part(geometry: BufferGeometry, color: string | Color, place: Place = {}): BufferGeometry {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  const scale = typeof place.scale === 'number' ? [place.scale, place.scale, place.scale] : place.scale ?? [1, 1, 1];
  matrix.compose(new Vector3(...(place.at ?? [0, 0, 0])), new Quaternion().setFromEuler(new Euler(...(place.rot ?? [0, 0, 0]))), new Vector3(...scale));
  g.applyMatrix4(matrix);
  const c = color instanceof Color ? color : new Color(color);
  const colors = new Float32Array(g.attributes.position!.count * 3);
  for (let i = 0; i < colors.length; i += 3) { colors[i] = c.r; colors[i + 1] = c.g; colors[i + 2] = c.b; }
  g.setAttribute('color', new BufferAttribute(colors, 3));
  return g;
}

export function merge(parts: BufferGeometry[]): BufferGeometry {
  const merged = mergeGeometries(parts);
  if (!merged) throw new Error('geometry merge failed');
  parts.forEach(p => p.dispose());
  return merged;
}

export function jitter(geometry: BufferGeometry, amount: number, random: () => number): BufferGeometry {
  const position = geometry.attributes.position!;
  const moved = new Map<string, [number, number, number]>();
  for (let i = 0; i < position.count; i++) {
    const key = `${position.getX(i).toFixed(3)},${position.getY(i).toFixed(3)},${position.getZ(i).toFixed(3)}`;
    if (!moved.has(key)) moved.set(key, [(random() - 0.5) * amount, (random() - 0.5) * amount, (random() - 0.5) * amount]);
    const [dx, dy, dz] = moved.get(key)!;
    position.setXYZ(i, position.getX(i) + dx, position.getY(i) + dy, position.getZ(i) + dz);
  }
  geometry.computeVertexNormals();
  return geometry;
}

export function radialTexture(size = 128): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.25, 'rgba(255,255,255,0.55)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  return canvas;
}
