import { CylinderGeometry, TorusGeometry, type Group } from 'three';
import { common, mesh, rod, type Paint } from '../rig-parts';
import { arch, ball, box, panel, slab, tube, type Pt } from '../shapes';
import { wheel } from '../wheels';
import type { Builder } from './builder';

const PROFILE: Pt[] = [
  [-1.54, 0.31], [-1.56, 0.54], [-1.48, 0.72], [-1.04, 0.8], [-0.57, 0.79], [-0.36, 0.66],
  [0.25, 0.66], [0.47, 0.76], [1.1, 0.72], [1.58, 0.55], [1.62, 0.33], [1.45, 0.18], [-1.34, 0.18],
];

function cockpit(root: Group) {
  mesh(panel(1.16, 0.085, 0.99, 0.04), common.dark, root, [0, 0.69, -0.07]);
  mesh(panel(0.58, 0.46, 0.14), common.tire, root, [0, 0.86, -0.39], [-0.19, 0, 0]);
  mesh(panel(1.23, 0.39, 0.019, 0.008), common.glass, root, [0, 0.91, 0.33], [-0.55, 0, 0]);
  tube([[-0.64, 0.72, 0.46], [-0.57, 1.07, 0.23], [0, 1.1, 0.22], [0.57, 1.07, 0.23], [0.64, 0.72, 0.46]], 0.022, common.metal, root);
  tube([[-0.32, 0.7, -0.52], [-0.27, 1.13, -0.54], [0, 1.18, -0.54], [0.27, 1.13, -0.54], [0.32, 0.7, -0.52]], 0.032, common.metal, root);
  mesh(new TorusGeometry(0.188, 0.017, 8, 32), common.tire, root, [0, 0.84, 0.11], [0.38, 0, 0]);
  rod([0, 0.84, 0.11], [0, 0.73, 0.32], 0.032, common.dark, root);
}

function trim(root: Group, p: Paint, side: number) {
  const x = side * 0.57;
  rod([side * 0.68, 0.7, 0.34], [side * 0.8, 0.82, 0.29], 0.014, common.metal, root);
  ball(0.084, p.body, root, [side * 0.83, 0.82, 0.29], [1.2, 0.69, 0.87]);
  ball(0.075, common.metal, root, [side * 0.83, 0.82, 0.255], [1.2, 0.65, 0.58]);
  mesh(panel(0.31, 0.106, 0.068, 0.032), common.tire, root, [x, 0.565, -1.54]);
  for (let i = -1; i <= 1; i += 2)
    mesh(panel(0.267, 0.017, 0.02, 0.008), common.taillight, root, [x, 0.565 + i * 0.025, -1.577]);
  mesh(new CylinderGeometry(0.066, 0.06, 0.22, 24), common.metal, root, [x, 0.245, -1.5], [Math.PI / 2, 0, 0]);
  ball(0.053, common.tire, root, [x, 0.245, -1.61], [1, 1, 0.1]);
  ball(0.113, common.tire, root, [x, 0.518, 1.567], [1.14, 0.78, 0.64], 20);
  ball(0.102, common.metal, root, [x, 0.518, 1.589], [1.14, 0.73, 0.61], 20);
  mesh(new TorusGeometry(0.058, 0.009, 8, 32), common.headlight, root, [x, 0.518, 1.642], [0, 0, 0], [1.41, 0.85, 1]);
  mesh(panel(0.022, 0.022, 0.13, 0.01), common.metal, root, [side * 0.767, 0.57, -0.396]);
  tube([[side * 0.771, 0.63, -0.53], [side * 0.772, 0.29, -0.47], [side * 0.772, 0.29, 0.38], [side * 0.771, 0.61, 0.48]], 0.005, common.tire, root);
  mesh(panel(0.04, 0.065, 1.31, 0.018), common.tire, root, [side * 0.769, 0.219, 0]);
}

function fascia(root: Group) {
  for (let i = -2; i <= 2; i++) mesh(box(0.72, 0.009, 0.016), common.metal, root, [0, 0.36 + i * 0.029, 1.65]);
  for (let i = -5; i <= 5; i++) mesh(box(0.012, 0.106, 0.019), common.tire, root, [i * 0.065, 0.36, -1.565]);
  mesh(panel(1.33, 0.097, 0.04, 0.018), common.tire, root, [0, 0.565, -1.56]);
  mesh(panel(1.16, 0.012, 0.02, 0.006), common.taillight, root, [0, 0.565, -1.582]);
  mesh(panel(1.01, 0.014, 0.03, 0.006), common.metal, root, [0, 0.331, -1.564]);
  mesh(panel(0.24, 0.068, 0.04, 0.018), common.tire, root, [0, 0.565, -1.583]);
  for (const side of [-1, 1]) {
    rod([0, 0.548, -1.606], [0.047 * side, 0.581, -1.606], 0.008, common.metal, root);
    rod([0.047 * side, 0.581, -1.606], [0.068 * side, 0.548, -1.606], 0.008, common.metal, root);
    rod([0.1 * side, 0.442, -1.594], [0.1 * side, 0.46, -1.594], 0.006, common.metal, root);
  }
}

export const roadster: Builder = (root, p) => {
  mesh(slab(PROFILE, 1.54, 0.135, true), p.body, root);
  mesh(panel(1.29, 0.16, 0.12), common.tire, root, [0, 0.255, -1.492]);
  mesh(panel(0.83, 0.19, 0.08), common.tire, root, [0, 0.36, 1.61]);
  mesh(panel(0.37, 0.119, 0.04, 0.017), common.metal, root, [0, 0.443, -1.568]);
  mesh(panel(0.34, 0.1, 0.04, 0.015), common.dark, root, [0, 0.443, -1.571]);
  for (let i = -3; i <= 3; i++) mesh(box(0.018, 0.076, 0.13), common.tire, root, [i * 0.1, 0.203, -1.524]);
  for (let i = 0; i < 7; i++) mesh(panel(0.57, 0.021, 0.03, 0.01), common.dark, root, [0, 0.819, -0.79 - i * 0.057]);
  tube([[-0.725, 0.68, -1.36], [-0.55, 0.763, -1.42], [0, 0.78, -1.44], [0.55, 0.763, -1.42], [0.725, 0.68, -1.36]], 0.026, p.body, root);
  cockpit(root);
  fascia(root);
  const wheels = [-1, 1].flatMap(side => {
    trim(root, p, side);
    return [-0.996, 1.02].map(z => {
      mesh(arch(0.315, 0.37, -0.18, Math.PI + 0.18, 0.25), p.body, root, [side * 0.736, 0.293, z]);
      return wheel(root, [side * 0.742, 0.293, z], 0.293, 'disc');
    });
  });
  return { wheels, legs: [] };
};
