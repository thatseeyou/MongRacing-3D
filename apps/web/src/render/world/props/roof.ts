import { BoxGeometry, Shape, ShapeGeometry, type BufferGeometry } from 'three';
import { part } from '../../geometry';
import { block, drum } from '../solids';

export type Roof = { width: number; depth: number; rise: number; eave: number };
const TILE = '#34465e', RIDGE = '#2b3346', LIME = '#c9c6cc', WOOD = '#6b3a2a';

// Height of the tile surface above the eave line: a gable along X whose ends sweep upward.
export function roofLift({ width, depth, rise }: Roof, x: number, z: number): number {
  const end = Math.abs(2 * x / width), slope = Math.abs(2 * z / depth);
  return rise * Math.max(0, 1 - slope) ** 1.6 + rise * 0.5 * end ** 4 * (0.5 + slope);
}

const ribsOf = (roof: Roof) => Math.ceil(roof.width / 0.4);

function tiles(roof: Roof): BufferGeometry {
  const { width, depth, eave } = roof, ribs = ribsOf(roof);
  const sheet = new BoxGeometry(width, 0.13, depth, ribs * 2, 1, 8), vertices = sheet.attributes.position!;
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i), tile = Math.round((x / width + 0.5) * ribs * 2) % 2 === 0 ? 0.045 : 0;
    vertices.setY(i, vertices.getY(i) + roofLift(roof, x, vertices.getZ(i)) + tile);
  }
  sheet.computeVertexNormals();
  return part(sheet, TILE, { at: [0, eave, 0] });
}

function ridge(roof: Roof, detailed: boolean): BufferGeometry[] {
  const { width, eave } = roof, n = Math.ceil(width / 0.55), parts: BufferGeometry[] = [];
  const top = (x: number) => eave + roofLift(roof, x, 0) + 0.15;
  for (let i = 0; i < n; i++) {
    const x0 = (i / n - 0.5) * width, x1 = ((i + 1) / n - 0.5) * width, y0 = top(x0), y1 = top(x1);
    const length = Math.hypot(x1 - x0, y1 - y0) + 0.03, at = [(x0 + x1) / 2, (y0 + y1) / 2, 0] as const, tilt = Math.atan2(y1 - y0, x1 - x0);
    parts.push(block([length, 0.24, 0.3], RIDGE, [...at], [0, 0, tilt]));
    if (detailed) parts.push(block([length, 0.06, 0.2], LIME, [at[0], at[1] + 0.15, 0], [0, 0, tilt]));
  }
  for (const side of [-1, 1]) parts.push(block([0.34, 0.5, 0.36], RIDGE, [side * width / 2, top(width / 2) + 0.14, 0], [0, 0, side * 0.4]));
  return parts;
}

function eaveCaps(roof: Roof): BufferGeometry[] {
  const { width, depth, eave } = roof, ribs = ribsOf(roof), parts: BufferGeometry[] = [];
  for (let k = 0; k <= ribs; k++) for (const side of [-1, 1]) {
    const x = (k / ribs - 0.5) * width, z = side * depth / 2;
    parts.push(drum(0.08, 0.08, 0.07, '#51668a', [x, eave + roofLift(roof, x, z) + 0.03, z], 6, [Math.PI / 2, 0, 0]));
  }
  return parts;
}

export function tiledRoof(roof: Roof, detailed: boolean): BufferGeometry[] {
  return [tiles(roof), ...ridge(roof, detailed), ...(detailed ? eaveCaps(roof) : [])];
}

// Rafter ends poking out from `inner` toward the eave on both long sides.
export function rafters(roof: Roof, y: number, inner: number): BufferGeometry[] {
  const { width, depth } = roof, n = Math.ceil(width / 0.45), length = depth / 2 - inner - 0.05, parts: BufferGeometry[] = [];
  for (let i = 0; i < n; i++) for (const side of [-1, 1]) {
    parts.push(block([0.08, 0.08, length], WOOD, [((i + 0.5) / n - 0.5) * width * 0.95, y, side * (inner + length / 2)]));
  }
  return parts;
}

// Fills the open triangle under the tiles at x = ±at, down to `floor`.
export function gables(roof: Roof, at: number, floor: number, color: string): BufferGeometry[] {
  const reach = roof.depth / 2 - 0.12, steps = 8, shape = new Shape();
  shape.moveTo(-reach, floor);
  shape.lineTo(reach, floor);
  for (let i = 0; i <= steps; i++) {
    const z = reach - 2 * reach * i / steps;
    shape.lineTo(z, Math.max(floor + 0.01, roof.eave + roofLift(roof, at, z) - 0.05));
  }
  return [-1, 1].map(side => part(new ShapeGeometry(shape).rotateY(side * Math.PI / 2), color, { at: [side * at, 0, 0] }));
}
