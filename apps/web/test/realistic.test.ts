import { Box3, Mesh, MeshPhysicalMaterial, Texture } from 'three';
import { describe, expect, it } from 'vitest';
import { CharacterIdSchema, VehicleIdSchema } from '@mong-racing/shared';
import { buildVehicle } from '../src/render/racers/vehicle-models';
import { common } from '../src/render/racers/rig-parts';

const textures = { wood: new Texture() };

describe('realistic vehicle rigs', () => {
  it.each(VehicleIdSchema.options)('preserves the animated parts and contact height of %s', kind => {
    const character = CharacterIdSchema.options[VehicleIdSchema.options.indexOf(kind)];
    const original = buildVehicle(kind, '#ff5a5f', character);
    const realistic = buildVehicle(kind, '#ff5a5f', character, textures);
    expect(realistic.legs).toHaveLength(original.legs.length);
    expect(realistic.wheels).toHaveLength(original.wheels.length);
    for (const { pivot, radius } of realistic.wheels) {
      expect(pivot.parent).toBe(realistic.root);
      expect(Math.abs(pivot.position.y - radius)).toBeLessThan(0.08);
    }
    expect(new Box3().setFromObject(realistic.root).isEmpty()).toBe(false);
    expect(realistic.paint.body).toBeInstanceOf(MeshPhysicalMaterial);
    expect(realistic.paint.body).not.toBe(original.paint.body);
    expect(common.wood.map).toBeNull();
  });

  it('keeps the original car available after assembling the roadster', () => {
    const create = (assets: typeof textures | null = null) => buildVehicle('car', '#ff5a5f', 'seonbi', assets);
    const before = create(), detailed = create(textures), restored = create();
    const bounds = (rig: typeof before) => new Box3().setFromObject(rig.root);
    expect(bounds(restored)).toEqual(bounds(before));
    expect(bounds(detailed).max.z).toBeGreaterThan(bounds(before).max.z);
    detailed.root.traverse(part => {
      if (part instanceof Mesh) expect(part.receiveShadow).toBe(true);
    });
  });
});
