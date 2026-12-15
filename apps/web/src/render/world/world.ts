import { FogExp2, type Scene, type Vector3 } from 'three';
import type { RealisticAssets } from '../realistic-assets';
import type { CourseSpace } from '../space';
import type { Palette } from '../theme';
import { CloudSea } from './cloud-sea';
import { CourseSet } from './course-set';
import { Lights } from './lights';
import { Motes } from './motes';
import { Sky } from './sky';

export class World {
  readonly palette: Palette;
  private realistic: RealisticAssets | null = null;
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

  setRealism(assets: RealisticAssets | null) {
    this.course.setRealism(assets);
    this.realistic = assets;
    this.sky.mesh.visible = this.sea.mesh.visible = this.motes.points.visible = !assets;
    this.scene.background = assets?.sky ?? null;
    this.scene.environment = assets?.light ?? null;
    this.scene.backgroundRotation.y = this.scene.environmentRotation.y = assets ? -0.17 : 0;
    this.scene.backgroundIntensity = assets ? 1.35 : 1;
    this.scene.environmentIntensity = assets ? 1.45 : 1;
  }

  dispose() { this.course.dispose(); }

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
    this.course.setRealism(this.realistic);
    this.scene.add(this.course.group);
  }

  setPointScale(scale: number) { this.motes.setScale(scale); }

  update(s: number, focus: Vector3, camera: Vector3, time: number, dt: number, consumedGates: ReadonlySet<string>) {
    const palette = this.course.theme.paletteAt(s, this.palette);
    if (this.realistic) {
      this.fog.color.set('#a1b5c3');
      this.fog.density = 0.009;
      this.lights.daylight(focus);
      this.course.update(palette, camera, time, consumedGates);
      return;
    }
    this.fog.color.copy(palette.fog);
    this.fog.density = palette.fogDensity;
    this.sky.update(palette, camera, time);
    this.sea.update(palette, camera, time);
    this.lights.update(palette, focus);
    this.course.update(palette, camera, time, consumedGates);
    this.motes.update(dt, time, this.course.theme.sectionAt(s), camera, palette);
  }
}
