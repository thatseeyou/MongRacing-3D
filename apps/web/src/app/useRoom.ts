import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { ASSET_MANIFEST_HASH, CONFIG_VERSION, COURSES } from '@mong-racing/shared';
import { emptyHud } from '../game/frame';
import { Session } from '../net/session';
import { uniqueDefaultName } from './names';

function useLoading(session: Session, rendererReady: boolean, rendererFailed: boolean) {
  const view = useSyncExternalStore(session.subscribe, session.getView);
  const loadedRace = useRef('');
  useEffect(() => {
    const context = view.room?.raceContext;
    if (view.room?.phase !== 'LOADING') { loadedRace.current = ''; return; }
    if ((!rendererReady && !rendererFailed) || view.connection !== 'connected' || !context || loadedRace.current === context.raceId) return;
    loadedRace.current = context.raceId;
    const versions = { configVersion: CONFIG_VERSION, courseVersion: COURSES[context.courseId].courseVersion, assetManifestHash: ASSET_MANIFEST_HASH };
    const matches = Object.entries(versions).every(([key, value]) => context[key as keyof typeof versions] === value);
    const task = rendererFailed ? session.command('member.loadFailed', { reason: 'ASSET_DECODE' }, true) : matches ? session.command('member.loaded', versions, true)
      : session.command('member.loadFailed', { reason: 'VERSION_MISMATCH' }, true);
    void task.catch((error) => session.report(error));
  }, [view.room, view.connection, rendererReady, rendererFailed, session]);
}

function useSessionLifecycle(session: Session, active: boolean) {
  useEffect(() => { session.restore(); return () => session.destroy(); }, [session]);
  useEffect(() => {
    const back = () => {
      const room = session.getView().room;
      if (!room || location.pathname === room.invitePath) return;
      if (active && !window.confirm('진행 중인 경주를 나갈까요?')) { history.pushState({}, '', room.invitePath); return; }
      const task = session.getView().connection === 'connected' ? session.command('member.leave') : Promise.resolve();
      void task.catch(() => {}).finally(() => { session.destroy(); location.assign('/'); });
    };
    window.addEventListener('popstate', back);
    return () => window.removeEventListener('popstate', back);
  }, [active, session]);
  useEffect(() => {
    const unload = (event: BeforeUnloadEvent) => {
      if (active && session.getView().connection === 'connected') { event.preventDefault(); event.returnValue = ''; }
    };
    window.addEventListener('beforeunload', unload);
    return () => window.removeEventListener('beforeunload', unload);
  }, [active, session]);
}

function useDistinctDefaultName(session: Session) {
  const view = useSyncExternalStore(session.subscribe, session.getView);
  const sent = useRef('');
  useEffect(() => {
    const room = view.room, self = room?.members.find(m => m.memberId === session.memberId);
    if (!room || !self || room.phase !== 'LOBBY' || view.connection !== 'connected') return;
    const nickname = uniqueDefaultName(room, self);
    if (!nickname || sent.current === `${room.roomId}:${nickname}`) return;
    sent.current = `${room.roomId}:${nickname}`;
    void session.command('member.update', { nickname, vehicleId: self.vehicleId }).catch(error => session.report(error));
  }, [view.room, view.connection, session]);
}

export function useRoom() {
  const [session] = useState(() => new Session());
  const view = useSyncExternalStore(session.subscribe, session.getView);
  const [hud, setHud] = useState(emptyHud);
  const [rendererReady, setRendererReady] = useState(false);
  const [rendererFailed, setRendererFailed] = useState(false);
  const [settings, setSettings] = useState(false);
  const [busy, setBusy] = useState(false);
  const room = view.room;
  const connected = view.connection === 'connected';
  const active = room?.phase === 'RACING' || room?.phase === 'COUNTDOWN';
  useSessionLifecycle(session, active);
  useLoading(session, rendererReady, rendererFailed);
  useDistinctDefaultName(session);
  const action = async (task: () => Promise<void>) => {
    setBusy(true); session.clearError();
    try { await task(); } catch (error) { session.report(error); }
    finally { setBusy(false); }
  };
  const start = async () => {
    const solo = session.getView().room?.members.length === 1;
    if (solo) await session.command('member.ready', { ready: true });
    await session.command('room.start', { mode: solo ? 'practice' : 'race' });
  };
  const restart = () => action(async () => { await session.command('room.returnLobby'); await start(); });
  const leave = () => action(async () => {
    if (active && !window.confirm('방을 나갈까요? 진행 중이면 미완주로 기록돼요.')) return;
    if (connected) await session.command('member.leave');
    session.destroy(); location.assign('/');
  });
  return { session, view, room, hud, setHud, rendererReady, setRendererReady,
    rendererFailed, setRendererFailed, settings, setSettings, busy, connected, active, action, start, restart, leave };
}

export type RoomController = ReturnType<typeof useRoom>;
