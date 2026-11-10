import { useEffect, useState } from 'react';
import { DEFAULT_CHARACTER, type CharacterId, COURSE_IDS, COURSES, type CourseId, type PublicRoomResponse, type RaceResult, type RoomState, type VehicleId } from '@mong-racing/shared';
import { RACER_COLORS } from '../render/racers/rig-parts';
import { useThumbnails } from './useThumbnails';
import { vehicles, VehiclePicker, VehicleThumb } from './vehicles';
import { previewName, savedName } from './names';
import { CoursePicker } from './courses';

import { CharacterPicker } from './CharacterPicker';
import { characters } from '../characters';

export function formatTime(ms: number) {
  const centis = Math.floor(ms / 10);
  const minutes = Math.floor(centis / 6000).toString().padStart(2, '0');
  const seconds = Math.floor((centis % 6000) / 100).toString().padStart(2, '0');
  return `${minutes}:${seconds}.${(centis % 100).toString().padStart(2, '0')}`;
}

// Each glyph sits in a fixed-width cell so proportional fonts cannot change the clock width.
export function TimeText({ ms }: { ms: number }) {
  return <span className="time-text">{[...formatTime(ms)].map((c, i) => <span key={i} className={/\d/.test(c) ? 'digit' : 'sep'}>{c}</span>)}</span>;
}

const badge = (n: number) => ({ background: RACER_COLORS[(n - 1) % RACER_COLORS.length] });

function invitationText(info: PublicRoomResponse | null) {
  if (!info) return '초대받은 방을 확인하고 있어요…';
  const state = info.phase === 'LOBBY' ? '함께 출발할 친구를 기다려요' : info.phase === 'RACING' ? '경기 중 · 다음 판부터 함께해요' : '곧 새로운 꿈을 시작해요';
  return `${info.memberCount} / 8명 · ${state}`;
}

export function Home({ pending, invitation, invitationInfo, onCreate }: {
  pending: boolean; invitation: boolean; invitationInfo: PublicRoomResponse | null; onCreate: (nickname: string, vehicleId: VehicleId, characterId: CharacterId) => void;
}) {
  const [nickname, setNickname] = useState(() => savedName() ?? previewName());
  const [touched, setTouched] = useState(false);
  useEffect(() => {
    if (invitationInfo && !touched && !savedName()) setNickname(previewName(invitationInfo.roomId, invitationInfo.memberCount));
  }, [invitationInfo, touched]);
  const [vehicleId, setVehicleId] = useState<VehicleId>('car');
  const [characterId, setCharacterId] = useState<CharacterId>(DEFAULT_CHARACTER);
  return <main className="home">
    <section className="hero">
      <span className="eyebrow">DREAM ROADS · 3D DREAM RACING</span>
      <h1 className="title"><span className="title-mark">夢</span> Racing</h1>
      <p className="tagline">구름 위로 이어진 세 갈래 꿈길. 친구들과 같은 꿈을 달려요.</p>
      <p className="route">{COURSE_IDS.map(id => COURSES[id].displayName).join(' · ')}</p>
    </section>
    <form className="glass home-card" onSubmit={e => { e.preventDefault(); onCreate(nickname, vehicleId, characterId); }}>
      {invitation && <p className="invitation" role="status">{invitationText(invitationInfo)}</p>}
      <label htmlFor="nickname">레이서 이름</label>
      <input id="nickname" value={nickname} maxLength={16} required autoComplete="nickname" onChange={e => { setTouched(true); setNickname(e.target.value); }} />
      <CharacterPicker value={characterId} onChange={setCharacterId} disabled={pending} />
      <VehiclePicker value={vehicleId} onChange={setVehicleId} />
      <button className="primary" disabled={pending || !nickname.trim()}>{pending ? '연결 준비 중…' : invitation ? '초대받은 방 입장' : '꿈의 방 만들기'} <span aria-hidden="true">→</span></button>
      <p className="small">PC 키보드 · 자동 전진 · 코스당 약 2~3분 · 최대 8인</p>
    </form>
  </main>;
}

