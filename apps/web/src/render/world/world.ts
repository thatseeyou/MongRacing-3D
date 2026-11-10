import { FogExp2, type Scene, type Vector3 } from 'three';
import type { CourseSpace } from '../space';
import type { Palette } from '../theme';
import { CloudSea } from './cloud-sea';
import { CourseSet } from './course-set';
import { Lights } from './lights';
import { Motes } from './motes';
import { Sky } from './sky';

export class World {
  readonly palette: Palette;
  private fog = new FogExp2(0xffffff, 0.004);
  private sky = new Sky();
  private sea = new CloudSea();
  private lights: Lights;
  private motes: Motes;
  private course: CourseSet;

  constructor(private scene: Scene, private low: boolean, private space: CourseSpace) {
    scene.fog = this.fog;
    this.lights = new Lights(scene);
    this.motes = new Motes(low ? 260 : 700);
    this.course = new CourseSet(space, low);
    this.palette = this.course.theme.createPalette();
    scene.add(this.sky.mesh, this.sea.mesh, this.course.group, this.motes.points);
    this.lights.setShadows(!low);
  }

  setCourse(space: CourseSpace) {
    this.space = space;
    this.rebuild();
  }

  // Quality changes more than the scenery (gate arches, lake, bridge), so the whole course set is rebuilt.
  setQuality(low: boolean) {
    this.low = low;
    this.rebuild();
    this.lights.setShadows(!low);
  }

  private rebuild() {
    this.scene.remove(this.course.group);
    this.course.dispose();
    this.course = new CourseSet(this.space, this.low);
    this.scene.add(this.course.group);
  }

  setPointScale(scale: number) { this.motes.setScale(scale); }

  update(s: number, focus: Vector3, camera: Vector3, time: number, dt: number, consumedGates: ReadonlySet<string>) {
    const palette = this.course.theme.paletteAt(s, this.palette);
    this.fog.color.copy(palette.fog);
    this.fog.density = palette.fogDensity;
    this.sky.update(palette, camera, time);
    this.sea.update(palette, camera, time);
    this.lights.update(palette, focus);
    this.course.update(palette, camera, time, consumedGates);
    this.motes.update(dt, time, this.course.theme.sectionAt(s), camera, palette);
  }
}
