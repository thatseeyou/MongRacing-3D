import { Color } from 'three';
import type { CourseConfig } from '@mong-racing/shared';
import { smoothstep } from './math';

export type Palette = {
  skyTop: Color; skyHorizon: Color; fog: Color; sun: Color; hemiSky: Color; hemiGround: Color;
  rail: Color; mote: Color; cloud: Color; cloudShadow: Color; mountain: Color;
  fogDensity: number; sunIntensity: number; stars: number; aurora: number;
};

const palette = (p: Record<keyof Palette, string | number>): Palette =>
  Object.fromEntries(Object.entries(p).map(([k, v]) => [k, typeof v === 'string' ? new Color(v) : v])) as Palette;

const SECTIONS: Record<string, Palette> = {
  village: palette({ skyTop: '#2c3f8f', skyHorizon: '#ffb98c', fog: '#eab49c', sun: '#ffd2a1', hemiSky: '#ffe6cc', hemiGround: '#5d4c74',
    rail: '#ffb347', mote: '#ffae5c', cloud: '#fff1e6', cloudShadow: '#b68aa6', mountain: '#7c6a9c',
    fogDensity: 0.0026, sunIntensity: 2.1, stars: 0.12, aurora: 0 }),
  'flower-bridge': palette({ skyTop: '#3f7fd6', skyHorizon: '#ffd3e2', fog: '#f3c6d8', sun: '#fff3e6', hemiSky: '#fff0f6', hemiGround: '#6a5a8a',
    rail: '#ff7fbf', mote: '#ffb6d3', cloud: '#fff6fb', cloudShadow: '#c79bc0', mountain: '#9a86c0',
    fogDensity: 0.0024, sunIntensity: 2.4, stars: 0, aurora: 0 }),
  bamboo: palette({ skyTop: '#174a57', skyHorizon: '#a6e3cc', fog: '#79bba8', sun: '#e6fff2', hemiSky: '#d8fff0', hemiGround: '#2c4a48',
    rail: '#5dffc2', mote: '#d9ff6b', cloud: '#e6fff6', cloudShadow: '#5e9a90', mountain: '#3f7a74',
    fogDensity: 0.0055, sunIntensity: 1.6, stars: 0.05, aurora: 0.15 }),
  'cloud-garden': palette({ skyTop: '#140c40', skyHorizon: '#ff9a62', fog: '#c58796', sun: '#ffc174', hemiSky: '#ffd9b0', hemiGround: '#3b2a5c',
    rail: '#ffd65c', mote: '#ffe38a', cloud: '#ffe2d0', cloudShadow: '#8a5a8a', mountain: '#5a3f7a',
    fogDensity: 0.0022, sunIntensity: 2.0, stars: 1, aurora: 0.9 }),
  'maple-pass': palette({ skyTop: '#3b4fa0', skyHorizon: '#ffb070', fog: '#e9a07a', sun: '#ffd9a8', hemiSky: '#ffe2c4', hemiGround: '#6a3a3a',
    rail: '#ff6a3d', mote: '#ff8a4a', cloud: '#fff0e0', cloudShadow: '#c0806e', mountain: '#a0525a',
    fogDensity: 0.003, sunIntensity: 2.2, stars: 0, aurora: 0 }),
  'moonlit-lake': palette({ skyTop: '#060c2e', skyHorizon: '#3b5ca8', fog: '#2c3f72', sun: '#cfe0ff', hemiSky: '#9fb8ff', hemiGround: '#1c2244',
    rail: '#8fd0ff', mote: '#bfe6ff', cloud: '#c9d6ff', cloudShadow: '#3a4a80', mountain: '#2a3566',
    fogDensity: 0.0028, sunIntensity: 1.3, stars: 1, aurora: 0.6 }),
};

export type Theme = ReturnType<typeof createTheme>;

export function createTheme(sections: CourseConfig['sections']) {
  const ordered = sections.map(section => {
    const found = SECTIONS[section.id];
    if (!found) throw new Error(`no palette for section: ${section.id}`);
    return found;
  });
  const boundaries = sections.slice(1).map(section => section.startS);
  return {
    createPalette: (): Palette => palette(Object.fromEntries(Object.entries(ordered[0]!)
      .map(([k, v]) => [k, v instanceof Color ? `#${v.getHexString()}` : v])) as Record<keyof Palette, string | number>),
    paletteAt(s: number, out: Palette): Palette {
      copyPalette(ordered[0]!, out);
      boundaries.forEach((boundary, index) => blendPalette(out, ordered[index + 1]!, smoothstep(boundary - 70, boundary + 70, s)));
      return out;
    },
    sectionAt: (s: number): string => (sections.find(section => s < section.endS) ?? sections.at(-1)!).id,
  };
}

function copyPalette(from: Palette, to: Palette) {
  for (const key of Object.keys(from) as (keyof Palette)[]) {
    const value = from[key];
    if (value instanceof Color) (to[key] as Color).copy(value); else (to as Record<string, unknown>)[key] = value;
  }
}

function blendPalette(to: Palette, target: Palette, t: number) {
  if (t <= 0) return;
  for (const key of Object.keys(target) as (keyof Palette)[]) {
    const value = target[key];
    if (value instanceof Color) (to[key] as Color).lerp(value, t);
    else (to as unknown as Record<string, number>)[key] = (to[key] as number) + (value - (to[key] as number)) * t;
  }
}
