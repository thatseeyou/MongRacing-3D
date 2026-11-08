import {
  DEFAULT_CHARACTER, CLIENT_BUILD, ClientMessageSchema, CreateRoomResponseSchema, JoinRoomResponseSchema, PublicRoomResponseSchema, ServerMessageSchema,
} from '@mong-racing/shared';
import type { CharacterId, RaceResult, RoomState, ServerMessage, Snapshot, VehicleId, PublicRoomResponse, RaceEvent } from '@mong-racing/shared';
import { ItemFeedback, rejectionText } from '../game/item-feedback';
import { ServerClock } from './clock';

type Credentials = { roomId: string; memberId: string; resumeToken: string };
export type Connection = 'idle' | 'connecting' | 'connected' | 'reconnecting' | 'failed';
export type SessionView = {
  room: RoomState | null; result: RaceResult | null; connection: Connection;
  invitation: PublicRoomResponse | null; progress: Extract<ServerMessage, { type: 'race.progress' }> | null; error: string | null; rtt: number | null; pending: boolean; expired: boolean;
};
type Pending = { resolve: () => void; reject: (error: Error) => void; timer: ReturnType<typeof setTimeout> };
const storageKey = (path: string) => `mong-racing:session:${path}`;

export class Session {
  readonly clock = new ServerClock();
  readonly items = new ItemFeedback();
  snapshot: Snapshot | null = null;
  snapshotReceivedAt = 0;
  snapshots: Snapshot[] = [];
  memberId = '';
  connectionEpoch = 0;
  private effectListeners = new Set<(event: RaceEvent) => void>();
  subscribeEffects = (listener: (event: RaceEvent) => void) => { this.effectListeners.add(listener); return () => { this.effectListeners.delete(listener); }; };
  private credentials: Credentials | null = null;
  private socket: WebSocket | null = null;
  private connectionId = '';
  private inputSeq = 0;
  private pingSeq = 0;
  private stopped = false;
  private retries = 0;
  private lastReceivedAt = 0;
  private heartbeat: ReturnType<typeof setInterval> | undefined;
  private retryTimer: ReturnType<typeof setTimeout> | undefined;
  private listeners = new Set<() => void>();
  private pending = new Map<string, Pending>();
  private view: SessionView = { invitation: null, progress: null, room: null, result: null, connection: 'idle', error: null, rtt: null, pending: false, expired: false };

