import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { WebSocket } from 'ws';
import { expect } from 'vitest';
import { ServerMessageSchema, type ServerMessage, type JoinRoomResponse, type CreateRoomResponse, type RoomState } from '@mong-racing/shared';
import { createGameServer } from '../src/server.js';

type Welcome = Extract<ServerMessage, { type: 'welcome' }>;
export type Client = { ws: WebSocket; messages: ServerMessage[]; welcome: Welcome; session: JoinRoomResponse };
export const waitFor = async (condition: () => boolean) => {
  await expect.poll(condition, { interval: 2, timeout: 1500 }).toBe(true);
};
export const state = (client: Client): RoomState => client.messages.filter(m => m.type === 'room.state').at(-1)?.roomState ?? client.welcome.roomState;
export const result = (client: Client) => client.messages.filter(m => m.type === 'race.result').at(-1)?.result;

export async function harness() {
  let time = 1_000_000;
  const server = createGameServer({ clock: { now: () => time }, autoTick: false });
  const base = `http://127.0.0.1:${await server.listen(0)}`;
  const sockets: WebSocket[] = [];
  const clients: Client[] = [];
  const profile = (n: number) => ({ nickname: `레이서${n}`, vehicleId: ['car', 'carriage', 'bicycle', 'motorcycle', 'horse', 'scooter'][n % 6] });
  async function post(path: string, n: number) {
    return fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(profile(n)) });
  }
  async function create() { return (await (await post('/api/rooms', 0)).json()) as CreateRoomResponse; }
  async function join(code: string, n = 1) { return post(`/api/rooms/${code}/members`, n); }
  async function connect(session: JoinRoomResponse): Promise<Client> {
    const ws = new WebSocket(base.replace('http:', 'ws:') + '/ws', { origin: 'http://localhost:5273' });
    sockets.push(ws);
    const messages: ServerMessage[] = [];
    ws.on('message', data => messages.push(ServerMessageSchema.parse(JSON.parse(data.toString()))));
    await once(ws, 'open');
    ws.send(JSON.stringify({ v: 1, type: 'hello', roomId: session.roomId, memberId: session.memberId, resumeToken: session.resumeToken, clientBuild: 'fixture' }));
    await waitFor(() => messages.some(m => m.type === 'welcome' || m.type === 'error'));
    const client = { ws, messages, welcome: messages.find(m => m.type === 'welcome') as Welcome, session };
    clients.push(client); return client;
  }
  async function command(client: Client, name: string, payload: unknown = {}, raceRelated = false, revision = state(client).revision) {
    const requestId = randomUUID();
    client.ws.send(JSON.stringify({ v: 1, type: 'command', connectionId: client.welcome.connectionId,
      requestId, name, payload, raceId: raceRelated ? state(client).raceContext?.raceId : null, expectedRoomRevision: revision }));
    if (name === 'item.use') { await new Promise(resolve => setTimeout(resolve, 5)); await advance(34); }
    await waitFor(() => client.messages.some(m => m.type === 'command.result' && m.requestId === requestId));
    return client.messages.find(m => m.type === 'command.result' && m.requestId === requestId) as Extract<ServerMessage, { type: 'command.result' }>;
  }
  async function advance(ms: number, heartbeat = true) {
    const until = time + ms;
    while (time < until - 1e-6) {
      time = Math.min(until, time + 1000 / 30);
      server.advance();
      if (heartbeat && Math.floor(time / 1000) !== Math.floor((time - 1000 / 30) / 1000)) {
        clients.filter(c => c.ws.readyState === WebSocket.OPEN && c.welcome).forEach(c => c.ws.send(JSON.stringify({ v: 1, type: 'ping', connectionId: c.welcome.connectionId, pingSeq: Math.floor(time), clientTimeMs: time })));
        await new Promise(resolve => setTimeout(resolve, 0));
      }
    }
    await new Promise(resolve => setTimeout(resolve, 2));
  }
  async function prepare(group: Client[], mode: 'race' | 'practice' = 'race') {
    for (const c of group) expect((await command(c, 'member.ready', { ready: true })).ok).toBe(true);
    await waitFor(() => state(group[0]!).members.every(m => m.ready));
    expect((await command(group[0]!, 'room.start', { mode })).ok).toBe(true);
    await waitFor(() => group.every(c => state(c).phase === 'LOADING'));
    return state(group[0]!).raceContext!;
  }
  async function loaded(group: Client[]) {
    for (const c of group) {
      const ctx = state(c).raceContext!;
      expect((await command(c, 'member.loaded', { configVersion: ctx.configVersion, courseVersion: ctx.courseVersion, assetManifestHash: ctx.assetManifestHash }, true)).ok).toBe(true);
    }
    await waitFor(() => group.every(c => state(c).phase === 'COUNTDOWN'));
  }
  return { server, create, join, connect, command, advance, prepare, loaded, base, elapseWithoutTimer(ms: number) { time += ms; },
    async close() { sockets.forEach(s => s.terminate()); await server.close(); } };
}
