import { TorusGeometry, type BufferGeometry } from 'three';
import { merge, part } from '../geometry';
import { block, drum, lathe, type Pt, type Vec } from './solids';

const KNOB: Pt[] = [[0.05, 0], [0.09, 0.03], [0.11, 0.08], [0.07, 0.12], [0.05, 0.16], [0.09, 0.2], [0, 0.25]];
const SIDEWAYS: Vec = [0, 0, Math.PI / 2];

// Pickup marker: a rolled scroll lying along X, tied with a bow, with a length of paper let down in front.
export function scrollGeometry(): BufferGeometry {
  const parts = [drum(0.15, 0.15, 0.9, '#ffffff', [0, 0, 0], 14, SIDEWAYS), drum(0.03, 0.03, 0.8, '#ffffff', [0, -0.5, 0.15], 8, SIDEWAYS), block([0.74, 0.36, 0.014], '#ffffff', [0, -0.32, 0.15])];
  for (const side of [-1, 1]) {
    parts.push(
      drum(0.22, 0.22, 0.07, '#ffffff', [side * 0.48, 0, 0], 14, SIDEWAYS),
      part(lathe(KNOB, 8), '#ffffff', { at: [side * 0.51, 0, 0], rot: [0, 0, -side * Math.PI / 2] }),
      part(new TorusGeometry(0.075, 0.022, 5, 10), '#ffffff', { at: [side * 0.085, 0.2, 0], rot: [0.5, 0, side * 0.5] }),
      block([0.05, 0.26, 0.016], '#ffffff', [side * 0.07, 0.02, -0.17], [0.25, 0, side * 0.3]),
    );
  }
  parts.push(part(new TorusGeometry(0.165, 0.035, 6, 14), '#ffffff', { rot: [0, Math.PI / 2, 0] }));
  return merge(parts);
}
