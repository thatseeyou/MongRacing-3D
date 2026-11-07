import { AdditiveBlending, CanvasTexture, Color, MeshBasicMaterial, MeshStandardMaterial, SpriteMaterial } from 'three';
import { radialTexture } from './geometry';

// Colors above 1.0 are intentional: they push glowing parts past the bloom threshold in the HDR buffer.
export const hdr = (color: string | Color, power: number) => (color instanceof Color ? color.clone() : new Color(color)).multiplyScalar(power);

export const sceneryMaterial = new MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85 });
export const glowMaterial = new MeshBasicMaterial({ vertexColors: true, color: hdr('#ffffff', 2.2) });

let halo: CanvasTexture | null = null;
export function haloTexture(): CanvasTexture {
  halo ??= new CanvasTexture(radialTexture());
  return halo;
}

export function haloMaterial(color: string | Color, power = 2): SpriteMaterial {
  return new SpriteMaterial({ map: haloTexture(), color: hdr(color, power), blending: AdditiveBlending, depthWrite: false, transparent: true });
}
