import type { Group, Object3D } from 'three';
import type { Paint } from '../rig-parts';
import type { Wheel } from '../wheels';

export type Builder = (root: Group, p: Paint) => { wheels: Wheel[]; legs: Object3D[] };
