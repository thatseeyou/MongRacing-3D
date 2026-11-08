import { useId } from 'react';
import { CharacterIdSchema, type CharacterId } from '@mong-racing/shared';
import { characters } from '../characters';
import { useThumbnails } from './useThumbnails';

type Props = { value: CharacterId; onChange: (id: CharacterId) => void; disabled: boolean };

export function CharacterPicker({ value, onChange, disabled }: Props) {
  const thumbs = useThumbnails();
  const group = useId();
  return <fieldset className="character-picker" disabled={disabled}>
    <legend>캐릭터</legend>
    <div className="character-grid">{CharacterIdSchema.options.map(id => {
      const { gender, dress } = characters[id];
      return <label key={id} className="character-card" title={dress}>
        <input type="radio" name={group} value={id} checked={value === id}
          aria-label={`${gender} · ${dress}`} onChange={() => onChange(id)} />
        {thumbs?.[id] ? <img src={thumbs[id]} alt="" /> : <span className="character-fallback">{dress}</span>}
        {value === id && <span className="character-check" aria-hidden="true">✓</span>}
      </label>;
    })}</div>
  </fieldset>;
}
