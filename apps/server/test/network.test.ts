import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { WebSocket } from 'ws';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BALANCE, ServerMessageSchema, type ServerMessage, type CreateRoomResponse } from '@mong-racing/shared';
import { createGameServer } from '../src/server.js';

let time: number;
let server: ReturnType<typeof createGameServer>;
let base: string;
let sockets: WebSocket[];
const origin = 'http://localhost:5273';

beforeEach(async () => {
  time = 1000000;
  sockets = [];
  server = createGameServer({ clock: { now: () => time }, autoTick: false });
  base = `http://127.0.0.1:${await server.listen(0)}`;
});
afterEach(async () => { for (const socket of sockets) socket.terminate(); await server.close(); });

async function create(): Promise<CreateRoomResponse> {
  const response = await fetch(`${base}/api/rooms`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ nickname: '연습자', vehicleId: 'car', characterId: 'guifei' }) });
  expect(response.status).toBe(201);
  return response.json() as Promise<CreateRoomResponse>;
}
async function connect(session: CreateRoomResponse) {
  const ws = new WebSocket(base.replace('http:', 'ws:') + '/ws', { origin });
  sockets.push(ws);
  const messages: ServerMessage[] = [];
  ws.on('message', data => { messages.push(ServerMessageSchema.parse(JSON.parse(data.toString()))); });
  await once(ws, 'open');
  ws.send(JSON.stringify({ v: 1, type: 'hello', roomId: session.roomId, memberId: session.memberId, resumeToken: session.resumeToken, clientBuild: 'test' }));
  await waitFor(() => messages.some(message => message.type === 'welcome'));
  return { ws, messages, welcome: messages.find(message => message.type === 'welcome')! as Extract<ServerMessage, { type: 'welcome' }> };
}
async function waitFor(condition: () => boolean): Promise<void> {
  for (let attempt = 0; attempt < 100 && !condition(); attempt++) await new Promise(resolve => setTimeout(resolve, 2));
  expect(condition()).toBe(true);
}
function sendCommand(client: Awaited<ReturnType<typeof connect>>, name: string, payload: unknown, raceId: string | null = null, expectedRoomRevision?: number) {
  const requestId = randomUUID();
  client.ws.send(JSON.stringify({ v: 1, type: 'command', connectionId: client.welcome.connectionId, requestId, raceId, name, payload, ...(expectedRoomRevision === undefined ? {} : { expectedRoomRevision }) }));
  return requestId;
}
async function command(client: Awaited<ReturnType<typeof connect>>, name: string, payload: unknown, raceId: string | null = null, revision?: number) {
  const requestId = sendCommand(client, name, payload, raceId, revision);
  await waitFor(() => client.messages.some(message => message.type === 'command.result' && message.requestId === requestId));
  return client.messages.find(message => message.type === 'command.result' && message.requestId === requestId) as Extract<ServerMessage, { type: 'command.result' }>;
}

async function begin(client: Awaited<ReturnType<typeof connect>>) {
  expect((await command(client, 'member.ready', { ready: true })).ok).toBe(true);
  const state = client.messages.filter(message => message.type === 'room.state').at(-1)!;
  expect((await command(client, 'room.start', { mode: 'practice' }, null, state.roomState.revision)).ok).toBe(true);
  const prepare = client.messages.filter(message => message.type === 'race.prepare').at(-1)!;
  expect(prepare.type).toBe('race.prepare');
  const context = (prepare as Extract<ServerMessage, { type: 'race.prepare' }>).context;
  await command(client, 'member.loaded', { configVersion: context.configVersion, courseVersion: context.courseVersion, assetManifestHash: context.assetManifestHash }, context.raceId);
  time += 3000;
  server.advance();
  return context.raceId;
}

