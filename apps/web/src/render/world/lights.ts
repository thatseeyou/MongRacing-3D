import { DirectionalLight, HemisphereLight, type Scene, type Vector3 } from 'three';
import type { Palette } from '../theme';
import { SUN_DIRECTION } from './sky';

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

  update(palette: Palette, focus: Vector3) {
    this.sun.target.position.copy(focus);
    this.sun.position.copy(focus).addScaledVector(SUN_DIRECTION, 120);
    this.sun.color.copy(palette.sun);
    this.sun.intensity = palette.sunIntensity;
    this.hemi.color.copy(palette.hemiSky);
    this.hemi.groundColor.copy(palette.hemiGround);
  }
}
