import { Color, Group, Mesh, Vector3, type Material, type Object3D, type Sprite } from 'three';
import type { RigTextures } from './realistic-rig';
import type { CourseSpace } from '../space';
import { Trail } from '../fx/trail';
import type { RacerVisual } from '../types';
import { Aura } from './aura';
import { disposeNameplate, nameplate } from './nameplate';
import { common, RACER_COLORS } from './rig-parts';
import { buildVehicle, type VehicleRig } from './vehicle-models';

const JUMP_HEIGHT = 1.6;
const LEAN: Record<RacerVisual['vehicle'], number> = { car: 0.035, carriage: 0.03, bicycle: 0.1, motorcycle: 0.12, horse: 0.05, scooter: 0.09,
  tuktuk: 0.045, palanquin: 0.025, segway: 0.07, wheelchair: 0.035 };
const REAR = [new Vector3(0.42, 0.45, -0.95), new Vector3(-0.42, 0.45, -0.95)];
const SHARED = new Set<Material>(Object.values(common));
const keyOf = (v: RacerVisual) => `${v.vehicle}|${v.character}|${v.name}|${v.number}|${v.self}`;

export class RacerActor {
  readonly group = new Group();
  readonly key: string;
  private body = new Group();
  private rig: VehicleRig;
  private plate: Sprite;
  private aura: Aura;
  private trails: Trail[];
  private spin = 0;
  private lift = 0;
  private side = new Vector3();
  private rear = new Vector3();

  private realistic: boolean;

  constructor(private model: RacerVisual, private trailLayer: Object3D, assets: RigTextures | null) {
    const v = model;
    this.realistic = !!assets;
    this.key = keyOf(v);
    const color = RACER_COLORS[(v.number - 1) % RACER_COLORS.length]!;
    this.rig = buildVehicle(v.vehicle, color, v.character, assets);
    this.aura = new Aura(color);
    this.plate = nameplate(v.number, v.name, color, v.self);
    this.plate.position.y = v.vehicle === 'horse' || v.vehicle === 'carriage' || v.vehicle === 'palanquin' ? 2.75 : 2.3;
    this.body.add(this.rig.root);
    this.group.add(this.body, this.aura.group, this.plate);
    this.trails = [new Color(2.2, 3.4, 3.6), new Color(3.2, 3.2, 3.6)].map(c => new Trail(c, 0.12));
    this.trails.forEach(t => trailLayer.add(t.mesh));
  }

  setRealism(assets: RigTextures | null) {
    const { vehicle, character, number } = this.model;
    const color = RACER_COLORS[(number - 1) % RACER_COLORS.length]!;
    const next = buildVehicle(vehicle, color, character, assets);
    this.body.remove(this.rig.root);
    disposeMeshes(this.rig.root);
    this.rig = next;
    this.body.add(this.rig.root);
    this.realistic = !!assets;
  }

  matches(v: RacerVisual) { return keyOf(v) === this.key; }
  get position() { return this.group.position; }

  update(space: CourseSpace, v: RacerVisual, dt: number, time: number) {
    this.group.visible = !v.hidden;
    this.plate.visible = !this.realistic || !v.self;
    this.lift += ((v.cloud ? 0.5 : 0) - this.lift) * Math.min(1, dt * 6);
    space.placeOnCourse(this.group, v.s, v.d);
    const moving = v.vS > 0.5;
    const bob = moving && !v.air ? Math.abs(Math.sin(time * 11 + v.number)) * (this.realistic ? 0.009 : 0.04) : 0;
    this.body.position.y = this.lift + bob + Math.sin(Math.PI * v.air) * JUMP_HEIGHT;
    this.body.rotation.z += (Math.max(-0.35, Math.min(0.35, v.vD * LEAN[v.vehicle]!)) - this.body.rotation.z) * Math.min(1, dt * 8);
    this.body.visible = !v.protect || Math.floor(time * 14) % 2 === 0;
    this.spin += v.vS * dt;
    for (const w of this.rig.wheels) w.pivot.rotation.x = this.spin / w.radius;
    this.rig.legs.forEach((leg, i) => { leg.rotation.x = moving ? Math.sin(this.spin * 1.6 + [0, Math.PI, Math.PI * 0.5, Math.PI * 1.5][i]!) * 0.75 : 0; });
    this.aura.update({ shield: v.shield, cloud: v.cloud, targeted: v.targeted, self: v.self }, time, this.realistic, this.body.position.y);
    this.updateTrails(space, v);
  }

  private updateTrails(space: CourseSpace, v: RacerVisual) {
    this.group.updateMatrixWorld(true);
    space.lateralAxis(v.s, this.side);
    this.trails.forEach((trail, i) => trail.update((v.wind || v.draft) && !v.hidden, this.body.localToWorld(this.rear.copy(REAR[i]!)), this.side));
  }

  sampleRear(out: Vector3) { return this.body.localToWorld(out.copy(REAR[0]!).setX(0)); }

  dispose() {
    this.trails.forEach(t => { this.trailLayer.remove(t.mesh); t.mesh.geometry.dispose(); (t.mesh.material as Material).dispose(); });
    disposeNameplate(this.plate);
    disposeMeshes(this.group);
  }
}

function disposeMeshes(root: Object3D) {
  root.traverse(o => {
    if (!(o instanceof Mesh)) return;
    o.geometry.dispose();
    if (!SHARED.has(o.material as Material)) (o.material as Material).dispose();
  });
}
