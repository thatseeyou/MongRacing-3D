import type { IncomingMessage, ServerResponse } from 'node:http';
import { isIP } from 'node:net';
import { randomBytes } from 'node:crypto';
import { CreateRoomRequestSchema } from '@mong-racing/shared';
import type { Operations } from '../operations.js';
import { Room } from '../rooms/room.js';

export const respond = (res: ServerResponse, status: number, payload: unknown): void => {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(payload));
};
export const failure = (res: ServerResponse, status: number, code: string): void => respond(res, status, { error: { code, message: code } });

async function body(req: IncomingMessage): Promise<unknown> {
  let bytes = 0;
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    bytes += chunk.length;
    if (bytes > 4096) throw new Error('BODY_TOO_LARGE');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

export function createHttpHandler(rooms: Map<string, Room>, now: () => number, allowedOrigins: Set<string>, operations: Operations, trustedProxyIps = new Set<string>()) {
  const creations = new Map<string, number[]>();
  const joins = new Map<string, number[]>();
  const clientIp = (req: IncomingMessage) => {
    const remote = req.socket.remoteAddress ?? 'unknown', forwarded = req.headers['x-forwarded-for'];
    return trustedProxyIps.has(remote) && typeof forwarded === 'string' && isIP(forwarded) ? forwarded : remote;
  };
  return async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    if (req.headers.origin && !allowedOrigins.has(req.headers.origin)) return failure(res, 403, 'INVALID_ORIGIN');
    if (req.url === '/healthz') return respond(res, 200, { ok: true });
    if (req.url === '/readyz') return respond(res, !operations.draining && rooms.size < 10 ? 200 : 503, { ok: !operations.draining && rooms.size < 10, draining: operations.draining });
    if (req.url === '/metricsz') return respond(res, 200, { ...operations.snapshot(), rooms: rooms.size, connections: [...rooms.values()].reduce((sum, room) => sum + room.state.members.filter(member => member.connected).length, 0) });
    if (req.method === 'POST' && req.url === '/api/rooms') {
      await createRoom(req, res, rooms, now, creations, operations, clientIp(req));
      return;
    }
    const match = /^\/api\/rooms\/([A-Za-z0-9_-]+)(\/members)?$/.exec(req.url ?? '');
    if (!match) return failure(res, 404, 'ROOM_NOT_FOUND');
    const room = [...rooms.values()].find(candidate => candidate.inviteCode === match[1]);
    if (!room) return failure(res, 404, 'ROOM_NOT_FOUND');
    if (req.method === 'POST' && match[2]) {
      if (!allowAttempt(joins, clientIp(req), now(), 20, Infinity)) return failure(res, 429, 'RATE_LIMITED');
      try {
        const profile = CreateRoomRequestSchema.safeParse(await body(req));
        if (!profile.success) return failure(res, 400, 'INVALID_ARGUMENT');
        const resumeToken = randomBytes(32).toString('base64url');
        const seat = room.join(profile.data, now(), resumeToken);
        if (typeof seat === 'string') return failure(res, seat === 'ROOM_NOT_FOUND' ? 404 : 409, seat);
        return respond(res, 201, { roomId: room.id, memberId: seat.member.memberId, resumeToken, roomState: room.state });
      } catch { return failure(res, 400, 'INVALID_ARGUMENT'); }
    }
    if (req.method !== 'GET' || match[2]) return failure(res, 404, 'ROOM_NOT_FOUND');
    respond(res, 200, { roomId: room.id, phase: room.state.phase, memberCount: room.state.members.length, maxMembers: 8,
      joinable: room.state.members.length < 8 && ['LOBBY', 'RACING', 'RESULTS'].includes(room.state.phase), mode: room.state.raceContext?.mode ?? null });
  };
}

async function createRoom(req: IncomingMessage, res: ServerResponse, rooms: Map<string, Room>, now: () => number, creations: Map<string, number[]>, operations: Operations, ip: string): Promise<void> {
  if (operations.draining || rooms.size >= 10) return failure(res, 503, 'SERVER_BUSY');
  const time = now();
  if (!allowAttempt(creations, ip, time, 3, 20)) return failure(res, 429, 'RATE_LIMITED');
  try {
    const profile = CreateRoomRequestSchema.safeParse(await body(req));
    if (!profile.success) return failure(res, 400, 'INVALID_ARGUMENT');
    if (operations.draining || rooms.size >= 10) return failure(res, 503, 'SERVER_BUSY');
    const resumeToken = randomBytes(32).toString('base64url');
    const room = new Room(profile.data, time, resumeToken, () => !operations.draining);
    rooms.set(room.id, room);
    respond(res, 201, { roomId: room.id, inviteCode: room.inviteCode, invitePath: room.state.invitePath,
      memberId: room.state.members[0]!.memberId, resumeToken, roomState: room.state });
  } catch {
    failure(res, 400, 'INVALID_ARGUMENT');
  }
}

function allowAttempt(attempts: Map<string, number[]>, ip: string, now: number, minute: number, hour: number): boolean {
  for (const [key, times] of attempts) if (now - times.at(-1)! >= 3600000) attempts.delete(key);
  const recent = (attempts.get(ip) ?? []).filter(at => now - at < 3600000);
  if (recent.length >= hour || recent.filter(at => now - at < 60000).length >= minute) return false;
  attempts.set(ip, [...recent, now]); return true;
}
