import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { once } from 'node:events';
import { BALANCE } from '@mong-racing/shared';
import { harness, state, result, waitFor, type Client } from './harness.js';

let h: Awaited<ReturnType<typeof harness>>;
beforeEach(async () => { h = await harness(); });
afterEach(async () => { await h.close(); });
async function group(count: number) {
  const room = await h.create();
  const clients = [await h.connect(room)];
  for (let i = 1; i < count; i++) clients.push(await h.connect(await (await h.join(room.inviteCode, i)).json()));
  await waitFor(() => state(clients[0]!).members.length === count);
  return { room, clients };
}
async function disconnect(client: Client) {
  const close = once(client.ws, 'close'); client.ws.terminate(); await close;
  await new Promise(resolve => setTimeout(resolve, 5));
}

describe('friend race through HTTP and actual independent WebSockets', () => {
  it('finishes eight sessions three times with identical results and fresh rosters', async () => {
    const { room, clients } = await group(8);
    const ids = new Set<string>();
    for (let round = 0; round < 3; round++) {
      const context = await h.prepare(clients); ids.add(context.raceId);
      await h.loaded(clients);
      const start = clients[0]!.messages.filter(m => m.type === 'race.start').at(-1)!;
      expect(new Set(start.initialSnapshot.players.map(p => p.slot)).size).toBe(8);
      expect(start.initialSnapshot.players.every(p => p.s === 0)).toBe(true);
      await h.advance(BALANCE.race.hardLimitTicks * 1000 / BALANCE.network.simulationHz + 3100);
      await waitFor(() => clients.every(c => result(c)?.raceId === context.raceId));
      for (const c of clients) {
        expect(result(c)).toEqual(result(clients[0]!));
        expect(result(c)?.entries).toHaveLength(8);
        expect(result(c)?.entries[0]?.status).toBe('FINISHED');
        expect(result(c)?.entries.every(e => e.status === 'FINISHED' ? e.finishTimeMs! <= BALANCE.race.hardLimitTicks * 1000 / BALANCE.network.simulationHz
          : e.dnfReason === 'FINISH_WINDOW')).toBe(true);
        const snapshots = clients.map(peer => peer.messages.filter(m => m.type === 'race.snapshot').at(-1)?.snapshot);
        expect(snapshots.every(s => JSON.stringify(s?.players) === JSON.stringify(snapshots[0]?.players))).toBe(true);
        expect(c.messages.filter(m => m.type === 'race.snapshot').at(-1)?.snapshot.self?.memberId).toBe(c.session.memberId);
      }
      expect((await h.command(clients[0]!, 'room.returnLobby')).ok).toBe(true);
      await waitFor(() => clients.every(c => state(c).phase === 'LOBBY'));
      expect(state(clients[0]!).members.every(m => !m.ready)).toBe(true);
    }
    expect(ids.size).toBe(3);
    expect((await h.join(room.inviteCode, 9)).status).toBe(409);
  });

  it('serializes concurrent joins and starts without a ninth seat or a changing roster', async () => {
    const { room, clients } = await group(7);
    const responses = await Promise.all([h.join(room.inviteCode, 7), h.join(room.inviteCode, 8)]);
    expect(responses.map(r => r.status).sort()).toEqual([201, 409]);
    expect((await responses.find(r => r.status === 409)!.json()).error.code).toBe('ROOM_FULL');
    await h.connect(await responses.find(r => r.status === 201)!.json());
    await waitFor(() => state(clients[0]!).members.length === 8);
    expect(new Set(state(clients[0]!).members.map(m => m.displayNumber)).size).toBe(8);
    const second = await group(2);
    await h.command(second.clients[0]!, 'member.ready', { ready: true });
    await h.command(second.clients[1]!, 'member.ready', { ready: true });
    await waitFor(() => state(second.clients[0]!).members.every(m => m.ready));
    const [start, join] = await Promise.all([h.command(second.clients[0]!, 'room.start', { mode: 'race' }), h.join(second.room.inviteCode, 2)]);
    if (start.ok) {
      expect(join.status).toBe(409); expect((await join.json()).error.code).toBe('STARTING');
      expect(state(second.clients[0]!).raceContext?.rosterIds).toHaveLength(2);
    } else {
      expect(['STALE_REVISION', 'NOT_READY']).toContain(start.code); expect(join.status).toBe(201);
      expect(state(second.clients[0]!).phase).toBe('LOBBY');
    }
  });

  it('requires host, correct mode and all connected/ready; selection resets ready', async () => {
    const { clients } = await group(2); const [a, b] = clients as [Client, Client];
    expect((await h.command(b, 'room.start', { mode: 'race' })).code).toBe('NOT_HOST');
    expect((await h.command(a, 'room.start', { mode: 'practice' })).code).toBe('BAD_MEMBER_COUNT');
    expect((await h.command(a, 'room.start', { mode: 'race' })).code).toBe('NOT_READY');
    await h.command(b, 'member.ready', { ready: true });
    await h.command(b, 'member.update', { nickname: '새이름', vehicleId: 'horse' });
    expect(state(b).members.find(m => m.memberId === b.session.memberId)).toMatchObject({ ready: false, vehicleId: 'horse' });
    await h.command(b, 'member.ready', { ready: true });
    await disconnect(b);
    await waitFor(() => state(a).members.some(m => !m.connected && !m.ready));
    await h.command(a, 'member.ready', { ready: true });
    expect((await h.command(a, 'room.start', { mode: 'race' })).code).toBe('NOT_READY');
  });

  it.each(['failed', 'timeout', 'countdown disconnect', 'loading leave', 'version mismatch'])('cancels every participant for %s', async kind => {
    const { room, clients } = await group(2); const [a, b] = clients as [Client, Client];
    const context = await h.prepare(clients);
    expect((await h.join(room.inviteCode)).status).toBe(409);
    if (kind === 'failed') await h.command(b, 'member.loadFailed', { reason: 'ASSET_DECODE' }, true);
    else if (kind === 'timeout') await h.advance(30001);
    else if (kind === 'loading leave') await h.command(b, 'member.leave');
    else if (kind === 'version mismatch') expect((await h.command(b, 'member.loaded', { configVersion: 'wrong', courseVersion: context.courseVersion, assetManifestHash: context.assetManifestHash }, true)).code).toBe('VERSION_MISMATCH');
    else { await h.loaded(clients); await disconnect(b); }
    await waitFor(() => state(a).phase === 'LOBBY');
    expect(state(a).members.every(m => !m.ready)).toBe(true);
    expect(state(a).raceContext).toBeNull();
    await h.advance(3100);
    expect(a.messages.some(m => m.type === 'race.snapshot')).toBe(false);
  });

  it('joins practice as a waiting friend, reports progress, then races together', async () => {
    const { room, clients } = await group(1); const a = clients[0]!;
    const context = await h.prepare(clients, 'practice'); await h.loaded(clients); await h.advance(4000);
    const b = await h.connect(await (await h.join(room.inviteCode)).json());
    expect(b.welcome.snapshot).toBeNull(); expect(state(b).members.at(-1)?.seatState).toBe('waiting');
    expect(state(b).raceContext?.rosterIds).toEqual(context.rosterIds);
    await h.advance(1100); await waitFor(() => b.messages.some(m => m.type === 'race.progress'));
    expect(b.messages.some(m => m.type === 'race.snapshot')).toBe(false);
    expect((await h.command(b, 'practice.stop', {}, true)).code).toBe('NOT_HOST');
    await h.command(a, 'practice.stop', {}, true);
    await waitFor(() => result(b)?.outcome === 'CANCELLED');
    expect(result(b)).toEqual(result(a));
    await h.command(a, 'room.returnLobby'); await waitFor(() => state(b).phase === 'LOBBY');
    expect(state(b).members.every(m => m.seatState === 'lobby' && !m.ready)).toBe(true);
    await h.prepare([a, b]); await h.loaded([a, b]);
    expect(state(a).raceContext?.raceId).not.toBe(context.raceId);
  });

  it('recovers the same racer at nine seconds and transfers host after grace expires', async () => {
    const { clients } = await group(2); const [a, b] = clients as [Client, Client];
    await h.prepare(clients); await h.loaded(clients); await h.advance(4000);
    await disconnect(a); await h.advance(9000);
    expect(state(b).hostMemberId).toBe(a.session.memberId);
    const restored = await h.connect(a.session);
    expect(restored.welcome.snapshot?.players.find(p => p.memberId === a.session.memberId)?.s).toBeGreaterThan(100);
    expect(restored.welcome.snapshot?.self?.lastProcessedInputSeq).toBe(0);
    await disconnect(restored); await h.advance(10001);
    await waitFor(() => state(b).hostMemberId === b.session.memberId);
    expect(state(b).phase).toBe('RACING'); expect(state(b).members).toHaveLength(1);
    await h.advance(100);
    expect(b.messages.filter(m => m.type === 'race.snapshot').at(-1)?.snapshot.players.find(p => p.memberId === a.session.memberId)).toMatchObject({ status: 'DNF', dnfReason: 'DISCONNECTED' });
    const expired = await h.connect(a.session);
    expect(expired.messages.some(m => m.type === 'error' && ['INVALID_TOKEN', 'SESSION_EXPIRED'].includes(m.code))).toBe(true);
    await h.advance(BALANCE.race.hardLimitTicks * 1000 / BALANCE.network.simulationHz);
    expect(result(b)?.entries.find(e => e.memberId === a.session.memberId)?.dnfReason).toBe('DISCONNECTED');
  });

  it('kicks only in lobby, invalidates tokens, permits a fresh identity, and hands off explicit leave', async () => {
    const { room, clients } = await group(2); const [a, b] = clients as [Client, Client];
    expect((await h.command(b, 'member.kick', { targetMemberId: a.session.memberId })).code).toBe('NOT_HOST');
    await h.command(a, 'member.kick', { targetMemberId: b.session.memberId });
    await waitFor(() => b.messages.some(m => m.type === 'session.closed' && m.code === 'KICKED'));
    expect((await h.connect(b.session)).messages.some(m => m.type === 'error' && m.code === 'INVALID_TOKEN')).toBe(true);
    const fresh = await h.connect(await (await h.join(room.inviteCode)).json());
    expect(fresh.session.memberId).not.toBe(b.session.memberId);
    await h.command(a, 'member.leave'); await waitFor(() => state(fresh).hostMemberId === fresh.session.memberId);
  });

  it('automatically returns results after 120 seconds and expires idle lobbies despite heartbeat', async () => {
    const { room, clients } = await group(1); const a = clients[0]!;
    await h.prepare(clients, 'practice'); await h.loaded(clients); await h.advance(4000);
    await h.command(a, 'practice.stop', {}, true); await h.advance(120001);
    expect(state(a).phase).toBe('LOBBY');
    await h.advance(1800001);
    expect((await fetch(`${h.base}/api/rooms/${room.inviteCode}`)).status).toBe(404);
  });

  it('releases unclaimed seats after ten seconds and keeps an empty room for sixty seconds', async () => {
    const room = await h.create(); await h.advance(10001, false);
    expect((await (await fetch(`${h.base}/api/rooms/${room.inviteCode}`)).json()).memberCount).toBe(0);
    await h.advance(49998, false); expect((await fetch(`${h.base}/api/rooms/${room.inviteCode}`)).status).toBe(200);
    await h.advance(2, false); expect((await fetch(`${h.base}/api/rooms/${room.inviteCode}`)).status).toBe(404);
  });
  it('rejects a loading acknowledgement arriving at the deadline before the next timer callback', async () => {
    const { clients } = await group(1); const a = clients[0]!;
    const ctx = await h.prepare(clients, 'practice'); h.elapseWithoutTimer(30000);
    expect((await h.command(a, 'member.loaded', { configVersion: ctx.configVersion, courseVersion: ctx.courseVersion, assetManifestHash: ctx.assetManifestHash }, true)).ok).toBe(false);
    expect(state(a)).toMatchObject({ phase: 'LOBBY', phaseReason: 'LOADING_TIMEOUT', raceContext: null });
    expect(a.messages.some(m => m.type === 'race.start')).toBe(false);
  });

  it('does not revive an idle lobby through a command arriving after its deadline', async () => {
    const { clients } = await group(1); const a = clients[0]!;
    const revision = state(a).revision; h.elapseWithoutTimer(1800000);
    a.ws.send(JSON.stringify({ v: 1, type: 'command', connectionId: a.welcome.connectionId, requestId: 'late-ready', name: 'member.ready', payload: { ready: true }, raceId: null }));
    await waitFor(() => a.messages.some(m => m.type === 'session.closed' && m.code === 'ROOM_CLOSED'));
    expect(state(a).phase).toBe('CLOSED'); expect(state(a).revision).toBeGreaterThan(revision);
  });

});
