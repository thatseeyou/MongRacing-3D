import { useEffect, useRef } from 'react';
import { BALANCE, ItemIdSchema, type ItemId } from '@mong-racing/shared';
import { itemLabels, itemSymbols } from '../game/item-feedback';
import { keepDialogFocus } from './dialog';

const { items, damage, network } = BALANCE;
const sec = (ticks: number) => `${+(ticks / network.simulationHz).toFixed(1)}초`;
const pct = (multiplier: number) => `${Math.round(Math.abs(multiplier - 1) * 100)}%`;

const itemTexts: Record<ItemId, string> = {
  wind: `${sec(items.wind.durationTicks)} 동안 속도가 ${pct(items.wind.speedMultiplier)} 빨라져요. 감속 중에 써도 효과가 겹쳐요.`,
  ink: `내 뒤 ${items.ink.spawnBehindM}m에 먹물을 남겨요. ${sec(items.ink.lifetimeTicks)} 동안 남아 있고, 밟은 상대는 ${sec(items.ink.slowTicks)} 동안 ${pct(items.ink.slowMultiplier)} 느려져요. 내 먹물은 밟아도 괜찮아요.`,
  talisman: `${sec(items.talisman.durationTicks)} 동안 먹물·도깨비불·장애물 피해를 ${items.talisman.charges}번 막아요.`,
  wisp: `앞쪽 ${items.wisp.rangeM}m 안에서 가장 가까운 상대를 쫓아가 ${sec(items.wisp.slowTicks)} 동안 ${pct(items.wisp.slowMultiplier)} 느리게 해요. 앞에 아무도 없으면 아이템이 그대로 남아요.`,
  cloud: `${sec(items.cloud.durationTicks)} 동안 먹물과 장애물을 무시하고 지나가요. 도깨비불은 막지 못해요.`,
};
const groups = [['front', '앞쪽'], ['middle', '중간'], ['back', '뒤쪽'], ['solo', '혼자']] as const;

export function Guide({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const focus = document.activeElement as HTMLElement | null;
    dialog.current?.showModal();
    // showModal focuses the bottom button, which scrolls the title out of view.
    dialog.current?.scrollTo(0, 0);
    return () => focus?.focus();
  }, []);
  return <dialog ref={dialog} className="settings-dialog guide-dialog" aria-labelledby="guide-title" onKeyDown={keepDialogFocus} onCancel={e => { e.preventDefault(); onClose(); }}>
    <span className="eyebrow">HOW TO DREAM</span><h2 id="guide-title">게임 설명</h2>
    <h3>달리기</h3>
    <p>앞으로는 자동으로 달려요. <kbd>←</kbd><kbd>→</kbd> 조향 · <kbd>↑</kbd><kbd>↓</kbd> 가속/감속 · <kbd>Space</kbd> 점프 · <kbd>B</kbd> 아이템 사용</p>
    <h3>아이템</h3>
    <p>길 위의 금빛 두루마리를 지나면 아이템을 하나 얻어요. 한 번에 하나만 들 수 있으니 써야 다음 것을 얻어요.
      피해를 입으면 {sec(damage.postHitProtectionTicks)} 동안 다시 맞지 않아요.</p>
    <ul className="guide-items">{ItemIdSchema.options.map(id => <li key={id} className={`item-${id}`}>
      <span className="orb" aria-hidden="true">{itemSymbols[id]}</span>
      <span><strong>{itemLabels[id]}</strong><small>{itemTexts[id]}</small></span>
    </li>)}</ul>
    <h3>순위별 획득 확률</h3>
    <p className="small">뒤처질수록 따라잡는 아이템이, 앞설수록 지키는 아이템이 잘 나와요.</p>
    <table className="guide-odds"><thead><tr><th />{ItemIdSchema.options.map(id => <th key={id} title={itemLabels[id]}>{itemSymbols[id]}</th>)}</tr></thead>
      <tbody>{groups.map(([key, label]) => <tr key={key}><th>{label}</th>
        {ItemIdSchema.options.map(id => <td key={id}>{items.weightsPercent[key][id]}%</td>)}</tr>)}</tbody></table>
    <button className="primary" onClick={onClose}>알겠어요 <span aria-hidden="true">↗</span></button>
  </dialog>;
}