  getView = () => this.view;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };

  private update(patch: Partial<SessionView>) {
    this.view = { ...this.view, ...patch };
    this.listeners.forEach((listener) => listener());
  }

  async create(nickname: string, vehicleId: VehicleId = 'car', characterId: CharacterId = DEFAULT_CHARACTER) {
    this.update({ pending: true, error: null });
    try {
      const response = await fetch('/api/rooms', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nickname, vehicleId, characterId }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error?.message ?? '연습실을 만들 수 없어요. 다시 시도해 주세요.');
      const data = CreateRoomResponseSchema.parse(body);
      sessionStorage.setItem(storageKey(data.invitePath), JSON.stringify(data));
      history.pushState({}, '', data.invitePath);
      this.attach(data);
    } catch (error) { this.report(error); }
    finally { this.update({ pending: false }); }
  }

  async join(nickname: string, vehicleId: VehicleId, characterId: CharacterId = DEFAULT_CHARACTER) {
    this.update({ pending: true, error: null });
    try {
      const response = await fetch(`/api/rooms/${location.pathname.split('/')[2]}/members`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nickname, vehicleId, characterId }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(`입장할 수 없어요. (${body.error?.code})`);
      const data = JoinRoomResponseSchema.parse(body);
      sessionStorage.setItem(storageKey(location.pathname), JSON.stringify(data));
      this.attach(data);
    } catch (error) { this.report(error); }
    finally { this.update({ pending: false }); }
  }

  private async inspectInvitation() {
    if (!/^\/r\/[A-Za-z0-9_-]+$/.test(location.pathname)) return;
    try {
      const response = await fetch(`/api/rooms/${location.pathname.split('/')[2]}`);
      if (!response.ok) throw new Error('방이 닫혔거나 초대 링크가 유효하지 않아요.');
      this.update({ invitation: PublicRoomResponseSchema.parse(await response.json()) });
    } catch (error) { this.report(error); }
  }

  restore() {
    const raw = sessionStorage.getItem(storageKey(location.pathname));
    if (!raw) { void this.inspectInvitation(); return; }
    try { this.attach(JSON.parse(raw) as Credentials); }
    catch { sessionStorage.removeItem(storageKey(location.pathname)); }
  }

  private attach(credentials: Credentials) {
    const { roomId, memberId, resumeToken } = credentials;
    this.credentials = { roomId, memberId, resumeToken };
    this.memberId = credentials.memberId;
    this.stopped = false;
    this.open();
    this.heartbeat = setInterval(() => this.pulse(), 2000);
  }

  private open() {
    if (!this.credentials || this.stopped) return;
    this.update({ connection: this.retries ? 'reconnecting' : 'connecting' });
    const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const socket = new WebSocket(`${protocol}//${location.host}/ws`);
    this.socket = socket;
    socket.onopen = () => this.send({ v: 1, type: 'hello', ...this.credentials, clientBuild: CLIENT_BUILD });
    socket.onmessage = (event) => this.receive(event.data);
    socket.onclose = () => { if (this.socket === socket) this.disconnected(); };
    socket.onerror = () => { this.update({ error: '서버에 연결할 수 없어요. 로컬 서버 실행 상태를 확인해 주세요.' }); };
  }

  private receive(raw: unknown) {
    try {
      if (typeof raw !== 'string') throw new Error('지원하지 않는 서버 메시지예요.');
      const message = ServerMessageSchema.parse(JSON.parse(raw));
      this.lastReceivedAt = Date.now();
      this.clock.seed(message.serverTimeMs);
      this.apply(message);
    } catch { this.update({ error: '서버 응답 버전이 맞지 않아요. 새로고침해 주세요.' }); }
  }

  private apply(message: ServerMessage) {
    switch (message.type) {
      case 'welcome': return this.welcome(message);
      case 'room.state': return this.setRoom(message.roomState);
      case 'race.snapshot': return this.setSnapshot(message.snapshot);
      case 'race.start': return this.setSnapshot(message.initialSnapshot);
      case 'race.event':
        if (this.items.accept(message.raceId, message.eventId, message.tick, message.event, this.memberId)) this.effectListeners.forEach(listener => listener(message.event));
        return;
      case 'race.result': return this.update({ result: message.result });
      case 'race.progress': return this.update({ progress: message });
      case 'command.result': return this.resolveCommand(message);
      case 'pong': return this.update({ rtt: this.clock.observe(message.serverTimeMs, message.clientTimeMs) });
      case 'session.closed': return this.expire(message.code);
      case 'error':
        this.update({ error: `${message.message} (${message.code})` });
        if (message.fatal) this.expire(message.code);
    }
  }

  private welcome(message: Extract<ServerMessage, { type: 'welcome' }>) {
    if (message.connectionId !== this.connectionId) { this.inputSeq = 0; this.connectionEpoch++; }
    this.connectionId = message.connectionId;
    this.retries = 0;
    this.snapshots = message.snapshot ? [message.snapshot] : [];
    this.snapshot = message.snapshot;
    this.items.restore(message.snapshot?.raceId ?? '', message.snapshot?.tick ?? -1);
    this.snapshotReceivedAt = performance.now();
    this.update({ room: message.roomState, result: message.result, connection: 'connected', error: null });
  }

  private setRoom(room: RoomState) {
    if (this.view.room && room.revision < this.view.room.revision) return;
    if (room.phase === 'LOBBY') { this.snapshot = null; this.snapshots = []; this.items.restore('', -1); }
    this.update({ room, ...(room.phase === 'LOBBY' ? { result: null, progress: null } : {}) });
  }

  private setSnapshot(snapshot: Snapshot) {
    if (snapshot.raceId !== this.view.room?.raceContext?.raceId) return;
    if (this.snapshot?.raceId === snapshot.raceId && snapshot.snapshotId < this.snapshot.snapshotId) return;
    if (snapshot.raceId !== this.snapshot?.raceId) this.items.restore(snapshot.raceId, -1);
    this.snapshots = [...this.snapshots.filter(s => s.raceId === snapshot.raceId), snapshot].slice(-12);
    this.snapshot = snapshot;
    this.snapshotReceivedAt = performance.now();
  }

  private resolveCommand(message: Extract<ServerMessage, { type: 'command.result' }>) {
    const pending = this.pending.get(message.requestId);
    if (!pending) return;
    clearTimeout(pending.timer);
    this.pending.delete(message.requestId);
    if (message.ok) pending.resolve();
    else pending.reject(new Error(`요청을 완료하지 못했어요. (${message.code})`));
  }

  command(name: string, payload: unknown = {}, raceRelated = false) {
    if (this.view.connection !== 'connected') return Promise.reject(new Error('서버 연결을 기다려 주세요.'));
    // randomUUID is missing on plain-HTTP LAN origins (non-secure context); getRandomValues is not.
    const requestId = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
    return new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(requestId);
        reject(new Error('서버 응답을 기다리는 중이에요. 상태를 확인하고 다시 시도해 주세요.'));
      }, 5000);
      this.pending.set(requestId, { resolve, reject, timer });
      this.send({ v: 1, type: 'command', connectionId: this.connectionId, requestId, name, payload,
        raceId: raceRelated ? this.view.room?.raceContext?.raceId ?? null : null,
        expectedRoomRevision: this.view.room?.revision });
    });
  }

  async useItem(): Promise<void> {
    const held = this.snapshot?.self?.heldItem;
    if (!held || this.items.pending || this.view.room?.phase !== 'RACING') return;
    this.items.pending = true;
    try { await this.command('item.use', { itemInstanceId: held.itemInstanceId }, true); }
    catch (error) { this.items.show(rejectionText(error), error instanceof Error && error.message.includes('(NO_TARGET)') ? 1000 : undefined); }
    finally { this.items.pending = false; }
  }

  input(axis: -1 | 0 | 1, throttle: -1 | 0 | 1, jump: boolean) {
    const raceId = this.view.room?.raceContext?.raceId;
    if (this.view.connection !== 'connected' || this.view.room?.phase !== 'RACING' || !raceId || !this.snapshot?.players.some(p => p.memberId === this.memberId && p.status === 'ACTIVE')) return null;
    const seq = ++this.inputSeq;
    this.send({ v: 1, type: 'input', connectionId: this.connectionId, raceId, inputSeq: seq, axis, throttle, jump });
    return seq;
  }

  resync() { this.send({ v: 1, type: 'resync', connectionId: this.connectionId }); }

  private send(message: unknown) {
    if (this.socket?.readyState !== WebSocket.OPEN || this.socket.bufferedAmount > 16_384) return;
    const checked = ClientMessageSchema.safeParse(message);
    if (checked.success) this.socket.send(JSON.stringify(checked.data));
    else this.update({ error: '요청 계약이 맞지 않아요. 새로고침해 주세요.' });
  }

  private pulse() {
    if (this.view.connection !== 'connected') return;
    if (Date.now() - this.lastReceivedAt > 6000) { this.socket?.close(); return; }
    this.send({ v: 1, type: 'ping', connectionId: this.connectionId, pingSeq: ++this.pingSeq, clientTimeMs: Date.now() });
  }

  private disconnected() {
    this.connectionId = '';
    this.rejectPending();
    if (this.stopped) return;
    if (this.retries >= 5) { this.update({ connection: 'failed', error: '연결이 끊겼어요. 연결 재시도로 돌아올 수 있어요.' }); return; }
    this.update({ connection: 'reconnecting' });
    const delay = [500, 1000, 2000, 2000, 2000][this.retries++];
    this.retryTimer = setTimeout(() => this.open(), delay + Math.random() * 200);
  }

  rejoin() {
    this.destroy(); this.credentials = null; this.memberId = ''; this.snapshot = null; this.snapshots = [];
    this.update({ room: null, result: null, expired: false, connection: 'idle', error: null });
    void this.inspectInvitation();
  }
  retry = () => { this.retries = 0; this.open(); };
  report(error: unknown) { this.update({ error: error instanceof Error ? error.message : '다시 시도해 주세요.' }); }
  clearError = () => this.update({ error: null });

  private expire(code: string) {
    this.stopped = true;
    this.socket?.close();
    sessionStorage.removeItem(storageKey(location.pathname));
    clearInterval(this.heartbeat);
    clearTimeout(this.retryTimer);
    this.rejectPending();
    this.update({ connection: 'failed', expired: true, error: ['ROOM_CLOSED', 'ROOM_NOT_FOUND'].includes(code) ? '방이 닫혔어요. 서버 점검·재시작 때 방과 기록은 사라져요. 새 방을 만들어 주세요.' : `세션이 종료되었어요. (${code})` });
  }

  private rejectPending() {
    this.pending.forEach(({ reject, timer }) => { clearTimeout(timer); reject(new Error('연결이 끊겨 요청 상태를 확인해야 해요.')); });
    this.pending.clear();
  }

  destroy() {
    this.stopped = true;
    clearInterval(this.heartbeat);
    clearTimeout(this.retryTimer);
    this.rejectPending();
    this.socket?.close();
  }
}
