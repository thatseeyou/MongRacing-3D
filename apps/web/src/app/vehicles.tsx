import { useEffect, useState } from 'react';
import { VehicleIdSchema, type VehicleId } from '@mong-racing/shared';
import { renderVehicleThumbnails } from '../render/thumbnails';

export const vehicles: Record<VehicleId, string> = { car: '자동차', carriage: '마차', bicycle: '자전거', motorcycle: '오토바이', horse: '말', scooter: '킥보드',
  tuktuk: '툭툭', palanquin: '가마', segway: '세그웨이', wheelchair: '휠체어' };
const ids = VehicleIdSchema.options;

let cache: Record<VehicleId, string> | null = null;
const listeners = new Set<() => void>();
function requestThumbnails() {
  if (cache) return;
  try { cache = renderVehicleThumbnails(ids, '#ff5a5f'); } catch { cache = {} as Record<VehicleId, string>; }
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

export function VehicleThumb({ id, thumbs }: { id: VehicleId; thumbs: Record<VehicleId, string> | null }) {
  return thumbs?.[id] ? <img className="vehicle-thumb" src={thumbs[id]} alt="" /> : <span className="vehicle-thumb placeholder" aria-hidden="true" />;
}

export function VehiclePicker({ value, onChange, disabled = false }: { value: VehicleId; onChange: (id: VehicleId) => void; disabled?: boolean }) {
  const thumbs = useThumbnails();
  return <div className="vehicle-picker" role="radiogroup" aria-label="탈것">
    {ids.map(id => <button type="button" key={id} role="radio" aria-checked={value === id} disabled={disabled}
      className={value === id ? 'selected' : ''} onClick={() => onChange(id)}>
      <VehicleThumb id={id} thumbs={thumbs} /><span>{vehicles[id]}</span>
    </button>)}
  </div>;
}
