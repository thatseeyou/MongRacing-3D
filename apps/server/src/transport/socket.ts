import { ClientMessageSchema, type ClientMessage } from '@mong-racing/shared';
import type { WebSocket } from 'ws';
import { Room } from '../rooms/room.js';
import type { Operations } from '../operations.js';
import { Peer } from './peer.js';

export function attachSocket(socket: WebSocket, rooms: Map<string, Room>, now: () => number, operations?: Operations): void {
  const peer = new Peer(socket, now, operations?.sent);
  const deadline = setTimeout(() => { if (!peer.memberId) peer.error('INVALID_TOKEN', true); }, 5000);
  deadline.unref();
  socket.on('message', (raw, binary) => {
    if (!peer.allow('frames', 60, 120)) return peer.error('RATE_LIMITED', true);
    if (binary) return peer.error('INVALID_ARGUMENT', true);
    try {
      const parsed = ClientMessageSchema.safeParse(JSON.parse(raw.toString()));
      if (!parsed.success) return peer.error('INVALID_ARGUMENT');
      const message = parsed.data;
      peer.lastReceived = now();
      if (message.type === 'hello') {
        authenticate(peer, message, rooms, now(), operations);
        if (peer.memberId) clearTimeout(deadline);
      } else route(peer, message, rooms, now());
    } catch { peer.error('INVALID_ARGUMENT'); }
  });
  socket.on('error', () => {});
  socket.on('close', () => {
    clearTimeout(deadline);
    if (peer.roomId) rooms.get(peer.roomId)?.disconnect(peer, now());
  });
}

function authenticate(peer: Peer, message: Extract<ClientMessage, { type: 'hello' }>, rooms: Map<string, Room>, now: number, operations?: Operations): void {
  if (peer.memberId) return peer.error('INVALID_ARGUMENT', true);
  const room = rooms.get(message.roomId);
  if (!room || room.closed) return peer.error('ROOM_NOT_FOUND', true);
  const error = room.verify(message.memberId, message.resumeToken, now);
  if (error) return peer.error(error, true);
  operations?.count(room.seats.get(message.memberId)?.member.connected ? 'session.replaced' : room.seats.get(message.memberId)?.authenticated ? 'session.reconnected' : 'session.authenticated');
  room.authenticate(peer, message.memberId, now);
}

function route(peer: Peer, message: Exclude<ClientMessage, { type: 'hello' }>, rooms: Map<string, Room>, now: number): void {
  if (!peer.memberId || !peer.roomId) return peer.error('INVALID_TOKEN', true);
  const room = rooms.get(peer.roomId);
  if (!room || room.closed) return peer.error('ROOM_CLOSED', true);
  if (!room.isCurrent(peer) || message.connectionId !== peer.id) return peer.error('SESSION_REPLACED', true);
  if (message.type === 'input') {
    if (!peer.allow('input', 30, 60)) return peer.error('RATE_LIMITED');
    if (message.raceId !== room.race?.raceId || room.state.phase !== 'RACING') return;
    room.race.input(peer.memberId, { axis: message.axis, throttle: message.throttle, jump: message.jump }, message.inputSeq, now);
  } else if (message.type === 'command') {
    if (!peer.allow('command', 10, 20)) return peer.error('RATE_LIMITED');
    room.command(peer, message, now);
  } else if (message.type === 'ping') {
    if (!peer.allow('ping', 2, 2)) return peer.error('RATE_LIMITED');
    peer.send('pong', { pingSeq: message.pingSeq, clientTimeMs: message.clientTimeMs });
  } else if (message.type === 'resync' && peer.allow('resync', 1)) room.welcome(peer, now);
}
