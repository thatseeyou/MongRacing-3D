import { useMemo } from 'react';
import { getCourse, type CourseId, type CourseSampler, type RacerView } from '@mong-racing/shared';
import { RACER_COLORS } from '../render/racers/rig-parts';

// Mirrored x matches the 3D view (+d on the right); forward runs up the map.
const projector = (road: CourseSampler) => (s: number, d: number) => { const p = road.worldAt(s, d); return { x: -p.x, y: -p.z }; };

function outline(road: CourseSampler) {
  const project = projector(road), pad = 40;
  const samples = Array.from({ length: 91 }, (_, i) => project((i / 90) * road.lengthM, 0));
  const xs = samples.map(p => p.x), ys = samples.map(p => p.y);
  return { project, finish: samples.at(-1)!,
    box: { x: Math.min(...xs) - pad, y: Math.min(...ys) - pad, w: Math.max(...xs) - Math.min(...xs) + pad * 2, h: Math.max(...ys) - Math.min(...ys) + pad * 2 },
    path: samples.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ') };
}

export function Minimap({ courseId, racers, selfNumber }: { courseId: CourseId; racers: RacerView[]; selfNumber: number }) {
  const { project, finish, box, path } = useMemo(() => outline(getCourse(courseId).road), [courseId]);
  return <svg className="minimap glass" viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`} preserveAspectRatio="xMidYMid meet" aria-label="코스 지도">
    <path d={path} className="road-glow" />
    <path d={path} className="road" />
    <circle cx={finish.x} cy={finish.y} r={22} className="finish" />
    {racers.filter(r => r.status !== 'DNF').map(r => {
      const p = project(r.s, r.d), self = r.displayNumber === selfNumber;
      return <circle key={r.memberId} cx={p.x} cy={p.y} r={self ? 30 : 20} fill={RACER_COLORS[(r.displayNumber - 1) % RACER_COLORS.length]} className={self ? 'self' : ''} />;
    })}
  </svg>;
}
