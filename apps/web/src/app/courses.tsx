import { COURSE_IDS, COURSES, type CourseId } from '@mong-racing/shared';

export const sectionNames: Record<string, string> = {
  village: '그림 마을', 'flower-bridge': '꽃다리', bamboo: '대나무숲', 'cloud-garden': '구름 정원',
  'maple-pass': '단풍 고개', 'moonlit-lake': '달빛 호수',
};

const blurbs: Record<CourseId, { eyebrow: string; feel: string }> = {
  'cloud-road': { eyebrow: 'CLOUD ROAD', feel: '구름 위 한 폭의 길 · 균형 잡힌 기본 코스' },
  'bamboo-pass': { eyebrow: 'BAMBOO PASS', feel: '좁고 굽은 고갯길 · 브레이크가 실력' },
  'moon-lake': { eyebrow: 'MOON LAKE', feel: '넓고 빠른 밤 호숫길 · 슬립스트림 승부' },
};

export const courseInfo = (id: CourseId) => {
  const course = COURSES[id];
  return { ...blurbs[id], name: course.displayName, lengthM: course.lengthM,
    route: course.sections.map(section => sectionNames[section.id]).join(' → '),
    summary: `${course.lengthM.toLocaleString()}m · ${course.sections.length}개의 꿈 구간 · ${course.pickupGateDistancesM.length}개의 두루마리` };
};

export function CoursePicker({ value, editable, onChange }: { value: CourseId; editable: boolean; onChange: (id: CourseId) => void }) {
  return <div className="course-picker" role="radiogroup" aria-label="코스 선택">{COURSE_IDS.map(id => {
    const info = courseInfo(id);
    return <button key={id} role="radio" aria-checked={id === value} className={id === value ? 'selected' : ''}
      disabled={!editable && id !== value} onClick={() => editable && onChange(id)}>
      <strong>{info.name}</strong><small>{info.lengthM.toLocaleString()}m · {info.feel}</small></button>;
  })}</div>;
}
