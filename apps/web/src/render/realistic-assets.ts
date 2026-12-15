import { EquirectangularReflectionMapping, RepeatWrapping, SRGBColorSpace, TextureLoader, type Texture } from 'three';
import type { CourseId } from '@mong-racing/shared';

const loader = new TextureLoader().setPath('/realistic/');

async function panorama(file: string) {
  const texture = await loader.loadAsync(file);
  texture.colorSpace = SRGBColorSpace;
  texture.mapping = EquirectangularReflectionMapping;
  return texture;
}

async function surface(file: string, color = true) {
  const texture = await loader.loadAsync(file);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.anisotropy = 8;
  if (color) texture.colorSpace = SRGBColorSpace;
  return texture;
}

async function road(name: string) {
  const [map, normalMap, arm] = await Promise.all([
    surface(name + '.webp'), surface(name + '-normal.webp', false), surface(name + '-arm.webp', false),
  ]);
  // Gravel Road has an empty roughness channel. Use the material value there.
  return { map, normalMap, aoMap: arm, roughnessMap: name === 'gravel_road' ? null : arm };
}

export type RealisticAssets = {
  sky: Texture; light: Texture; ground: Texture; wood: Texture; leaves: Texture; mask: Texture;
  roads: Record<CourseId, Awaited<ReturnType<typeof road>>>;
  dispose: () => void;
};

export async function loadRealisticAssets(): Promise<RealisticAssets> {
  const [sky, light, ground, wood, leaves, mask, earth, gravel, stone] = await Promise.all([
    panorama('alps.webp'), panorama('light.webp'), surface('grass_path_2.webp'), surface('weathered_planks.webp'),
    surface('leaves-diff.webp'), surface('leaves-alpha.webp', false),
    road('gravel_road'), road('stony_dirt_path'), road('stone_pavers'),
  ]);
  const roads = { 'cloud-road': earth, 'bamboo-pass': gravel, 'moon-lake': stone };
  const textures = new Set([sky, light, ground, wood, leaves, mask, ...Object.values(roads).flatMap(r => Object.values(r))]);
  return { sky, light, ground, wood, leaves, mask, roads, dispose: () => textures.forEach(t => t?.dispose()) };
}
