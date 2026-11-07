import { COURSES, type CourseConfig } from './config';
import { createCourseSampler, type CourseSampler } from './course';
import { createPickupGates, type PickupGate } from './pickups';
import type { CourseId } from './primitives';

export type Course = { config: CourseConfig; road: CourseSampler; gates: PickupGate[] };

const built = new Map<CourseId, Course>();

// Centerline integration is per-metre, so each course is built once and shared.
export function getCourse(id: CourseId): Course {
  let course = built.get(id);
  if (!course) {
    const config = COURSES[id], road = createCourseSampler(config);
    course = { config, road, gates: createPickupGates(config, road) };
    built.set(id, course);
  }
  return course;
}