export function Lobby({ room, memberId, pending, ready, onStart, onReady, onUpdate, onKick, onCourse }: {
  room: RoomState; memberId: string; pending: boolean; ready: boolean; onStart: () => void; onCourse: (id: CourseId) => void;
  onReady: (ready: boolean) => void; onUpdate: (nickname: string, vehicleId: VehicleId, characterId: CharacterId) => void; onKick: (id: string) => void;
}) {
  const member = room.members.find(m => m.memberId === memberId)!;
  const characterId = member.characterId ?? DEFAULT_CHARACTER;
  const [nickname, setNickname] = useState(member.nickname);
  useEffect(() => setNickname(member.nickname), [member.nickname]);
  const [copiedAt, setCopiedAt] = useState(0);
  // Label must revert, otherwise later copies show no change; a fresh timestamp restarts the timer.
  useEffect(() => {
    if (!copiedAt) return;
    const t = setTimeout(() => setCopiedAt(0), 1500);
    return () => clearTimeout(t);
  }, [copiedAt]);
  const thumbs = useThumbnails();
  const host = room.hostMemberId === memberId, solo = room.members.length === 1;
  const canStart = solo || room.members.every(m => m.ready && m.connected);
  const link = location.origin + room.invitePath;
  return <section className="glass lobby" aria-label="대기실">
    <span className="eyebrow">{solo ? 'PRACTICE · 혼자 달려보기' : `FRIENDS · ${room.members.length}명 함께`}</span>
    <h2>어느 꿈길로 떠날까요?</h2>
    <CoursePicker value={room.courseId} editable={host && !pending} onChange={onCourse} />
    {!host && <p className="small">코스는 방장이 골라요.</p>}
    <div className="invite"><input aria-label="초대 링크" readOnly value={link} />
      <button onClick={() => void navigator.clipboard.writeText(link).then(() => setCopiedAt(Date.now())).catch(() => setCopiedAt(0))}>{copiedAt ? '복사 완료' : '초대 링크 복사'}</button></div>
    <ul className="members">{room.members.map(m => <li key={m.memberId} className={m.memberId === memberId ? 'self' : ''}>
      <span className="number" style={badge(m.displayNumber)}>{m.displayNumber}</span><VehicleThumb id={m.vehicleId} thumbs={thumbs} />
      <span className="who"><strong>{m.nickname}{m.memberId === memberId ? ' (나)' : ''}</strong><small>{characters[m.characterId ?? DEFAULT_CHARACTER].name} · {vehicles[m.vehicleId]} · {m.connected ? (m.ready ? '준비 완료' : '준비 대기') : '재접속 대기'}</small></span>
      {m.memberId === room.hostMemberId && <span className="host">방장</span>}
      {host && m.memberId !== memberId && <button className="text" disabled={pending} onClick={() => onKick(m.memberId)} aria-label={`${m.nickname} 내보내기`}>내보내기</button>}
    </li>)}</ul>
    <form className="profile" onSubmit={e => { e.preventDefault(); onUpdate(nickname, member.vehicleId, characterId); }}>
      <input aria-label="대기실 이름" required value={nickname} onChange={e => setNickname(e.target.value)} /><button disabled={pending}>이름 변경</button>
    </form>
    <CharacterPicker value={characterId} disabled={pending} onChange={id => onUpdate(member.nickname, member.vehicleId, id)} />
    <VehiclePicker value={member.vehicleId} disabled={pending} onChange={id => onUpdate(nickname, id, characterId)} />
    <div className="actions">{!solo && <button disabled={pending || !ready} onClick={() => onReady(!member.ready)}>{member.ready ? '준비 취소' : '준비 완료'}</button>}
      {host ? <button className="primary" disabled={pending || !ready || !canStart} onClick={onStart}>{pending ? '출발 준비 중…' : !ready ? '그래픽 준비 중…' : solo ? '연습 시작' : '함께 출발'} <span aria-hidden="true">→</span></button>
        : <p>방장이 전원 준비 후 출발해요.</p>}</div>
    {room.phaseReason && <p role="status" className="small">출발이 취소되었어요: {room.phaseReason}</p>}
  </section>;
}

export function Result({ result, courseId, memberId, pending, host, solo, onRestart, onLobby }: {
  result: RaceResult; courseId: CourseId; memberId: string; pending: boolean; host: boolean; solo: boolean; onRestart: () => void; onLobby: () => void;
}) {
  const entry = result.entries.find(e => e.memberId === memberId);
  const completed = result.outcome === 'COMPLETED' && entry?.status === 'FINISHED';
  return <section className="glass result" aria-label={result.mode === 'practice' ? '연습 결과' : '경주 결과'}>
    <span className="seal" aria-hidden="true">夢</span>
    <span className="eyebrow">{result.mode === 'race' ? 'RACE COMPLETE' : completed ? 'PRACTICE COMPLETE' : 'PRACTICE ENDED'}</span>
    <h2>{result.mode === 'race' ? (entry?.rank === 1 ? '가장 먼저 꿈에 닿았어요!' : '함께 달린 꿈의 기록') : completed ? '한 편의 꿈을 완주했어요.' : '연습을 마쳤어요.'}</h2>
    {entry?.rank && result.mode === 'race' && <strong className="rank">{entry.rank}<small>위</small></strong>}
    <strong className="time" data-testid="finish-time">{entry?.finishTimeMs != null ? <TimeText ms={entry.finishTimeMs} /> : '기록 없음'}</strong>
    <p className="small">{completed ? `${COURSES[courseId].displayName} ${COURSES[courseId].lengthM.toLocaleString()}m · 나의 완주 기록` : `종료 사유: ${entry?.dnfReason ?? result.reason ?? result.outcome}`}</p>
    {result.mode === 'race' && <table><thead><tr><th>순위</th><th>참가자</th><th>기록</th></tr></thead><tbody>{result.entries.map(e =>
      <tr key={e.memberId} className={e.memberId === memberId ? 'self' : ''}><td>{e.rank ?? 'DNF'}</td>
        <td><span className="number" style={badge(e.displayNumber)}>{e.displayNumber}</span>{e.nickname} · {vehicles[e.vehicleId]}</td>
        <td>{e.finishTimeMs === null ? `${Math.floor(e.finalS)}m · ${e.dnfReason}` : <TimeText ms={e.finishTimeMs} />}</td></tr>)}</tbody></table>}
    <div className="actions">{result.mode === 'practice' && host && solo && <button className="primary" disabled={pending} onClick={onRestart}>{pending ? '다음 연습 준비 중…' : '다시 달리기'} <span aria-hidden="true">↻</span></button>}
      <button disabled={pending} onClick={onLobby}>{host ? '대기실로' : '다음 판 대기'}</button></div>
  </section>;
}
