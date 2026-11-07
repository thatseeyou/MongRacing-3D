import { Group, type Vector3 } from 'three';
import { disposeTree } from '../dispose';
import type { CourseSpace } from '../space';
import { createTheme, type Palette, type Theme } from '../theme';
import { Gates } from './gates';
import { Landmarks } from './landmarks';
import { Mountains } from './mountains';
import { Obstacles } from './obstacles';
import { Scenery } from './scenery';
import { Track } from './track';

// Everything whose shape depends on the course, so switching courses swaps one group.
export class CourseSet {
  readonly group = new Group();
  readonly theme: Theme;
  private mountains: Mountains;
  private track: Track;
  private landmarks: Landmarks;
  private gates: Gates;
  private obstacles: Obstacles;
  private scenery: Scenery;

  constructor(private space: CourseSpace, low: boolean) {
    this.theme = createTheme(space.course.config.sections);
    this.mountains = new Mountains(56, space);
    this.track = new Track(space, this.theme);
    this.landmarks = new Landmarks(space);
    this.gates = new Gates(space);
    this.obstacles = new Obstacles(space);
    this.scenery = new Scenery(low, space, this.theme);
    this.group.add(this.mountains.mesh, this.track.group, this.landmarks.group, this.gates.group, this.obstacles.group, this.scenery.group);
  }

  setQuality(low: boolean) {
    this.group.remove(this.scenery.group);
    this.scenery.dispose();
    this.scenery = new Scenery(low, this.space, this.theme);
    this.group.add(this.scenery.group);
  }

  update(palette: Palette, camera: Vector3, time: number, consumedGates: ReadonlySet<string>) {
    this.mountains.update(palette, camera);
    this.scenery.update(palette);
    this.track.update(time);
    this.landmarks.update(time);
    this.gates.update(time, consumedGates);
    this.obstacles.update(time);
  }

  dispose() { disposeTree(this.group); }
}
