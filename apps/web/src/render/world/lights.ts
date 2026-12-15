import { DirectionalLight, HemisphereLight, type Scene, Vector3 } from 'three';
import type { Palette } from '../theme';
import { SUN_DIRECTION } from './sky';

const DAYLIGHT = new Vector3(0.52, 0.67, 0.53).normalize();

export class Lights {
  private hemi = new HemisphereLight('#ffffff', '#444466', 1.0);
  private sun = new DirectionalLight('#ffffff', 2.5);

  constructor(scene: Scene) {
    const shadow = this.sun.shadow;
    shadow.mapSize.set(2048, 2048);
    Object.assign(shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 260 });
    shadow.bias = -0.0004;
    shadow.normalBias = 0.03;
    scene.add(this.hemi, this.sun, this.sun.target);
  }

  setShadows(enabled: boolean) { this.sun.castShadow = enabled; }

  daylight(focus: Vector3) {
    this.sun.target.position.copy(focus);
    this.sun.position.copy(focus).addScaledVector(DAYLIGHT, 120);
    this.sun.color.set('#fff2d8');
    this.sun.intensity = 3.9;
    this.hemi.color.set('#d3e5ff');
    this.hemi.groundColor.set('#b59876');
    this.hemi.intensity = 0.32;
  }

  update(palette: Palette, focus: Vector3) {
    this.sun.target.position.copy(focus);
    this.sun.position.copy(focus).addScaledVector(SUN_DIRECTION, 120);
    this.sun.color.copy(palette.sun);
    this.sun.intensity = palette.sunIntensity;
    this.hemi.intensity = 1;
    this.hemi.color.copy(palette.hemiSky);
    this.hemi.groundColor.copy(palette.hemiGround);
  }
}
