import type { CourseConfig } from '@mong-racing/shared';
import { smoothstep } from './math';

type Section = CourseConfig['sections'][number];
const arc = (s: number, from: number, to: number) => Math.sin(Math.PI * smoothstep(from, to, s));

// Height belongs to the section's scenery theme, so any course gets a matching profile from its section list.
const LIFT: Record<string, (s: number, a: number, b: number) => number> = {
  'flower-bridge': (s, a, b) => arc(s, a + 50, b - 30) * 6,
  'maple-pass': (s, a, b) => arc(s, a + 20, b - 20) * 14,
  'moonlit-lake': (s, a, b) => -arc(s, a + 40, b - 40) * 4,
  'cloud-garden': (s, a, b) => smoothstep(a, b - 40, s) * 18,
};

// Physics is flat (s,d); height is visual only so it never changes server judgement.
export function createElevation(sections: Section[]): (s: number) => number {
  const gardens = sections.filter(section => section.id === 'cloud-garden');
  return (s: number) => {
    const calm = gardens.reduce((k, g) => k * (1 - smoothstep(g.startS - 20, g.startS + 100, s)), 1);
    const rolling = (Math.sin(s / 130) * 2.4 + Math.sin(s / 57 + 1.3) * 0.9) * smoothstep(0, 90, s) * calm;
    return sections.reduce((height, { id, startS, endS }) => height + (LIFT[id]?.(s, startS, endS) ?? 0), rolling);
  };
}