describe('HTTP and actual WebSocket integration', () => {
  it('creates a private session, finishes using server time, returns to lobby and starts a fresh race', async () => {
    const session = await create();
    const publicRoom = await (await fetch(`${base}/api/rooms/${session.inviteCode}`)).json();
    expect(publicRoom).not.toHaveProperty('members');
    expect(publicRoom).not.toHaveProperty('resumeToken');
    const client = await connect(session);
    expect(client.welcome.roomState.members[0]?.characterId).toBe('guifei');
    expect((await command(client, 'member.update', { nickname: '연습자', vehicleId: 'car', characterId: 'xiake' })).ok).toBe(true);
    const raceId = await begin(client);
    for (let step = 1; step <= BALANCE.race.hardLimitTicks + 1; step++) {
      time += 1000 / 30;
      if (step % 30 === 0) { client.ws.send(JSON.stringify({ v: 1, type: 'ping', connectionId: client.welcome.connectionId, pingSeq: step, clientTimeMs: time })); await new Promise(resolve => setTimeout(resolve, 0)); }
      server.advance();
    }
    await waitFor(() => client.messages.some(message => message.type === 'race.result'));
    const result = client.messages.find(message => message.type === 'race.result')! as Extract<ServerMessage, { type: 'race.result' }>;
    expect(client.messages.find(m => m.type === 'race.start')?.initialSnapshot.players[0]).toMatchObject({ vehicleId: 'car', characterId: 'xiake' });
    expect(result.result.entries[0]?.characterId).toBe('xiake');
    expect(result.result.entries[0]?.finishTimeMs).toBeGreaterThan(150000);
    expect(result.result.entries[0]?.finishTimeMs).toBeLessThan(BALANCE.race.hardLimitTicks * 1000 / BALANCE.network.simulationHz);
    const state = client.messages.filter(message => message.type === 'room.state').at(-1)!;
    expect((await command(client, 'room.returnLobby', {}, null, state.roomState.revision)).ok).toBe(true);
    const nextRaceId = await begin(client);
    expect(nextRaceId).not.toBe(raceId);
    expect(client.messages.filter(message => message.type === 'race.start').at(-1)?.initialSnapshot.players[0]?.s).toBe(0);
  });

  it('rejects position injection, stale revisions, mismatched versions and duplicate side effects', async () => {
    const client = await connect(await create());
    client.ws.send(JSON.stringify({ v: 1, type: 'input', connectionId: client.welcome.connectionId, raceId: 'fake', inputSeq: 1, axis: 1, s: 1800 }));
    await waitFor(() => client.messages.some(message => message.type === 'error' && message.code === 'INVALID_ARGUMENT'));
    await command(client, 'member.ready', { ready: true });
    expect((await command(client, 'room.start', { mode: 'practice' }, null, 0)).code).toBe('STALE_REVISION');
    const state = client.messages.filter(message => message.type === 'room.state').at(-1)!;
    const requestId = sendCommand(client, 'room.start', { mode: 'practice' }, null, state.roomState.revision);
    await waitFor(() => client.messages.some(message => message.type === 'race.prepare'));
    const prepare = client.messages.find(message => message.type === 'race.prepare')! as Extract<ServerMessage, { type: 'race.prepare' }>;
    client.ws.send(JSON.stringify({ v: 1, type: 'command', connectionId: client.welcome.connectionId, requestId, raceId: null, name: 'room.start', payload: { mode: 'practice' }, expectedRoomRevision: state.roomState.revision }));
    expect((await command(client, 'member.loaded', { configVersion: 'wrong', courseVersion: 'wrong', assetManifestHash: 'wrong' }, prepare.context.raceId)).code).toBe('VERSION_MISMATCH');
    expect(client.messages.filter(message => message.type === 'race.prepare')).toHaveLength(1);
  });

  it('replaces old sockets and resyncs without changing connection ID', async () => {
    const session = await create();
    const first = await connect(session);
    const requestId = sendCommand(first, 'member.ready', { ready: true });
    await waitFor(() => first.messages.some(message => message.type === 'command.result' && message.requestId === requestId));
    const second = await connect(session);
    second.ws.send(JSON.stringify({ v: 1, type: 'command', connectionId: second.welcome.connectionId, requestId, raceId: null, name: 'member.ready', payload: { ready: true } }));
    await waitFor(() => second.messages.some(message => message.type === 'command.result' && message.requestId === requestId));
    const repeated = second.messages.find(message => message.type === 'command.result')! as Extract<ServerMessage, { type: 'command.result' }>;
    expect(repeated.ok).toBe(true);
    expect(repeated.roomRevision).toBeLessThan(second.welcome.roomState.revision);
    await waitFor(() => first.messages.some(message => message.type === 'session.closed' && message.code === 'SESSION_REPLACED'));
    second.ws.send(JSON.stringify({ v: 1, type: 'resync', connectionId: second.welcome.connectionId }));
    await waitFor(() => second.messages.filter(message => message.type === 'welcome').length === 2);
    expect(second.messages.filter(message => message.type === 'welcome').at(-1)?.connectionId).toBe(second.welcome.connectionId);
    expect(second.messages.filter(message => message.type === 'welcome').at(-1)?.roomState.members[0]?.connected).toBe(true);
    expect(second.messages.filter(message => message.type === 'welcome').at(-1)?.roomState.revision).toBe(second.welcome.roomState.revision);
  });

  it('acknowledges leave before closing and invalidates the session', async () => {
    const session = await create();
    const client = await connect(session);
    const result = await command(client, 'member.leave', {});
    expect(result.ok).toBe(true);
    await waitFor(() => client.messages.some(message => message.type === 'session.closed' && message.code === 'LEFT'));
    const ackIndex = client.messages.findIndex(message => message.type === 'command.result');
    const closeIndex = client.messages.findIndex(message => message.type === 'session.closed');
    expect(ackIndex).toBeLessThan(closeIndex);
    server.advance();
    expect((await fetch(`${base}/api/rooms/${session.inviteCode}`)).status).toBe(200);
    time += 60000; server.advance();
    expect((await fetch(`${base}/api/rooms/${session.inviteCode}`)).status).toBe(404);
  });

  it('rejects untrusted origins and oversized frames', async () => {
    const denied = new WebSocket(base.replace('http:', 'ws:') + '/ws', { origin: 'https://evil.example' });
    sockets.push(denied);
    await expect(once(denied, 'open')).rejects.toThrow('403');
    const client = await connect(await create());
    const closed = once(client.ws, 'close');
    client.ws.send('x'.repeat(4097));
    const [code] = await closed;
    expect(code).toBe(1009);
  });
});
