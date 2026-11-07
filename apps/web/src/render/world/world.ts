import { FogExp2, type Scene, type Vector3 } from 'three';
import { createPalette, paletteAt } from '../theme';
import { CloudSea } from './cloud-sea';
import { Gates } from './gates';
import { Landmarks } from './landmarks';
import { Lights } from './lights';
import { Motes } from './motes';
import { Mountains } from './mountains';
import { Obstacles } from './obstacles';
import { Scenery } from './scenery';
import { Sky } from './sky';
import { Track } from './track';

export class World {
  readonly palette = createPalette();
  private fog = new FogExp2(0xffffff, 0.004);
  private sky = new Sky();
  private sea = new CloudSea();
  private mountains = new Mountains(56);
  private lights: Lights;
  private track = new Track();
  private landmarks = new Landmarks();
  private gates = new Gates();
  private obstacles = new Obstacles();
  private motes: Motes;
  private scenery: Scenery;

  constructor(private scene: Scene, low: boolean) {
    scene.fog = this.fog;
    this.lights = new Lights(scene);
    this.scenery = new Scenery(low);
    this.motes = new Motes(low ? 260 : 700);
    scene.add(this.sky.mesh, this.sea.mesh, this.mountains.mesh, this.track.group, this.landmarks.group, this.gates.group,
      this.obstacles.group, this.scenery.group, this.motes.points);
    this.lights.setShadows(!low);
  }

  setQuality(low: boolean) {
    this.scene.remove(this.scenery.group);
    this.scenery.dispose();
    this.scenery = new Scenery(low);
    this.scene.add(this.scenery.group);
    this.lights.setShadows(!low);
  }

  setPointScale(scale: number) { this.motes.setScale(scale); }

  update(s: number, focus: Vector3, camera: Vector3, time: number, dt: number, consumedGates: ReadonlySet<string>) {
    const palette = paletteAt(s, this.palette);
    this.fog.color.copy(palette.fog);
    this.fog.density = palette.fogDensity;
    this.sky.update(palette, camera, time);
    this.sea.update(palette, camera, time);
    this.mountains.update(palette, camera);
    this.lights.update(palette, focus);
    this.scenery.update(palette);
    this.track.update(time);
    this.landmarks.update(time);
    this.gates.update(time, consumedGates);
    this.obstacles.update(time);
    this.motes.update(dt, time, s, camera, palette);
  }
}
