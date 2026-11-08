import { ACESFilmicToneMapping, DirectionalLight, Group, HemisphereLight, Mesh, PerspectiveCamera, Scene, SRGBColorSpace, WebGLRenderer, type Material } from 'three';
import { CharacterIdSchema, VehicleIdSchema, type CharacterId, type VehicleId } from '@mong-racing/shared';
import { buildVehicle } from './racers/vehicle-models';
import { common } from './racers/rig-parts';
import { rider } from './racers/rider';

const shared = new Set<Material>(Object.values(common));

// One short-lived renderer draws portrait thumbnails so the menu shows the same models as the race.
export function renderThumbnails(color: string): Record<VehicleId | CharacterId, string> {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(2);
  renderer.setSize(200, 150, false);
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.outputColorSpace = SRGBColorSpace;
  const scene = new Scene(), camera = new PerspectiveCamera(28, 4 / 3, 0.1, 50), sun = new DirectionalLight('#fff4e6', 3);
  sun.position.set(3, 5, 4);
  scene.add(new HemisphereLight('#ffe9f4', '#4a3a6a', 1.6), sun);
  const result = {} as Record<VehicleId | CharacterId, string>;
  function capture(id: VehicleId | CharacterId, root: Group) {
    scene.add(root);
    renderer.render(scene, camera);
    result[id] = renderer.domElement.toDataURL('image/png');
    scene.remove(root);
    root.traverse(o => { if (o instanceof Mesh) { o.geometry.dispose(); if (!shared.has(o.material as Material)) (o.material as Material).dispose(); } });
  }
  for (const id of VehicleIdSchema.options) {
    const rig = buildVehicle(id, color);
    rig.root.rotation.y = -0.25;
    camera.position.set(3.2, 2.1, 4.1);
    if (id === 'palanquin') camera.position.multiplyScalar(1.18);
    camera.lookAt(0, id === 'palanquin' ? 1.13 : 0.75, 0);
    capture(id, rig.root);
  }
  camera.position.set(1.04, 1.54, 3.05);
  camera.lookAt(0, 1.17, 0);
  for (const id of CharacterIdSchema.options) {
    const root = new Group();
    rider('segway', id, root);
    capture(id, root);
  }
  renderer.dispose();
  renderer.forceContextLoss();
  return result;
}
