import { createServer, type Server } from 'node:http';
import { performance } from 'node:perf_hooks';
import { createOperations } from './operations.js';
import { defaultOrigins } from './origins.js';
import type { AddressInfo } from 'node:net';
import { WebSocketServer } from 'ws';
import { createClock, type Clock } from './clock.js';
import { createHttpHandler } from './http/handler.js';
import { withWebClient } from './http/web.js';
import { Room } from './rooms/room.js';
import { attachSocket } from './transport/socket.js';

export interface ServerOptions {
  clock?: Clock;
  autoTick?: boolean;
  allowedOrigins?: string[];
  trustedProxyIps?: string[];
  webRoot?: string;
}

export function createGameServer(options: ServerOptions = {}) {
  const clock = options.clock ?? createClock();
  const now = () => clock.now();
  const rooms = new Map<string, Room>();
  const origins = new Set(options.allowedOrigins ?? defaultOrigins());
  const operations = createOperations(() => ({ rooms: rooms.size, connections: [...rooms.values()].reduce((sum, room) => sum + room.state.members.filter(member => member.connected).length, 0),
    ...Object.fromEntries(['LOBBY','LOADING','COUNTDOWN','RACING','RESULTS'].map(phase => [phase, [...rooms.values()].filter(room => room.state.phase === phase).length])) }));
  const api = createHttpHandler(rooms, now, origins, operations, new Set(options.trustedProxyIps));
  const http = createServer(options.webRoot ? withWebClient(options.webRoot, api) : api);
  http.requestTimeout = 10_000; http.headersTimeout = 10_000;
  const sockets = new WebSocketServer({ noServer: true, maxPayload: 4096, perMessageDeflate: false });
  http.on('upgrade', (request, socket, head) => {
    if (sockets.clients.size >= 160 || request.url !== '/ws' || !request.headers.origin || !origins.has(request.headers.origin)) {
      socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
      return;
    }
    sockets.handleUpgrade(request, socket, head, ws => attachSocket(ws, rooms, now, operations));
  });
  const advance = () => {
    const startedAt = performance.now();
    let simulated = false;
    for (const [id, room] of rooms) {
      const tick = room.race?.tick;
      room.advance(now());
      simulated ||= tick !== undefined && tick !== room.race?.tick;
      if (room.closed) rooms.delete(id);
    }
    operations.advance(performance.now() - startedAt, simulated);
  };
  const timer = options.autoTick === false ? null : setInterval(advance, 8);
  timer?.unref();
  let closing: Promise<void> | undefined;
  return {
    rooms, advance, operations,
    drain() { operations.drain(); },
    get activeRaces() { return [...rooms.values()].filter(room => ['LOADING', 'COUNTDOWN', 'RACING'].includes(room.state.phase)).length; },
    async listen(port = 3101, host = '0.0.0.0'): Promise<number> {
      await new Promise<void>((resolve, reject) => { http.once('error', reject); http.listen(port, host, resolve); });
      return (http.address() as AddressInfo).port;
    },
    async close(): Promise<void> {
      operations.close();
      if (timer) clearInterval(timer);
      for (const room of rooms.values()) for (const seat of room.seats.values()) seat.peer?.close('ROOM_CLOSED', 1012);
      closing ??= closeTransports(http, sockets);
      return closing;
    },
  };
}

async function closeTransports(http: Server, sockets: WebSocketServer): Promise<void> {
  await Promise.all([...sockets.clients].map(socket => new Promise<void>(resolve => {
    const deadline = setTimeout(() => { socket.terminate(); resolve(); }, 250);
    socket.once('close', () => { clearTimeout(deadline); resolve(); });
    socket.close(1012, 'ROOM_CLOSED');
  })));
  await new Promise<void>(resolve => sockets.close(() => resolve()));
  await new Promise<void>((resolve, reject) => {
    http.close(error => error ? reject(error) : resolve()); http.closeAllConnections();
  });
}
