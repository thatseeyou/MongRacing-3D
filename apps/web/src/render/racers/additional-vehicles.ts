import { CapsuleGeometry, ConeGeometry, CylinderGeometry, Group, SphereGeometry, TorusGeometry } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { batchRigidParts, common, mesh, rod, wheel, type Paint } from './rig-parts';
import { rider } from './rider';

const panel = (width: number, height: number, depth: number) => new RoundedBoxGeometry(width, height, depth, 2, 0.06);

export function tuktuk(root: Group, p: Paint) {
  mesh(panel(1.12, 0.14, 1.65), p.body, root, [0, 0.39, -0.06]);
  mesh(panel(1.08, 0.31, 0.42), p.body, root, [0, 0.58, -0.63]);
  mesh(panel(0.98, 0.11, 0.42), common.dark, root, [0, 0.78, -0.56]);
  mesh(panel(1, 0.31, 0.1), common.ivory, root, [0, 0.94, -0.77]);
  mesh(panel(0.4, 0.12, 0.32), common.dark, root, [0, 0.64, 0.19]);
  for (const x of [-0.51, 0.51]) {
    rod([x, 0.51, -0.75], [x, 1.56, -0.75], 0.032, common.metal, root);
    rod([x, 0.48, 0.60], [x, 1.56, 0.45], 0.03, common.metal, root);
    rod([x, 0.77, -0.78], [x, 0.77, -0.3], 0.035, common.gold, root);
  }
  mesh(panel(1.23, 0.12, 1.65), p.body, root, [0, 1.62, -0.13]);
  mesh(panel(1.25, 0.045, 1.66), common.ivory, root, [0, 1.57, -0.13]);
  rod([0, 0.25, 0.91], [0, 0.99, 0.54], 0.06, common.metal, root);
  rod([-0.24, 1, 0.53], [0.24, 1, 0.53], 0.03, common.dark, root);
  mesh(new SphereGeometry(0.13, 12, 8), common.headlight, root, [0, 0.76, 0.75]);
  rider('tuktuk', p, root, [0, 0.69, 0.15], 0.08);
  const wheels = [-0.55, 0.55].map(x => wheel(root, [x, 0.25, -0.53], 0.25, 'disc'));
  wheels.push(wheel(root, [0, 0.25, 0.91], 0.25, 'disc'));
  return { wheels, legs: [] };
}

function porter(root: Group, z: number) {
  const body = new Group();
  body.position.z = z;
  root.add(body);
  mesh(new CapsuleGeometry(0.15, 0.28, 4, 10), common.ivory, body, [0, 0.74, 0]);
  mesh(new SphereGeometry(0.155, 12, 8), common.skin, body, [0, 1.12, 0]);
  mesh(new CylinderGeometry(0.14, 0.16, 0.09, 12), common.dark, body, [0, 1.23, 0]);
  mesh(new CylinderGeometry(0.157, 0.157, 0.045, 12), common.wood, body, [0, 1.19, 0]);
  const legs = [-1, 1].map(side => {
    const x = side * 0.1, leg = new Group();
    leg.position.set(x, 0.57, 0);
    body.add(leg);
    rod([0, 0, 0], [0, -0.46, 0], 0.068, common.dark, leg);
    mesh(panel(0.13, 0.10, 0.21), common.wood, leg, [0, -0.51, 0.03]);
    rod([x, 0.91, 0], [side * 0.21, 0.76, 0.12], 0.055, common.ivory, body);
    rod([side * 0.21, 0.76, 0.12], [side * 0.19, 0.96, 0.19], 0.045, common.skin, body);
    batchRigidParts(leg);
    return leg;
  });
  batchRigidParts(body);
  return legs;
}

export function palanquin(root: Group, p: Paint) {
  for (const x of [-0.19, 0.19]) rod([x, 0.96, -1.55], [x, 0.96, 1.55], 0.048, common.wood, root);
  mesh(panel(0.85, 0.15, 1.02), p.body, root, [0, 1.01, 0]);
  mesh(panel(0.67, 0.12, 0.41), common.ivory, root, [0, 1.16, -0.1]);
  for (const x of [-0.38, 0.38]) {
    for (const z of [-0.43, 0.43]) rod([x, 1.06, z], [x, 2.16, z], 0.035, common.wood, root);
    rod([x, 1.40, -0.43], [x, 1.40, 0.43], 0.04, common.gold, root);
  }
  mesh(panel(0.98, 0.075, 1.14), common.gold, root, [0, 2.16, 0]);
  mesh(new ConeGeometry(0.77, 0.28, 4), p.body, root, [0, 2.33, 0], [0, Math.PI / 4, 0], [1, 1, 1.08]);
  rider('palanquin', p, root, [0, 1.23, -0.1], 0.02);
  return { wheels: [], legs: [...porter(root, 1.11), ...porter(root, -1.11)] };
}

export function segway(root: Group, p: Paint) {
  mesh(panel(0.8, 0.14, 0.48), p.body, root, [0, 0.26, 0]);
  for (const x of [-0.17, 0.17]) mesh(panel(0.22, 0.035, 0.36), common.dark, root, [x, 0.35, 0]);
  rod([0, 0.29, 0.20], [0, 1.23, 0.27], 0.055, common.metal, root);
  rod([-0.28, 1.23, 0.27], [0.28, 1.23, 0.27], 0.041, common.dark, root);
  mesh(panel(0.19, 0.12, 0.1), p.body, root, [0, 1.2, 0.28]);
  rider('segway', p, root, [0, 0.85, -0.04], 0.06);
  return { wheels: [-0.44, 0.44].map(x => wheel(root, [x, 0.26, 0], 0.26, 'disc', p.neon)), legs: [] };
}

export function wheelchair(root: Group, p: Paint) {
  mesh(panel(0.56, 0.09, 0.49), common.dark, root, [0, 0.56, -0.03]);
  mesh(panel(0.56, 0.43, 0.085), p.body, root, [0, 0.78, -0.28], [-0.1, 0, 0]);
  mesh(panel(0.40, 0.06, 0.22), common.dark, root, [0, 0.16, 0.43]);
  const wheels = [];
  for (const side of [-1, 1]) {
    const x = side * 0.25;
    rod([x, 0.87, -0.29], [x, 0.38, -0.18], 0.034, common.metal, root);
    rod([x, 0.38, -0.18], [x, 0.48, 0.20], 0.036, p.body, root);
    rod([x, 0.48, 0.20], [x, 0.15, 0.43], 0.034, common.metal, root);
    rod([x, 0.48, 0.20], [x, 0.11, 0.27], 0.027, common.metal, root);
    const rear = wheel(root, [side * 0.33, 0.4, -0.14], 0.36, 'ring');
    mesh(new TorusGeometry(0.30, 0.022, 8, 28), common.metal, rear.pivot, [side * 0.07, 0, 0], [0, Math.PI / 2, 0]);
    wheels.push(rear, wheel(root, [x, 0.11, 0.27], 0.11, 'disc'));
  }
  rider('wheelchair', p, root, [0, 0.64, -0.08], 0.08);
  return { wheels, legs: [] };
}
