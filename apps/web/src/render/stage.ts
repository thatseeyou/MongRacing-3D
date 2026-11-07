import { ACESFilmicToneMapping, PCFShadowMap, PerspectiveCamera, Scene, SRGBColorSpace, WebGLRenderer } from 'three';

export class Stage {
  readonly renderer: WebGLRenderer;
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(60, 1, 0.1, 4200);

  constructor(host: HTMLElement) {
    this.renderer = new WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false });
    const r = this.renderer;
    r.toneMapping = ACESFilmicToneMapping;
    r.toneMappingExposure = 0.92;
    r.outputColorSpace = SRGBColorSpace;
    r.shadowMap.type = PCFShadowMap;
    r.domElement.setAttribute('aria-label', '청운길 3D 주행 화면');
    host.appendChild(r.domElement);
  }

  get canvas() { return this.renderer.domElement; }

  resize(width: number, height: number, pixelRatio: number) {
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
  }

  dispose() {
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
