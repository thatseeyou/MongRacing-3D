import { Group, type Object3D } from 'three';
import { DEFAULT_CHARACTER, type CharacterId, type VehicleId } from '@mong-racing/shared';
import { batchRigidParts, paint, type Paint } from './rig-parts';
import { finishRig, type RigTextures } from './realistic-rig';
import { roadster } from './vehicles/roadster';
import { rider } from './rider';
import { bicycle } from './vehicles/bicycle';
import type { Builder } from './vehicles/builder';
import { car } from './vehicles/car';
import { carriage } from './vehicles/carriage';
import { horse } from './vehicles/horse';
import { motorcycle } from './vehicles/motorcycle';
import { palanquin } from './vehicles/palanquin';
import { scooter } from './vehicles/scooter';
import { segway } from './vehicles/segway';
import { tuktuk } from './vehicles/tuktuk';
import { wheelchair } from './vehicles/wheelchair';
import type { Wheel } from './wheels';

export type VehicleRig = { root: Group; wheels: Wheel[]; legs: Object3D[]; paint: Paint };

const BUILDERS: Record<VehicleId, Builder> = { car, carriage, bicycle, motorcycle, horse, scooter, tuktuk, palanquin, segway, wheelchair };

export function buildVehicle(kind: VehicleId, color: string, character: CharacterId = DEFAULT_CHARACTER, assets: RigTextures | null = null): VehicleRig {
  const root = new Group(), p = paint(color, !!assets);
  const build = assets && kind === 'car' ? roadster : BUILDERS[kind];
  const rig = build(root, p);
  rider(kind, character, root, !!assets);
  batchRigidParts(root);
  if (assets) finishRig(root, assets.wood);
  return { root, paint: p, ...rig };
}
