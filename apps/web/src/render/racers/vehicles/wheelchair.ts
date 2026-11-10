import { CylinderGeometry, TorusGeometry, type Group } from 'three';
import { common, mesh, rod, type Paint } from '../rig-parts';
import { arch, ball, box, panel, tube } from '../shapes';
import { wheel, type Wheel } from '../wheels';
import type { Builder } from './builder';

const FACING: [number, number, number] = [0, Math.PI / 2, 0];

function seat(root: Group, p: Paint) {
  mesh(panel(0.56, 0.09, 0.49, 0.04), common.dark, root, [0, 0.56, -0.03]);
  mesh(panel(0.56, 0.43, 0.085, 0.04), p.body, root, [0, 0.78, -0.28], [-0.1, 0, 0]);
  mesh(panel(0.36, 0.26, 0.1, 0.04), common.wood, root, [0, 0.8, -0.37], [-0.1, 0, 0]);
  mesh(box(0.37, 0.1, 0.105), common.dark, root, [0, 0.9, -0.385], [-0.1, 0, 0]);
  mesh(box(0.05, 0.06, 0.02), common.gold, root, [0, 0.85, -0.435], [-0.1, 0, 0]);
  mesh(box(0.42, 0.03, 0.012), p.neon, root, [0, 0.61, -0.31]);
  rod([-0.25, 0.5, -0.03], [0.25, 0.2, -0.03], 0.016, common.metal, root);
  rod([0.25, 0.5, -0.03], [-0.25, 0.2, -0.03], 0.016, common.metal, root);
  rod([-0.33, 0.4, -0.14], [0.33, 0.4, -0.14], 0.02, common.metal, root);
}

function side(root: Group, p: Paint, s: number): Wheel[] {
  const x = s * 0.25;
  rod([x, 0.87, -0.29], [x, 0.38, -0.18], 0.034, common.metal, root);
  rod([x, 0.38, -0.18], [x, 0.48, 0.20], 0.036, p.body, root);
  rod([x, 0.48, 0.20], [x, 0.15, 0.43], 0.034, common.metal, root);
  rod([x, 0.15, 0.43], [x * 0.7, 0.16, 0.43], 0.02, common.metal, root);
  mesh(panel(0.16, 0.03, 0.2, 0.015), common.dark, root, [s * 0.115, 0.16, 0.43]);
  tube([[x, 0.85, -0.29], [x, 1.02, -0.31], [x, 1.04, -0.36], [x, 1.03, -0.46]], 0.02, common.metal, root);
  rod([x, 1.037, -0.38], [x, 1.03, -0.47], 0.03, common.tire, root);
  mesh(arch(0.3, 0.42, 0.25 * Math.PI, 0.75 * Math.PI, 0.012, 0.004), p.body, root, [s * 0.275, 0.4, -0.14]);
  rod([x, 0.48, 0.20], [x, 0.26, 0.25], 0.022, common.metal, root);
  rod([x - 0.05, 0.26, 0.25], [x + 0.05, 0.26, 0.25], 0.014, common.metal, root);
  for (const prong of [-0.05, 0.05]) rod([x + prong, 0.26, 0.25], [x + prong, 0.11, 0.27], 0.012, common.metal, root);
  rod([x, 0.38, -0.18], [x, 0.1, -0.5], 0.014, common.metal, root);
  mesh(new CylinderGeometry(0.04, 0.04, 0.03, 12), common.tire, root, [x, 0.06, -0.5], [0, 0, Math.PI / 2]);
  rod([s * 0.27, 0.56, 0.2], [s * 0.29, 0.72, 0.26], 0.01, common.metal, root);
  ball(0.022, common.dark, root, [s * 0.29, 0.73, 0.262], undefined, 8);
  const rear = wheel(root, [s * 0.33, 0.4, -0.14], 0.36, 'ring');
  mesh(new TorusGeometry(0.30, 0.022, 8, 28), common.metal, rear.pivot, [s * 0.07, 0, 0], FACING);
  mesh(new TorusGeometry(0.2, 0.012, 6, 24), p.neon, rear.pivot, [s * 0.03, 0, 0], FACING);
  return [rear, wheel(root, [x, 0.11, 0.27], 0.11, 'disc')];
}

export const wheelchair: Builder = (root, p) => {
  seat(root, p);
  return { wheels: [...side(root, p, -1), ...side(root, p, 1)], legs: [] };
};
