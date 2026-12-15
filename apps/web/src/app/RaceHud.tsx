import { useState } from 'react';
import { BALANCE, COURSES, type CourseId } from '@mong-racing/shared';
import type { Hud } from '../game/frame';
import { itemLabels, itemSymbols } from '../game/item-feedback';
import { RACER_COLORS } from '../render/racers/rig-parts';
import { TimeText } from './panels';
import { RealisticToggle } from './RealisticToggle';
import { Minimap } from './Minimap';
import { sectionNames } from './courses';


function Speedometer({ speed, boosted }: { speed: number; boosted: boolean }) {
  const kmh = Math.round(speed * 3.6 * 2.5), ratio = Math.min(1, speed / (BALANCE.movement.baseSpeedMps * BALANCE.items.wind.speedMultiplier));
  const arc = 2 * Math.PI * 52 * 0.75;
  return <div className={`speedometer glass ${boosted ? 'boosted' : ''}`} aria-label={`속도 ${kmh}`}>
    <svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" className="track" strokeDasharray={`${arc} 999`} />
      <circle cx="60" cy="60" r="52" className="value" strokeDasharray={`${arc * ratio} 999`} /></svg>
    <strong>{kmh}</strong><small>DREAM KM/H</small>
  </div>;
}

function Progress({ s, section, courseId }: { s: number; section: string; courseId: CourseId }) {
  const course = COURSES[courseId], L = course.lengthM;
  return <div className="progress glass">
    <div className="progress-label"><span>{course.displayName} · <b>{sectionNames[section]}</b></span><small data-testid="race-distance">{Math.floor(s).toLocaleString()} / {L.toLocaleString()} m</small></div>
    <div className="bar">{course.sections.slice(1).map(sec => <i key={sec.id} style={{ left: `${(sec.startS / L) * 100}%` }} />)}
      <span style={{ width: `${Math.min(100, (s / L) * 100)}%` }} /></div>
  </div>;
}

function ItemSlot({ hud }: { hud: Hud }) {
  const item = hud.heldItem?.itemId;
  return <div className={`item-slot ${item ? `charged item-${item}` : ''}`} aria-label="아이템 상태">
    <div className="orb glass" key={hud.heldItem?.itemInstanceId ?? 'empty'}>{item ? itemSymbols[item] : '◇'}</div>
    <div className="item-text"><strong data-testid="held-item">{item ? itemLabels[item] : '빈 슬롯'}</strong>
      <small>{hud.itemPending ? '사용 요청 중…' : hud.spectating ? '주행 종료' : item ? 'B 로 사용' : '금빛 두루마리를 지나세요'}</small></div>
  </div>;
}

function Ranking({ hud }: { hud: Hud }) {
  const [expanded, setExpanded] = useState(false);
  const standings = [...hud.standings].sort((a, b) => a.liveOrder - b.liveOrder);
  const shown = expanded ? standings : standings.filter(p => Math.abs(p.liveOrder - hud.rank) <= 1);
  return <aside className="ranking glass" aria-label="참가자 순위">
    <ol>{shown.map(p => <li key={p.memberId} className={p.displayNumber === hud.selfNumber ? 'self' : ''}>
      <b>{p.status === 'DNF' ? '—' : p.finishRank ?? p.liveOrder}</b><i style={{ background: RACER_COLORS[(p.displayNumber - 1) % RACER_COLORS.length] }} />
      <span>{p.nickname}</span><small>{p.status === 'FINISHED' ? '완주' : p.displayNumber === hud.selfNumber ? '나' : `#${p.displayNumber}`}</small></li>)}</ol>
    <button className="text" aria-expanded={expanded} onClick={() => setExpanded(v => !v)}>{expanded ? '접기 −' : '전체 순위 +'}</button>
  </aside>;
}

export function RaceHud({ hud, courseId, onSettings }: { hud: Hud; courseId: CourseId; onSettings: () => void }) {
  return <div className="race-hud">
    <div className="hud-top">
      <div className="position glass"><strong>{hud.rank}</strong><span>/ {hud.count}<small>{hud.count === 1 ? 'PRACTICE' : 'POSITION'}</small></span></div>
      <Progress s={hud.s} section={hud.section} courseId={courseId} />
      <div className="clock glass"><small>RACE TIME</small><strong data-testid="race-time"><TimeText ms={hud.elapsed} /></strong></div>
      <RealisticToggle />
      <button className="menu glass" onClick={onSettings} aria-label="설정 / ESC">☰</button>
    </div>
    {hud.count > 1 && <Ranking hud={hud} />}
    <div className="hud-bottom">
      <Speedometer speed={hud.speed} boosted={hud.effects.some(e => e.includes('가속'))} />
      <ItemSlot hud={hud} />
      <Minimap courseId={courseId} racers={hud.standings} selfNumber={hud.selfNumber} />
    </div>
    <div className="effects-row" data-testid="active-effects">{hud.spectating ? <span>관전 · {hud.focusName}</span> : hud.effects.map(e => <span key={e}>{e}</span>)}</div>
    <div className="notices">
      {hud.warning && <p className="warning" role="status">◆ 도깨비불 접근! 부적으로 방어하세요</p>}
      {hud.itemNotice && <p role="status">{hud.itemNotice}</p>}
      {hud.stale && <p role="status">최신 주행 정보를 기다려요.</p>}
    </div>
  </div>;
}
