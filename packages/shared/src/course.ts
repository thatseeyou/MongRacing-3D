import { COURSE, type CourseConfig } from './config';

export interface CoursePoint { x: number; z: number }
export interface CourseSampler {
  lengthM: number;
  centerAt(s: number): CoursePoint;
  headingAt(s: number): number;
  curvatureAt(s: number): number;
  widthAt(s: number): number;
  worldAt(s: number, d: number): CoursePoint;
  sectionAt(s: number): CourseConfig['sections'][number];
}

const clamp = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value));

function interpolate<T extends { s: number }>(keys: T[], s: number, get: (key: T) => number): number {
  const nextIndex = keys.findIndex((key) => key.s >= s);
  if (nextIndex <= 0) return get(keys[nextIndex === -1 ? keys.length - 1 : 0]!);
  const a = keys[nextIndex - 1]!;
  const b = keys[nextIndex]!;
  return get(a) + (get(b) - get(a)) * ((s - a.s) / (b.s - a.s));
}

// Heading is linear between keys, so curvature is the constant slope of the surrounding key pair.
function slope<T extends { s: number }>(keys: T[], s: number, get: (key: T) => number): number {
  const next = keys.findIndex((key) => key.s > s);
  const index = next === -1 ? keys.length - 1 : Math.max(1, next);
  const a = keys[index - 1]!, b = keys[index]!;
  return (get(b) - get(a)) / (b.s - a.s);
}

function integrateCenterline(course: CourseConfig, headingAt: (s: number) => number) {
  const distances = [0];
  const centers: CoursePoint[] = [{ x: 0, z: 0 }];
  for (let s = 0; s < course.lengthM;) {
    const next = Math.min(s + course.centerline.sampleStepM, course.lengthM);
    const heading = headingAt((s + next) / 2);
    const previous = centers[centers.length - 1]!;
    centers.push({ x: previous.x + Math.sin(heading) * (next - s), z: previous.z + Math.cos(heading) * (next - s) });
    distances.push(next);
    s = next;
  }
  return (s: number): CoursePoint => {
    const position = clamp(s, 0, course.lengthM);
    const index = Math.min(Math.floor(position / course.centerline.sampleStepM), centers.length - 2);
    const a = centers[index]!;
    const b = centers[index + 1]!;
    const fraction = (position - distances[index]!) / (distances[index + 1]! - distances[index]!);
    return { x: a.x + (b.x - a.x) * fraction, z: a.z + (b.z - a.z) * fraction };
  };
}

export function createCourseSampler(course: CourseConfig = COURSE): CourseSampler {
  const limit = (s: number) => clamp(s, 0, course.lengthM);
  const headingAt = (s: number) => interpolate(course.centerline.headingKeysDegrees, limit(s), (key) => key.heading) * Math.PI / 180;
  const curvatureAt = (s: number) => slope(course.centerline.headingKeysDegrees, limit(s), (key) => key.heading) * Math.PI / 180;
  const widthAt = (s: number) => interpolate(course.widthKeysM, limit(s), (key) => key.width);
  const centerAt = integrateCenterline(course, headingAt);
  return {
    lengthM: course.lengthM, centerAt, headingAt, curvatureAt, widthAt,
    worldAt(s, d) {
      const center = centerAt(s);
      const heading = headingAt(s);
      return { x: center.x + d * Math.cos(heading), z: center.z - d * Math.sin(heading) };
    },
    sectionAt(s) {
      return course.sections.find((section) => limit(s) < section.endS) ?? course.sections[course.sections.length - 1]!;
    },
  };
}

export const courseSampler = createCourseSampler();
