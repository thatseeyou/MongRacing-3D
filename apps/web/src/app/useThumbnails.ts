import { useEffect, useState } from 'react';
import type { CharacterId, VehicleId } from '@mong-racing/shared';
import { renderThumbnails } from '../render/thumbnails';

let cache: Record<VehicleId | CharacterId, string> | null = null;
const listeners = new Set<() => void>();
function requestThumbnails() {
  if (cache) return;
  try { cache = renderThumbnails('#ff5a5f'); } catch { cache = {} as Record<VehicleId | CharacterId, string>; }
  listeners.forEach(l => l());
}

export function useThumbnails() {
  const [thumbs, setThumbs] = useState(cache);
  useEffect(() => {
    const update = () => setThumbs(cache);
    listeners.add(update);
    const timer = setTimeout(requestThumbnails, 0);
    return () => { listeners.delete(update); clearTimeout(timer); };
  }, []);
  return thumbs;
}
