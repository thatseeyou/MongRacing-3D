import { useSyncExternalStore } from 'react';
export type Preferences = { realistic: boolean; quality: 'standard' | 'low'; reducedMotion: boolean; master: number; music: number; effects: number; muted: boolean };
const key = 'mong-racing:preferences';
const defaults: Preferences = { realistic: false, quality: 'standard', reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches, master: 0.6, music: 0.35, effects: 0.65, muted: false };
function read(): Preferences {
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? '{}');
    const volume = (name: 'master' | 'music' | 'effects') => typeof data[name] === 'number' ? Math.max(0, Math.min(1, data[name])) : defaults[name];
    return { realistic: data.realistic === true, quality: data.quality === 'low' ? 'low' : 'standard', reducedMotion: typeof data.reducedMotion === 'boolean' ? data.reducedMotion : defaults.reducedMotion,
      muted: data.muted === true, master: volume('master'), music: volume('music'), effects: volume('effects') };
  } catch { return defaults; }
}
let value = read();
const listeners = new Set<() => void>();
export const preferences = {
  get: () => value,
  subscribe: (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; },
  set: (patch: Partial<Preferences>) => {
    value = { ...value, ...patch }; try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* Private storage may be unavailable. */ }
    listeners.forEach(listener => listener());
  },
};
export const usePreferences = () => useSyncExternalStore(preferences.subscribe, preferences.get);
export function renderResolution(width = 1920, height = 1080, dpr = devicePixelRatio) {
  const low = preferences.get().quality === 'low';
  return Math.min(dpr, low ? 1 : 1.5, Math.sqrt((low ? 2_100_000 : 3_200_000) / (width * height)));
}
