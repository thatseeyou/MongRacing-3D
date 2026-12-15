import { Group, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, SphereGeometry, TorusGeometry, type Material, type Texture } from 'three';
import { common, mesh, rod } from './rig-parts';
import { ball, lathe, tube } from './shapes';
import type { Outfit } from './wardrobe';

export type RigTextures = { wood: Texture };

export function helmet(body: Group, outfit: Outfit) {
  rod([0, 0.445, 0], [0, 0.6, 0.015], 0.064, common.dark, body);
  const shell = new MeshPhysicalMaterial({ color: outfit.hem.color, clearcoat: 1, roughness: 0.24, metalness: 0.35 });
  const visor = new MeshStandardMaterial({ color: '#354057', roughness: 0.09, metalness: 0.86, envMapIntensity: 3 });
  const g = new Group();
  body.add(g);
  g.position.set(0, 0.656, 0.024);
  g.rotation.x = -body.rotation.x * 0.78;
  mesh(lathe([[0.084, -0.13], [0.133, -0.085], [0.151, 0.01], [0.133, 0.085], [0.08, 0.133], [0, 0.153]], 32),
    shell, g, [0, 0, 0], [0, 0, 0], [0.91, 1, 1.08]);
  mesh(new SphereGeometry(0.16, 32, 10, 0.27, Math.PI - 0.54, 1.27, 0.67), visor, g, [0, 0, 0.012], [0, 0, 0], [0.9, 1, 1.05]);
  mesh(new TorusGeometry(0.111, 0.011, 6, 32), common.tire, g, [0, -0.112, 0], [Math.PI / 2, 0, 0], [0.91, 1.08, 1]);
  for (const side of [-1, 1]) {
    ball(0.018, common.metal, g, [side * 0.133, 0, 0.054], [0.36, 1, 1]);
    const x = side * 0.03;
    tube([[x, -0.094, -0.128], [x, 0, -0.157], [x, 0.096, -0.13], [x, 0.15, 0], [x, 0.06, 0.148]], 0.006, outfit.sash, g);
  }
}

export function finishRig(root: Group, wood: Texture) {
  const replacements = new Map<Material, Material>();
  const replace = (source: MeshStandardMaterial, options: Partial<MeshStandardMaterial>) => {
    const copy = source.clone();
    Object.assign(copy, options);
    replacements.set(source, copy);
  };
  replace(common.wood, { map: wood, roughness: 0.6 });
  replace(common.gold, { emissiveIntensity: 0, envMapIntensity: 2, roughness: 0.23 });
  replace(common.metal, { roughness: 0.17, envMapIntensity: 2.2 });
  replace(common.glass, { opacity: 0.3, envMapIntensity: 2.6 });
  replace(common.dark, { roughness: 0.48 });
  root.traverse(part => {
    if (!(part instanceof Mesh)) return;
    part.receiveShadow = true;
    part.material = replacements.get(part.material) ?? part.material;
  });
}
