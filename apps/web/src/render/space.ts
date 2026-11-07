import { Vector3, type Object3D } from 'three';
import type { Course } from '@mong-racing/shared';
import { createElevation } from './elevation';

export type CourseSpace = ReturnType<typeof createCourseSpace>;

// All (s,d)→3D placement for one course; render modules receive this instead of reading a global course.
export function createCourseSpace(course: Course) {
  const { road } = course, length = road.lengthM;
  const clampS = (s: number) => Math.min(length, Math.max(0, s));
  const elevationAt = createElevation(course.config.sections);
  const widthAt = (s: number) => road.widthAt(clampS(s));
  const yawAt = (s: number) => -road.headingAt(clampS(s));
  const pitchAt = (s: number) => Math.atan2(elevationAt(s + 1.5) - elevationAt(s - 1.5), 3);

  // Shared x is mirrored so that +d (server "right") renders on the viewer's right in three.js.
  function coursePoint(s: number, d: number, lift = 0, out = new Vector3()): Vector3 {
    const clamped = clampS(s), extra = s - clamped;
    const base = road.worldAt(clamped, d), heading = road.headingAt(clamped);
    return out.set(-(base.x + Math.sin(heading) * extra), elevationAt(s) + lift, base.z + Math.cos(heading) * extra);
  }

  const roadSamples = Array.from({ length: Math.ceil(length / 4) + 1 }, (_, i) => coursePoint(Math.min(length, i * 4), 0));
  // Curvy stretches fold back toward each other, so a side offset from one stretch can land on another.
  const nearRoad = (point: Vector3, clearance: number) => roadSamples.some(p => Math.hypot(p.x - point.x, p.z - point.z) < clearance);

  function placeOnCourse(object: Object3D, s: number, d: number, lift = 0, roll = 0) {
    coursePoint(s, d, lift, object.position);
    object.rotation.set(-pitchAt(s), yawAt(s), roll, 'YXZ');
  }

  function lateralAxis(s: number, out = new Vector3()): Vector3 {
    const yaw = yawAt(s);
    return out.set(-Math.cos(yaw), 0, Math.sin(yaw));
  }

  return { course, length, elevationAt, widthAt, yawAt, pitchAt, coursePoint, nearRoad, placeOnCourse, lateralAxis };
}
