import { Group, type Vector3 } from 'three';
import { disposeTree } from '../dispose';
import type { CourseSpace } from '../space';
import { createTheme, type Palette, type Theme } from '../theme';
import { Gates } from './gates';
import { Landmarks } from './landmarks';
import { Mountains } from './mountains';
import { Obstacles } from './obstacles';
import { Scenery } from './scenery';
import type { RealisticAssets } from '../realistic-assets';
import { valley } from './valley';
import { Track } from './track';

// Everything whose shape depends on the course, so switching courses swaps one group.
export class CourseSet {
  readonly group = new Group();
  readonly theme: Theme;
  private dream = new Group();
  private valley?: ReturnType<typeof valley>;
  private mountains: Mountains;
  private landmarks: Landmarks;
  private gates: Gates;
  private obstacles: Obstacles;
  private scenery: Scenery;

  constructor(private space: CourseSpace, private low: boolean) {
    this.theme = createTheme(space.course.config.sections);
    this.mountains = new Mountains(56, space);
    const track = new Track(space);
    this.landmarks = new Landmarks(space, !low);
    this.gates = new Gates(space, !low);
    this.obstacles = new Obstacles(space);
    this.scenery = new Scenery(low, space, this.theme);
    this.dream.add(this.mountains.mesh, track.group, this.scenery.group);
    this.group.add(this.dream, this.landmarks.group, this.gates.group, this.obstacles.group);
  }

  setRealism(assets: RealisticAssets | null) {
    if (assets && !this.valley) {
      this.valley = valley(this.space, this.theme, this.low, assets);
      this.group.add(this.valley.group);
    }
    if (this.valley) this.valley.group.visible = !!assets;
    this.dream.visible = !assets;
  }

  update(palette: Palette, camera: Vector3, time: number, consumedGates: ReadonlySet<string>) {
    if (this.dream.visible) {
      this.mountains.update(palette, camera);
      this.scenery.update(palette);
    } else this.valley?.update(camera);
    this.landmarks.update(time);
    this.gates.update(time, consumedGates);
    this.obstacles.update(time);
  }

  dispose() { disposeTree(this.group); }
}
