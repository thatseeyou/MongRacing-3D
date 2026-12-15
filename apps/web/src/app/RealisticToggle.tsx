import { preferences, usePreferences } from '../settings/preferences';

export function RealisticToggle() {
  const { realistic } = usePreferences();
  return <button type="button" className="realistic-toggle glass" aria-pressed={realistic}
    title={realistic ? '기본 3D로 돌아가기' : '실사 3D로 전환'} onClick={() => preferences.set({ realistic: !realistic })}>
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
      <rect x="2" y="5" width="14" height="14" rx="3" /><path d="M16 10 22 6.5v11L16 14z" />
    </svg>
    실사 3D<span aria-hidden="true">{realistic ? 'ON' : 'OFF'}</span>
  </button>;
}
