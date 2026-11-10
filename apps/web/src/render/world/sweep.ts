import { BufferAttribute, BufferGeometry, Vector3 } from 'three';
import type { CourseSpace } from '../space';

export type Column = { d: (s: number) => number; lift: number | ((s: number) => number); u: number };

// Rows run along s, columns across the road; columns must go right→left as seen from above for outward-facing quads.
export function sweep(space: CourseSpace, columns: Column[], from: number, to: number, step: number, vLength: number, color?: (s: number) => [number, number, number]): BufferGeometry {
  const rows = Math.ceil((to - from) / step) + 1, k = columns.length;
  const positions = new Float32Array(rows * k * 3), uvs = new Float32Array(rows * k * 2);
  const colors = color ? new Float32Array(rows * k * 3) : null;
  const p = new Vector3();
  for (let r = 0; r < rows; r++) {
    const s = Math.min(to, from + r * step), rgb = color?.(s);
    columns.forEach((column, c) => {
      const i = r * k + c;
      space.coursePoint(s, column.d(s), typeof column.lift === 'number' ? column.lift : column.lift(s), p).toArray(positions, i * 3);
      uvs[i * 2] = column.u; uvs[i * 2 + 1] = s / vLength;
      if (colors && rgb) colors.set(rgb, i * 3);
    });
  }
  const index: number[] = [];
  for (let r = 0; r < rows - 1; r++) for (let c = 0; c < k - 1; c++) {
    const a = r * k + c, b = a + 1, n = a + k, m = n + 1;
    index.push(a, n, b, b, n, m);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new BufferAttribute(uvs, 2));
  if (colors) geometry.setAttribute('color', new BufferAttribute(colors, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}
