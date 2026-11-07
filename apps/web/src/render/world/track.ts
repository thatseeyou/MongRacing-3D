import { Color, Group, Mesh, MeshStandardMaterial, ShaderMaterial } from 'three';
import type { CourseSpace } from '../space';
import type { Theme } from '../theme';
import { roadTextures, ROAD_TILE_M } from './road-texture';
import { sweep, type Column } from './sweep';

const FROM = -90, PAST_FINISH = 180, STEP = 2;
const neg = (f: (s: number) => number) => (s: number) => -f(s);

const railShader = new ShaderMaterial({
  uniforms: { uTime: { value: 0 } }, vertexColors: true,
  vertexShader: 'varying vec3 vColor; varying vec2 vUv; void main() { vColor = color; vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */`
    uniform float uTime; varying vec3 vColor; varying vec2 vUv;
    void main() {
      float pulse = pow(fract(vUv.y * 0.12 - uTime * 0.9), 10.0);
      gl_FragColor = vec4(vColor * (1.15 + pulse * 4.0), 1.0);
    }`,
});

function railColor(theme: Theme) {
  const palette = theme.createPalette();
  return (s: number): [number, number, number] => theme.paletteAt(s, palette).rail.toArray() as [number, number, number];
}

function road(space: CourseSpace, half: (offset?: number) => (s: number) => number): Mesh {
  const { map, emissive } = roadTextures();
  const material = new MeshStandardMaterial({ map, emissiveMap: emissive, emissive: new Color('#ffcf6a'), emissiveIntensity: 1.1, roughness: 0.45, metalness: 0.05 });
  const columns: Column[] = [{ d: half(), lift: 0, u: 1 }, { d: neg(half()), lift: 0, u: 0 }];
  const mesh = new Mesh(sweep(space, columns, FROM, space.length + PAST_FINISH, STEP, ROAD_TILE_M), material);
  mesh.receiveShadow = true;
  return mesh;
}

function skirt(space: CourseSpace, half: (offset?: number) => (s: number) => number): Mesh {
  const columns: Column[] = [
    { d: neg(half()), lift: 0, u: 0 }, { d: neg(half(0.25)), lift: -1.1, u: 0.2 }, { d: neg(half(-1.6)), lift: -3.4, u: 0.4 },
    { d: half(-1.6), lift: -3.4, u: 0.6 }, { d: half(0.25), lift: -1.1, u: 0.8 }, { d: half(), lift: 0, u: 1 },
  ];
  const material = new MeshStandardMaterial({ color: '#7a5f8c', roughness: 0.9, flatShading: true });
  return new Mesh(sweep(space, columns, FROM, space.length + PAST_FINISH, STEP * 2, 8), material);
}

function rails(space: CourseSpace, half: (offset?: number) => (s: number) => number, theme: Theme): Mesh[] {
  const color = railColor(theme);
  const left: Column[] = [{ d: neg(half(-0.05)), lift: 0, u: 0 }, { d: neg(half(-0.05)), lift: 0.3, u: 0.3 }, { d: neg(half(0.12)), lift: 0.3, u: 0.6 }, { d: neg(half(0.12)), lift: -0.2, u: 1 }];
  const right: Column[] = [{ d: half(0.12), lift: -0.2, u: 0 }, { d: half(0.12), lift: 0.3, u: 0.4 }, { d: half(-0.05), lift: 0.3, u: 0.7 }, { d: half(-0.05), lift: 0, u: 1 }];
  return [left, right].map(columns => new Mesh(sweep(space, columns, FROM, space.length + PAST_FINISH, STEP, 1, color), railShader));
}

export class Track {
  readonly group = new Group();

  constructor(space: CourseSpace, theme: Theme) {
    const half = (offset = 0) => (s: number) => space.widthAt(s) / 2 + offset;
    this.group.add(road(space, half), skirt(space, half), ...rails(space, half, theme));
  }

  update(time: number) { railShader.uniforms.uTime!.value = time; }

}
