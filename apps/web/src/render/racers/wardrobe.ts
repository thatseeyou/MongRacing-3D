import { BoxGeometry, MeshStandardMaterial, TorusGeometry, type Group } from 'three';
import type { CharacterId } from '@mong-racing/shared';
import { characters } from '../../characters';
import { common, mesh, type Vec } from './rig-parts';
import { ball, lathe, pleated, tube, type Pt } from './shapes';

const silk = (color: string) => new MeshStandardMaterial({ color, roughness: 0.72 });
export function wardrobe(id: CharacterId) {
  const { top, hem, sash } = characters[id];
  return { top: silk(top), hem: silk(hem), sash: silk(sash) };
}
export type Outfit = ReturnType<typeof wardrobe>;

const DEPTH = 0.92, CHEST = 0.158;
const CUTS = {
  skirt: { waist: 0.33, bottom: -0.09, flare: 0.28, folds: 14, fold: 0.08 },
  coat: { waist: 0.22, bottom: -0.09, flare: 0.21, folds: 10, fold: 0.04 },
  tunic: { waist: 0.22, bottom: 0.01, flare: 0.21, folds: 8, fold: 0.035 },
};
type Cut = (typeof CUTS)[keyof typeof CUTS];

// Hanging trims follow the cloth surface instead of a fixed depth, or a wide skirt swallows them.
function front(c: Cut, x: number, y: number) {
  const r = y > c.waist ? CHEST : CHEST + (c.flare - CHEST) * (c.waist - y) / (c.waist - c.bottom);
  return Math.sqrt(Math.max(0, r * r - x * x)) * DEPTH + 0.016;
}
const drape = (c: Cut, path: [number, number][]): Vec[] => path.map(([x, y]) => [x, y, front(c, x, y)]);

function skirt(c: Cut, outfit: Outfit, g: Group) {
  const { waist, bottom, flare } = c, drop = waist - bottom;
  const hem: Pt[] = [[0, bottom + 0.015], [flare * 0.7, bottom + 0.008], [flare, bottom + 0.004], [flare * 0.985, bottom + drop * 0.22],
    [CHEST + (flare - CHEST) * 0.45, bottom + drop * 0.62], [CHEST + 0.002, waist]];
  mesh(pleated(hem, c.folds, c.fold), outfit.hem, g, [0, 0, 0], [0, 0, 0], [1, 1, DEPTH]);
  const belt: Pt[] = [[0.158, -0.03], [0.173, -0.022], [0.173, 0.022], [0.158, 0.03]];
  mesh(lathe(belt, 24, false), outfit.sash, g, [0, waist, 0], [0, 0, 0], [1, 1, DEPTH]);
  ball(0.03, outfit.sash, g, [0.1, waist, front(c, 0.1, waist)]);
  tube(drape(c, [[0.1, waist], [0.125, waist - 0.09], [0.13, waist - 0.18]]), 0.018, outfit.sash, g);
  tube(drape(c, [[0.1, waist], [0.08, waist - 0.08], [0.085, waist - 0.14]]), 0.016, outfit.sash, g);
}

function collar(c: Cut, bow: boolean, outfit: Outfit, g: Group) {
  tube([[-0.085, 0.49, 0.07], [-0.03, 0.43, 0.138], [0.05, 0.36, 0.142], [0.1, 0.3, 0.118]], 0.02, common.ivory, g);
  tube([[0.085, 0.49, 0.07], [0.05, 0.45, 0.125], [0, 0.41, 0.143]], 0.02, common.ivory, g);
  if (!bow) {
    mesh(new BoxGeometry(0.07, 0.05, 0.02), common.gold, g, [0, c.waist, front(c, 0, c.waist)]);
    return;
  }
  ball(0.022, outfit.sash, g, [0.035, 0.385, 0.156]);
  mesh(new TorusGeometry(0.03, 0.01, 6, 14), outfit.sash, g, [0, 0.392, 0.158], [0, 0, 0.4], [1, 0.6, 1]);
  tube(drape(c, [[0.035, 0.385], [0.06, 0.3], [0.05, 0.2]]), 0.014, outfit.sash, g);
  tube(drape(c, [[0.035, 0.385], [0.085, 0.33], [0.105, 0.25]]), 0.012, outfit.sash, g);
}

export function robe(id: CharacterId, outfit: Outfit, g: Group) {
  const { cut } = characters[id], c = CUTS[cut];
  skirt(c, outfit, g);
  collar(c, cut !== 'tunic', outfit, g);
}
