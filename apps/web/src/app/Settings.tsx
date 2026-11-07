import { useEffect, useRef, type KeyboardEvent } from 'react';
import { preferences, usePreferences } from '../settings/preferences';
function keepDialogFocus(event: KeyboardEvent<HTMLDialogElement>) {
  if (event.key !== 'Tab') return;
  const controls = [...event.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),select:not(:disabled),[tabindex="0"]')];
  const first = controls[0], last = controls.at(-1);
  if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
  else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
}
export function Settings({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null), settings = usePreferences();
  useEffect(() => { const focus = document.activeElement as HTMLElement | null; dialog.current?.showModal(); return () => focus?.focus(); }, []);
  return <dialog ref={dialog} className="settings-dialog" aria-labelledby="settings-title" onKeyDown={keepDialogFocus} onCancel={e => { e.preventDefault(); onClose(); }}>
    <span className="eyebrow">MAKE YOURSELF AT HOME</span><h2 id="settings-title">나의 꿈, 나의 속도로.</h2>
    {(['master', 'music', 'effects'] as const).map((key, i) => <label className="volume-control" key={key} htmlFor={`volume-${key}`}>
      <span>{['전체 음량', '음악', '효과음'][i]} <output aria-hidden="true">{Math.round(settings[key] * 100)}%</output></span>
      <input id={`volume-${key}`} aria-label={['전체 음량', '음악', '효과음'][i]} type="range" min="0" max="1" step="0.05" value={settings[key]} onChange={e => preferences.set({ [key]: Number(e.target.value) })} />
    </label>)}
    <label className="check-control"><input type="checkbox" checked={settings.muted} onChange={e => preferences.set({ muted: e.target.checked })} />음소거 · M</label>
    <label className="quality-control">그림 품질<select value={settings.quality} onChange={e => preferences.set({ quality: e.target.value as 'standard' | 'low' })}><option value="standard">표준</option><option value="low">낮음</option></select></label>
    <label className="check-control"><input type="checkbox" checked={settings.reducedMotion} onChange={e => preferences.set({ reducedMotion: e.target.checked })} />움직임 줄이기</label>
    <p><kbd>←</kbd><kbd>→</kbd> 또는 <kbd>A</kbd><kbd>D</kbd> 조향 · <kbd>↑</kbd><kbd>↓</kbd> 또는 <kbd>W</kbd><kbd>S</kbd> 가속/감속<br /><kbd>Space</kbd> 점프 · <kbd>B</kbd> 아이템 사용 · <kbd>ESC</kbd> 설정</p>
    <p className="small">앞으로는 자동으로 달려요. 설정을 열어도 경기는 계속됩니다.</p>
    <button className="primary" onClick={onClose}>주행으로 돌아가기 <span aria-hidden="true">↗</span></button>
  </dialog>;
}
