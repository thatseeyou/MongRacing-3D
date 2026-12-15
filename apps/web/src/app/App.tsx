import { useEffect, useState } from 'react';
import { GameViewport } from '../game/GameViewport';
import { useAudio } from '../audio/useAudio';
import { useRoom, type RoomController } from './useRoom';
import { Home, Lobby, Result } from './panels';
import { RaceHud } from './RaceHud';
import { Settings } from './Settings';
import { RealisticToggle } from './RealisticToggle';
import { Guide } from './Guide';
import { rememberName } from './names';
import { courseInfo } from './courses';

const connectionLabels = { idle: '접속 대기', connecting: '연결 중', connected: '연결됨', reconnecting: '다시 연결 중', failed: '연결 끊김' };

export function App() {
  const control = useRoom();
  useAudio();
  const { session, view, room, settings, setSettings, setHud, setRendererReady, setRendererFailed, leave, busy } = control;
  const [guide, setGuide] = useState(false);
  const invitation = location.pathname.startsWith('/r/');
  return <div className={`app phase-${room?.phase?.toLowerCase() ?? 'home'}`}>
    {/* The global ESC handler toggles settings, so while the guide is open it must close the guide instead. */}
    <GameViewport session={session} settings={settings || guide} onSettings={() => guide ? setGuide(false) : setSettings(v => !v)}onReady={setRendererReady} onFailure={setRendererFailed} onHud={setHud} />
    <div className="veil" aria-hidden="true" />
    <header className="topbar">
      <a className="brand" href="/" onClick={e => { if (room) { e.preventDefault(); void leave(); } }}><span>夢</span> Racing</a>
      <div className="topbar-actions">
        {room && <span className={`connection ${view.connection}`} role="status"><i />{connectionLabels[view.connection]}</span>}
        <RealisticToggle />
        <button className="text" onClick={() => setGuide(true)}>게임 설명</button>
        <button className="text" onClick={() => setSettings(true)}>설정</button>
        {room && <button className="text" disabled={busy} onClick={() => void leave()}>나가기</button>}
      </div>
    </header>
    {!room ? <Home pending={view.pending || view.connection === 'connecting'} invitation={invitation} invitationInfo={view.invitation}
      onCreate={(nickname, vehicle, character) => { rememberName(nickname); void (invitation ? session.join(nickname, vehicle, character) : session.create(nickname, vehicle, character)); }} />
      : <RoomLayer control={control} />}
    {view.error && <div className="toast glass" role="alert"><p>{view.error}</p>
      {view.expired ? <><a href="/">홈으로</a><button onClick={() => session.rejoin()}>링크로 새로 입장</button></>
        : view.connection === 'failed' && <button onClick={session.retry}>연결 재시도</button>}
      <button className="text" aria-label="오류 안내 닫기" onClick={session.clearError}>닫기</button></div>}
    {settings && <Settings onClose={() => setSettings(false)} />}
    {guide && <Guide onClose={() => setGuide(false)} />}
    <div className="small-screen" role="note">夢 Racing은 PC 키보드용 게임이에요. 창을 1024 × 640 이상으로 넓혀 주세요.</div>
  </div>;
}

function Countdown({ value }: { value: number }) {
  return <div className="countdown" role="status"><strong key={value}>{value || 'GO!'}</strong><small>← → 조향 · ↑ ↓ 가속/감속 · SPACE 점프 · B 아이템</small></div>;
}

function RoomLayer({ control }: { control: RoomController }) {
  const { session, view, room, hud, setSettings, rendererReady, busy, connected, active, action, start, restart } = control;
  const [waitingResult, setWaitingResult] = useState(false);
  useEffect(() => { if (room?.phase !== 'RESULTS') setWaitingResult(false); }, [room?.phase]);
  if (!room) return null;
  const host = room.hostMemberId === session.memberId;
  const waiting = room.members.find(m => m.memberId === session.memberId)?.seatState === 'waiting';
  const command = (name: string, payload: unknown = {}, race = false) => void action(() => session.command(name, payload, race));
  const course = courseInfo(room.courseId);
  return <>
    {room.phase === 'LOBBY' && <><div className="course-title"><span className="eyebrow">{course.eyebrow}</span><h1>{course.name}</h1><p>{course.summary}</p><p className="route">{course.route}</p></div>
      <Lobby room={room} memberId={session.memberId} pending={busy || !connected} ready={rendererReady} onStart={() => void action(start)}
        onReady={ready => command('member.ready', { ready })} onUpdate={(nickname, vehicleId, characterId) => command('member.update', { nickname, vehicleId, characterId })}
        onKick={targetMemberId => command('member.kick', { targetMemberId })} onCourse={courseId => command('room.course', { courseId })} /></>}
    {room.phase === 'LOADING' && <div className="center glass" role="status"><span className="eyebrow">PREPARING YOUR DREAM</span><h2>{course.name} · 꿈길을 펼치는 중…</h2>
      <ul className="loading">{room.members.map(m => <li key={m.memberId}>{m.nickname} · {room.raceContext?.loadedIds.includes(m.memberId) ? '준비 완료' : '준비 중'}</li>)}</ul></div>}
    {room.phase === 'COUNTDOWN' && !waiting && <Countdown value={hud.countdown} />}
    {active && !waiting && room.phase === 'RACING' && <RaceHud hud={hud} courseId={room.courseId} onSettings={() => setSettings(true)} />}
    {room.phase === 'RESULTS' && !waitingResult && (view.result
      ? <Result result={view.result} courseId={room.courseId} memberId={session.memberId} pending={busy || !connected} host={host} solo={room.members.length === 1}
        onRestart={() => void restart()} onLobby={() => host ? command('room.returnLobby') : setWaitingResult(true)} />
      : <div className="center glass" role="status">기록을 정리하고 있어요…</div>)}
    {((active && waiting) || waitingResult) && <div className="center glass" role="status"><h2>다음 판을 기다리고 있어요</h2>
      <p>{view.progress ? `선두 ${Math.floor(view.progress.leaderProgress * 100)}% · 주행 ${view.progress.activeCount}명 · 완주 ${view.progress.finishCount}명` : '방장이 대기실로 돌아오면 함께 준비할 수 있어요.'}</p></div>}
    {room.phase === 'RACING' && room.raceContext?.mode === 'practice' && host && <button className="stop-practice glass" onClick={() => command('practice.stop', {}, true)}>연습 종료</button>}
    {room.phase === 'RACING' && room.raceContext?.mode === 'practice' && !waiting && room.members.length > 1 && <p className="friend-arrival glass" role="status">친구가 도착했어요. 연습 종료 후 함께 준비할 수 있어요.</p>}
    {room.phase === 'CLOSED' && <div className="center glass"><h2>방이 닫혔어요</h2><a href="/">홈으로</a></div>}
    {!connected && <div className="reconnecting glass" role="status">{connectionLabels[view.connection]} · 조작을 잠시 멈췄어요.</div>}
  </>;
}
