import { useEffect } from 'react';
import { audio } from './mixer';
import { preferences } from '../settings/preferences';

export function useAudio() {
  useEffect(() => {
    const gesture = (event: Event) => {
      void audio.activate();
      const target = event.target instanceof HTMLElement ? event.target.closest('button,select') : null;
      if (target) audio.play((target.textContent ?? '').includes('준비') ? 'ready' : 'click');
    };
    const key = (event: KeyboardEvent) => {
      if (event.code !== 'KeyM' || event.repeat || (event.target instanceof HTMLElement && event.target.closest('input,textarea,select'))) return;
      preferences.set({ muted: !preferences.get().muted });
    };
    const visibility = () => audio.visibility(document.hidden);
    document.addEventListener('pointerdown', gesture);
    document.addEventListener('keydown', gesture);
    document.addEventListener('keydown', key);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      document.removeEventListener('pointerdown', gesture);
      document.removeEventListener('keydown', gesture);
      document.removeEventListener('keydown', key);
      document.removeEventListener('visibilitychange', visibility);
      audio.destroy();
    };
  }, []);
}
