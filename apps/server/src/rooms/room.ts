import { randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { BALANCE, COURSES, COURSE_IDS, ASSET_MANIFEST_HASH, getCourse, type RoomState, type CommandMessage, type CourseId } from '@mong-racing/shared';
import { Race } from '../races/race.js';
import { Peer } from '../transport/peer.js';
import { createSeat, commandFingerprint, tokenHash, type Profile, type Seat } from './membership.js';

type ItemUseCommand = Extract<CommandMessage, { name: 'item.use' }>;

export class Room {
  readonly id = randomUUID();
  readonly inviteCode = randomBytes(16).toString('base64url');
  readonly state: RoomState;
  readonly seats = new Map<string, Seat>();
  race: Race | null = null;
  closed = false;
  private order = 0;
  private lastActivity: number;
  private emptySince: number | null;
  private resultAt = 0;
  private lastSnapshotTick = -1;
  private lastProgressAt = -Infinity;
  private eventId = 0;
  private pendingUses = new Map<string, string>();

  constructor(profile: Profile, now: number, token: string, private canStart: () => boolean = () => true) {
    this.state = { roomId: this.id, invitePath: `/r/${this.inviteCode}`, revision: 0, phase: 'LOBBY',
      hostMemberId: null, courseId: COURSE_IDS[0], members: [], raceContext: null, phaseReason: null };
    this.lastActivity = now;
    this.emptySince = now;
    const seat = this.join(profile, now, token);
    if (typeof seat !== 'string') this.state.hostMemberId = seat.member.memberId;
  }

  join(profile: Profile, now: number, token: string): Seat | string {
    this.expire(now);
    if (this.closed) return 'ROOM_NOT_FOUND';
    if (['LOADING', 'COUNTDOWN'].includes(this.state.phase)) return 'STARTING';
    if (this.seats.size >= BALANCE.room.maxMembers) return 'ROOM_FULL';
    const number = Array.from({ length: 8 }, (_, i) => i + 1).find(n => !this.state.members.some(m => m.displayNumber === n))!;
    const seat = createSeat(profile, token, number, ++this.order, now, this.state.phase !== 'LOBBY');
    this.seats.set(seat.member.memberId, seat);
    this.state.members.push(seat.member);
    this.lastActivity = now;
    this.changed();
    return seat;
  }

  verify(memberId: string, token: string, now: number): string | null {
    const seat = this.seats.get(memberId);
    if (!seat) return 'INVALID_TOKEN';
    if (seat.member.reconnectDeadlineMs !== null && now >= seat.member.reconnectDeadlineMs) return 'SESSION_EXPIRED';
    return timingSafeEqual(Buffer.from(tokenHash(token)), Buffer.from(seat.token)) ? null : 'INVALID_TOKEN';
  }
  isCurrent(peer: Peer): boolean { return this.seats.get(peer.memberId!)?.peer === peer; }

  authenticate(peer: Peer, memberId: string, now: number): void {
    const seat = this.seats.get(memberId)!;
    seat.peer?.close('SESSION_REPLACED');
    seat.peer = peer; seat.authenticated = true;
    peer.memberId = memberId; peer.roomId = this.id;
    Object.assign(seat.member, { connected: true, reconnectDeadlineMs: null });
    this.emptySince = null;
    this.race?.setConnected(memberId, true);
    this.race?.resetInput(memberId);
    this.electHost();
    this.changed();
    this.welcome(peer, now);
  }

  welcome(peer: Peer, now: number): void {
    const racer = this.race?.players.some(p => p.memberId === peer.memberId);
    peer.send('welcome', { connectionId: peer.id, memberId: peer.memberId,
      roomState: this.state, snapshot: racer ? this.race!.snapshot(now, peer.memberId!) : null,
      result: this.race?.result ?? null });
  }
  disconnect(peer: Peer, now: number): void {
    if (!this.isCurrent(peer)) return;
    const seat = this.seats.get(peer.memberId!)!;
    seat.peer = null;
    Object.assign(seat.member, { connected: false, ready: false, reconnectDeadlineMs: now + BALANCE.network.reconnectGraceMs });
    this.race?.setConnected(peer.memberId!, false);
    this.noteEmpty(now);
    if (['LOADING', 'COUNTDOWN'].includes(this.state.phase)) this.lobby(now, 'DISCONNECTED');
    else this.changed();
  }

  private broadcast(type: string, payload: Record<string, unknown>): void { for (const seat of this.seats.values()) seat.peer?.send(type, payload); }
  private changed(): void { this.state.revision++; this.broadcast('room.state', { roomState: this.state }); }
  private electHost(): void {
    if (this.state.hostMemberId && this.seats.has(this.state.hostMemberId)) return;
    this.state.hostMemberId = this.state.members.find(m => m.connected)?.memberId ?? null;
  }
  private noteEmpty(now: number): void {
    if (![...this.seats.values()].some(s => s.peer)) this.emptySince ??= now;
  }
  private lobby(now: number, reason: string | null = null): void {
    Object.assign(this.state, { phase: 'LOBBY', phaseReason: reason, raceContext: null });
    this.state.members.forEach(m => { m.ready = false; m.seatState = 'lobby'; });
    this.race = null; this.lastActivity = now; this.changed();
  }

  command(peer: Peer, message: CommandMessage, now: number): void {
    this.expire(now);
    if (this.closed) return peer.error('ROOM_CLOSED', true);
    const seat = this.seats.get(peer.memberId!)!;
    const fingerprint = commandFingerprint(message);
    const previous = seat.commands.get(message.requestId);
    if (previous && now - previous.at < 120000) {
      peer.send('command.result', { requestId: message.requestId, ok: previous.fingerprint === fingerprint && previous.ok,
        code: previous.fingerprint === fingerprint ? previous.code : 'INVALID_ARGUMENT', roomRevision: previous.revision });
      return;
    }
    if (message.name === 'item.use' && this.state.phase === 'RACING' && this.race) {
      this.queueItem(seat, message, fingerprint, now);
      return;
    }
    const code = this.apply(seat, message, now);
    this.commandResult(seat, message, fingerprint, code, now);
  }

  private queueItem(seat: Seat, message: ItemUseCommand, fingerprint: string, now: number): void {
    if (message.raceId !== this.race!.raceId) {
      this.commandResult(seat, message, fingerprint, 'STALE_RACE', now); return;
    }
    const key = `${seat.member.memberId}:${message.requestId}`;
    const pending = this.pendingUses.get(key);
    if (pending) {
      if (pending !== fingerprint) seat.peer?.send('command.result', { requestId: message.requestId, ok: false, code: 'INVALID_ARGUMENT', roomRevision: this.state.revision });
      return;
    }
    this.pendingUses.set(key, fingerprint);
    this.race!.queueItemUse(seat.member.memberId, message.payload.itemInstanceId, code => {
      this.pendingUses.delete(key);
      this.commandResult(seat, message, fingerprint, code, now);
    });
  }

  private commandResult(seat: Seat, message: CommandMessage, fingerprint: string, code: string | null, now: number): void {
    if (code === null) this.lastActivity = now;
    const cached = { fingerprint, at: now, ok: code === null, code, revision: this.state.revision };
    seat.commands.set(message.requestId, cached);
    while (seat.commands.size > 512) seat.commands.delete(seat.commands.keys().next().value!);
    seat.peer?.send('command.result', { requestId: message.requestId, ok: cached.ok, code, roomRevision: cached.revision });
    if (cached.ok && message.name === 'member.leave') seat.peer?.close('LEFT');
  }

  private apply(seat: Seat, message: CommandMessage, now: number): string | null {
    const raceCommand = ['member.loaded', 'member.loadFailed', 'room.cancelStart', 'practice.stop', 'item.use'].includes(message.name);
    if (raceCommand ? message.raceId !== this.state.raceContext?.raceId : message.raceId !== null) return 'STALE_RACE';
    const hostCommand = ['room.course', 'room.start', 'room.cancelStart', 'room.returnLobby', 'member.kick', 'practice.stop'].includes(message.name);
    if (hostCommand && seat.member.memberId !== this.state.hostMemberId) return 'NOT_HOST';
    if (['room.start', 'room.returnLobby', 'member.kick'].includes(message.name) && message.expectedRoomRevision !== this.state.revision) return 'STALE_REVISION';
    switch (message.name) {
      case 'member.ready': case 'member.update':
        if (this.state.phase !== 'LOBBY') return 'WRONG_PHASE';
        Object.assign(seat.member, message.payload, message.name === 'member.update' ? { ready: false } : {});
        this.changed(); return null;
      case 'room.course': return this.selectCourse((message.payload as { courseId: CourseId }).courseId);
      case 'room.start': return this.start(message, now);
      case 'member.loaded': return this.loaded(seat, message, now);
      case 'member.loadFailed':
        if (!this.state.raceContext?.rosterIds.includes(seat.member.memberId)) return 'NOT_RACING';
        return this.cancelStart(now, 'LOAD_FAILED');
      case 'room.cancelStart': return this.cancelStart(now, 'CANCELLED');
      case 'practice.stop':
        if (this.state.phase !== 'RACING' || this.race?.mode !== 'practice' || !this.race.players.some(p => p.memberId === seat.member.memberId)) return 'WRONG_PHASE';
        this.race.cancel('CANCELLED', 'PRACTICE_STOPPED'); this.results(now); return null;
      case 'room.returnLobby':
        if (this.state.phase !== 'RESULTS') return 'WRONG_PHASE';
        this.lobby(now); return null;
      case 'member.kick': return this.kick(message, now);
      case 'member.leave': this.remove(seat.member.memberId, now, 'LEFT'); return null;
      case 'item.use': return 'NOT_RACING';
    }
  }

  private start(message: CommandMessage, now: number): string | null {
    if (!this.canStart()) return 'SERVER_BUSY';
    if (this.state.phase !== 'LOBBY') return 'WRONG_PHASE';
    const mode = (message.payload as { mode: 'practice' | 'race' }).mode;
    const count = this.seats.size;
    if (mode === 'practice' ? count !== 1 : count < 2) return 'BAD_MEMBER_COUNT';
    if (this.state.members.some(m => !m.connected || !m.ready)) return 'NOT_READY';
    this.state.phase = 'LOADING'; this.state.phaseReason = null;
    this.state.members.forEach(m => { m.seatState = 'racer'; });
    this.state.raceContext = { raceId: randomUUID(), mode, rosterIds: this.state.members.map(m => m.memberId), loadedIds: [],
      courseId: this.state.courseId, courseVersion: COURSES[this.state.courseId].courseVersion, configVersion: BALANCE.configVersion,
      assetManifestHash: ASSET_MANIFEST_HASH, loadingDeadlineMs: now + BALANCE.room.loadingTimeoutMs, startAtMs: null };
    this.changed(); this.broadcast('race.prepare', { context: this.state.raceContext }); return null;
  }

  // Everyone readied for the previous course, so a change asks them to confirm again.
  private selectCourse(courseId: CourseId): string | null {
    if (this.state.phase !== 'LOBBY') return 'WRONG_PHASE';
    if (courseId === this.state.courseId) return null;
    this.state.courseId = courseId;
    this.state.members.forEach(m => { m.ready = false; });
    this.changed(); return null;
  }

  private loaded(seat: Seat, message: CommandMessage, now: number): string | null {
    if (this.state.phase !== 'LOADING') return 'WRONG_PHASE';
    const context = this.state.raceContext!;
    if (!context.rosterIds.includes(seat.member.memberId)) return 'NOT_RACING';
    const versions = message.payload as { configVersion: string; courseVersion: string; assetManifestHash: string };
    if (Object.entries(versions).some(([key, value]) => context[key as keyof typeof versions] !== value)) {
      this.lobby(now, 'VERSION_MISMATCH'); return 'VERSION_MISMATCH';
    }
    if (!context.loadedIds.includes(seat.member.memberId)) context.loadedIds.push(seat.member.memberId);
    if (context.loadedIds.length !== context.rosterIds.length) { this.changed(); return null; }
    context.startAtMs = now + BALANCE.room.countdownMs;
    this.race = new Race(context.raceId, context.startAtMs, this.state.members, context.mode, getCourse(context.courseId));
    this.lastSnapshotTick = -1; this.eventId = 0; this.lastProgressAt = -Infinity;
    this.state.phase = 'COUNTDOWN'; this.changed();
    for (const s of this.seats.values()) s.peer?.send('race.start', { raceId: context.raceId, startAtMs: context.startAtMs,
      initialSnapshot: this.race.snapshot(now, s.member.memberId) });
    return null;
  }
  private cancelStart(now: number, reason: string): string | null {
    if (!['LOADING', 'COUNTDOWN'].includes(this.state.phase)) return 'WRONG_PHASE';
    this.lobby(now, reason); return null;
  }
  private kick(message: CommandMessage, now: number): string | null {
    if (this.state.phase !== 'LOBBY') return 'WRONG_PHASE';
    const id = (message.payload as { targetMemberId: string }).targetMemberId;
    if (id === this.state.hostMemberId || !this.seats.has(id)) return 'INVALID_ARGUMENT';
    const peer = this.seats.get(id)!.peer;
    this.remove(id, now, 'LEFT'); peer?.close('KICKED'); return null;
  }
  private remove(id: string, now: number, reason: 'LEFT' | 'DISCONNECTED'): void {
    this.race?.setConnected(id, false); this.race?.dnf(id, reason);
    this.seats.delete(id); this.state.members = this.state.members.filter(m => m.memberId !== id);
    this.electHost(); this.noteEmpty(now);
    if (['LOADING', 'COUNTDOWN'].includes(this.state.phase)) this.lobby(now, reason);
    else this.changed();
  }

  advance(now: number): void {
    this.expire(now);
    if (this.closed) return;
    if (this.state.phase === 'RESULTS' && now - this.resultAt >= BALANCE.room.resultsTimeoutMs) this.lobby(now);
    if (this.state.phase === 'COUNTDOWN' && now >= this.state.raceContext!.startAtMs!) { this.state.phase = 'RACING'; this.changed(); }
    if (this.state.phase === 'RACING') this.advanceRace(now);
  }
  private advanceRace(now: number): void {
    const race = this.race!;
    race.advance(now);
    for (const { event, tick } of race.drainEvents()) {
      const payload = { eventId: ++this.eventId, raceId: race.raceId, tick, event };
      if (event.kind === 'ITEM_GRANTED') this.seats.get(event.memberId)?.peer?.send('race.event', payload);
      else this.sendRacers('race.event', payload);
    }
    if (race.tick - this.lastSnapshotTick >= BALANCE.network.simulationHz / BALANCE.network.snapshotHz || race.result) {
      this.lastSnapshotTick = race.tick;
      for (const p of race.players) this.seats.get(p.memberId)?.peer?.send('race.snapshot', { snapshot: race.snapshot(now, p.memberId) }, true);
    }
    if (now - this.lastProgressAt >= 1000) { this.lastProgressAt = now; this.progress(); }
    if (race.result) this.results(now);
  }
  private sendRacers(type: string, payload: Record<string, unknown>): void {
    for (const player of this.race!.players) this.seats.get(player.memberId)?.peer?.send(type, payload);
  }
  private progress(): void {
    const race = this.race!;
    for (const member of this.state.members.filter(m => m.seatState === 'waiting')) this.seats.get(member.memberId)?.peer?.send('race.progress', {
      raceId: race.raceId, mode: race.mode, leaderProgress: Math.min(1, Math.max(...race.players.map(p => p.s)) / race.course.config.lengthM),
      activeCount: race.players.filter(p => p.status === 'ACTIVE').length, finishCount: race.players.filter(p => p.status === 'FINISHED').length,
      deadlineElapsedMs: race.deadlineElapsedMs });
  }
  private results(now: number): void {
    this.state.phase = 'RESULTS'; this.resultAt = now; this.changed(); this.broadcast('race.result', { result: this.race!.result });
  }
  private expire(now: number): void {
    for (const seat of [...this.seats.values()]) {
      if (seat.peer && now - seat.peer.lastReceived >= BALANCE.network.heartbeatTimeoutMs) {
        const peer = seat.peer; peer.socket.terminate(); this.disconnect(peer, now);
      }
      if (seat.member.reconnectDeadlineMs !== null && now >= seat.member.reconnectDeadlineMs) this.remove(seat.member.memberId, now, 'DISCONNECTED');
      for (const [id, command] of seat.commands) if (now - command.at >= 120000) seat.commands.delete(id);
    }
    if (this.state.phase === 'LOADING' && now >= this.state.raceContext!.loadingDeadlineMs) this.lobby(now, 'LOADING_TIMEOUT');
    if ((this.emptySince !== null && now - this.emptySince >= BALANCE.room.emptyRoomTtlMs) ||
      (this.state.phase === 'LOBBY' && now - this.lastActivity >= BALANCE.room.lobbyIdleTtlMs)) {
      this.closed = true; this.state.phase = 'CLOSED'; this.changed();
      for (const seat of this.seats.values()) seat.peer?.close('ROOM_CLOSED');
      this.seats.clear(); this.state.members = []; this.race = null;
    }
  }
}
