import { BoxGeometry, SphereGeometry, TorusGeometry, type Group } from 'three';
import type { CharacterId } from '@mong-racing/shared';
import { characters } from '../../characters';
import { band, braid, crown, knot, pin, ribbon, scalp, twins, type Style } from './hair';
import { common, mesh, type Vec } from './rig-parts';
import { ball, lathe, slab, tube, type Pt } from './shapes';
import type { Outfit } from './wardrobe';

type Hair = (typeof characters)[CharacterId]['hair'];
const FLAT = Math.PI / 2;

// Runs out along the underside and back along the top so both faces of the thin brim render.
const brim = (r: number, y: number): Pt[] => [[0.1, y + 0.012], [r, y - 0.012], [r + 0.006, y - 0.006], [r, y], [0.1, y + 0.03]];

const gat: Style = (g, outfit) => {
  scalp(g, false, false);
  mesh(lathe(brim(0.33, 0.785), 32, false), common.dark, g);
  mesh(lathe([[0.158, 0.79], [0.128, 0.97], [0.118, 0.985], [0, 0.99]], 24, false), common.dark, g);
  mesh(new TorusGeometry(0.158, 0.012, 6, 24), outfit.sash, g, [0, 0.805, 0], [FLAT, 0, 0]);
  const strap: Vec[] = [[-0.17, 0.775, 0.08], [-0.16, 0.62, 0.2], [-0.09, 0.52, 0.225], [0, 0.46, 0.235], [0.09, 0.52, 0.225], [0.16, 0.62, 0.2], [0.17, 0.775, 0.08]];
  tube(strap, 0.006, common.dark, g, false, 5);
  for (const at of strap.slice(1, -1)) ball(0.014, common.gold, g, at, undefined, 8);
};

const plume: Style = (g, outfit) => {
  scalp(g, false, false);
  mesh(lathe(brim(0.27, 0.785), 28, false), common.dark, g);
  mesh(lathe([[0.158, 0.79], [0.16, 0.86], [0.125, 0.94], [0.06, 0.975], [0, 0.98]], 24), common.dark, g);
  mesh(new TorusGeometry(0.16, 0.012, 6, 24), outfit.sash, g, [0, 0.81, 0], [FLAT, 0, 0]);
  ball(0.03, common.gold, g, [0, 0.99, 0]);
  tube([[0, 0.99, 0], [0.03, 1.08, -0.06], [0.06, 1.1, -0.17], [0.07, 1.03, -0.27]], 0.008, common.ivory, g, false, 5);
  mesh(new SphereGeometry(0.065, 12, 9), outfit.sash, g, [0.06, 1.075, -0.2], [-1.1, 0, -0.25], [0.5, 1.9, 0.35]);
  tube([[0, 0.99, 0], [-0.06, 0.96, -0.08], [-0.1, 0.86, -0.12]], 0.01, outfit.sash, g, false, 5);
  ball(0.03, outfit.sash, g, [-0.1, 0.84, -0.12], [1, 1.6, 1]);
};

const cap: Style = (g) => {
  scalp(g, false, false);
  mesh(slab([[0.165, 0.775], [0.14, 0.93], [0.02, 0.975], [-0.13, 0.95], [-0.165, 0.775]], 0.3, 0.03), common.dark, g);
  ball(0.022, common.gold, g, [0, 0.83, 0.16], [1, 1, 0.5]);
  for (const side of [-1, 1]) mesh(new BoxGeometry(0.05, 0.32, 0.012), common.dark, g, [side * 0.05, 0.66, -0.215], [0.12, 0, side * 0.1]);
};

const STYLES: Record<Hair, Style> = { gat, plume, cap, band, knot, pin, braid, ribbon, crown, twins };

export function headdress(id: CharacterId, outfit: Outfit, g: Group) {
  STYLES[characters[id].hair](g, outfit);
}
