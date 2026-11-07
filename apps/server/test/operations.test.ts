import { once } from 'node:events';
import { afterEach, expect, it } from 'vitest';
import { BALANCE } from '@mong-racing/shared';
import { harness, state, waitFor } from './harness.js';
let h: Awaited<ReturnType<typeof harness>>;
afterEach(async () => { await h?.close(); });
it('drain refuses new rooms, preserves active race, existing joins and reconnect, and reports safe metrics', async () => {
  h = await harness();
  const session = await h.create(), host = await h.connect(session);
  await h.prepare([host], 'practice'); await h.loaded([host]); await h.advance(3100);
  h.server.drain();
  expect((await fetch(h.base + '/healthz')).status).toBe(200);
  expect((await fetch(h.base + '/readyz')).status).toBe(503);
  expect((await fetch(h.base + '/api/rooms', { method: 'POST', body: JSON.stringify({nickname:'new',vehicleId:'car'}) })).status).toBe(503);
  expect(h.server.activeRaces).toBe(1);
  expect((await h.join(session.inviteCode)).status).toBe(201);
  const restored = await h.connect(session);
  expect(restored.welcome.snapshot?.raceId).toBe(state(host).raceContext?.raceId);
  expect(restored.welcome.roomState.phase).toBe('RACING');
  await h.advance(BALANCE.race.hardLimitTicks * 1000 / BALANCE.network.simulationHz);
  await waitFor(() => state(restored).phase === 'RESULTS');
  expect(h.server.activeRaces).toBe(0);
  await h.command(restored, 'room.returnLobby');
  await h.command(restored, 'member.ready', {ready:true});
  expect((await h.command(restored, 'room.start', {mode:'race'})).code).toBe('SERVER_BUSY');
  const metrics = await (await fetch(h.base + '/metricsz')).json();
  expect(metrics.advance.count).toBeGreaterThan(5000);
  expect(metrics.traffic['race.snapshot'].averageBytes).toBeGreaterThan(0);
  expect(JSON.stringify(metrics)).not.toContain(session.resumeToken);
  expect(JSON.stringify(metrics)).not.toContain(session.memberId);
});
it('rechecks drain after an in-flight create body arrives', async () => {
  h = await harness();
  const { request } = await import('node:http');
  const response = new Promise<number>(resolve => {
    const req = request(h.base + '/api/rooms', { method: 'POST', headers: { 'content-type': 'application/json' } }, res => {res.resume(); resolve(res.statusCode!);});
    req.write('{');
    setTimeout(() => { h.server.drain(); req.end('"nickname":"late","vehicleId":"car"}'); }, 20);
  });
  expect(await response).toBe(503); expect(h.server.rooms.size).toBe(0);
});

it('invalid message flood is bounded before schema parsing', async () => {
  h = await harness(); const client = await h.connect(await h.create());
  const closed = once(client.ws, 'close');
  for (let i=0;i<130;i++) client.ws.send('{');
  await closed;
  expect(client.messages.some(message=>message.type==='error'&&message.code==='RATE_LIMITED'&&message.fatal)).toBe(true);
});

it('trusts a single validated forwarded IP only from explicitly configured proxy addresses', async () => {
  const { createGameServer } = await import('../src/server.js');
  async function codes(trustedProxyIps: string[]) {
    const server = createGameServer({trustedProxyIps}); const base = `http://127.0.0.1:${await server.listen(0)}`;
    try {return await Promise.all(Array.from({length:4},(_,i)=>fetch(base+'/api/rooms',{method:'POST',headers:{'x-forwarded-for':`192.0.2.${i+1}`},body:JSON.stringify({nickname:'proxy',vehicleId:'car'})}).then(response=>response.status)));}
    finally {await server.close();}
  }
  expect(await codes([])).toEqual([201,201,201,429]);
  expect(await codes(['127.0.0.1'])).toEqual([201,201,201,201]);
});
