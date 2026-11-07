import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BALANCE, type ItemId, type ServerMessage } from '@mong-racing/shared';
import { harness, state, result, waitFor, type Client } from './harness.js';

let h: Awaited<ReturnType<typeof harness>>;
beforeEach(async () => { h = await harness(); });
afterEach(async () => { await h.close(); });
const snapshot = (c: Client) => c.messages.filter(m => m.type === 'race.snapshot').at(-1)?.snapshot;
const grants = (c: Client) => c.messages.filter(m => m.type === 'race.event' && m.event.kind === 'ITEM_GRANTED');
const uses = (c: Client) => c.messages.filter(m => m.type === 'race.event' && m.event.kind === 'ITEM_USED');
async function group(n: number) {
  const room = await h.create(), clients = [await h.connect(room)];
  for (let i = 1; i < n; i++) clients.push(await h.connect(await (await h.join(room.inviteCode, i)).json()));
  await waitFor(() => state(clients[0]!).members.length === n);
  await h.prepare(clients, n === 1 ? 'practice' : 'race'); await h.loaded(clients); await h.advance(3100);
  return { room, clients, authority: h.server.rooms.get(room.roomId)!.race! };
}
function commandFrame(c: Client, instance: string, requestId = randomUUID()) {
  return { v: 1, type: 'command', connectionId: c.welcome.connectionId, requestId, raceId: state(c).raceContext!.raceId,
    name: 'item.use', payload: { itemInstanceId: instance } };
}
async function send(c: Client, frame: ReturnType<typeof commandFrame>) {
  c.ws.send(JSON.stringify(frame)); await new Promise(resolve => setTimeout(resolve, 5)); await h.advance(34);
  await waitFor(() => c.messages.some(m => m.type === 'command.result' && m.requestId === frame.requestId));
  return c.messages.filter((m): m is Extract<ServerMessage, { type: 'command.result' }> => m.type === 'command.result' && m.requestId === frame.requestId).at(-1)!;
}

describe('party recovery and privacy through real HTTP and WebSocket sessions', () => {
  it('runs eight item racers, shares identical public states/results, restores active effects and starts ten clean rematches', async () => {
    const { room, clients, authority: race } = await group(8);
    const kinds: ItemId[] = ['wind', 'ink', 'talisman', 'cloud', 'wisp', 'wind', 'ink', 'cloud'];
    race.players.forEach((p, i) => { p.s = 118; p.d = 0; race.party.inventories.get(p.memberId)!.heldItem = null; });
    await h.advance(200);
    for (const c of clients) {
      expect(grants(c)).toHaveLength(1);
      expect(grants(c)[0]).toMatchObject({ event: { memberId: c.session.memberId } });
      expect(snapshot(c)?.self?.consumedGateIds).toEqual(['gate-01']);
      expect(JSON.stringify(snapshot(c)?.players)).not.toContain('heldItem');
    }
    race.players.forEach((p, i) => { p.s = 200 + i * 5; p.d = i % 2 ? 3 : -3;
      race.party.inventories.get(p.memberId)!.heldItem = { itemId: kinds[i]!, itemInstanceId: `test-item-${i}` }; });
    for (let i = 0; i < race.players.length; i++) {
      const p = race.players[i]!, c = clients.find(c => c.session.memberId === p.memberId)!;
      expect((await h.command(c, 'item.use', { itemInstanceId: `test-item-${i}` }, true)).ok).toBe(true);
    }
    const restorePlayer = race.players[2]!, original = clients.find(c => c.session.memberId === restorePlayer.memberId)!;
    race.party.inventories.get(restorePlayer.memberId)!.heldItem = { itemId: 'cloud', itemInstanceId: 'held-on-recovery' };
    Object.assign(restorePlayer, { windUntilTick: race.tick + BALANCE.items.wind.durationTicks,
      cloudUntilTick: race.tick + BALANCE.items.cloud.durationTicks, slowUntilTick: race.tick + BALANCE.items.ink.slowTicks,
      slowMultiplier: BALANCE.items.ink.slowMultiplier, protectedUntilTick: race.tick + BALANCE.damage.postHitProtectionTicks });
    const before = race.snapshot(0, restorePlayer.memberId);
    const closed = once(original.ws, 'close'); original.ws.terminate(); await closed; await new Promise(resolve => setTimeout(resolve, 5));
    const restored = await h.connect(original.session);
    const recovered = restored.welcome.snapshot!;
    expect(recovered.self).toMatchObject({ heldItem: before.self!.heldItem, consumedGateIds: before.self!.consumedGateIds,
      nextItemUseTick: before.self!.nextItemUseTick, lastProcessedInputSeq: 0 });
    expect(recovered.inks).toEqual(before.inks); expect(recovered.wisps).toEqual(before.wisps);
    expect(recovered.players.find(p => p.memberId === restorePlayer.memberId)).toMatchObject({ ...before.players.find(p => p.memberId === restorePlayer.memberId)!, connected: true });
    expect(restored.messages.some(m => m.type === 'race.event')).toBe(false);
    clients[clients.indexOf(original)] = restored;
    await h.advance(4000);
    const publicViews = clients.map(c => snapshot(c)!);
    for (const s of publicViews) { expect(s.players).toEqual(publicViews[0]!.players); expect(s.inks).toEqual(publicViews[0]!.inks); expect(s.wisps).toEqual(publicViews[0]!.wisps); }
    expect(clients.every(c => c.messages.some(m => m.type === 'race.event' && m.event.kind === 'HIT'))).toBe(true);
    expect(publicViews[0]!.inks.length).toBeGreaterThan(0);
    await h.advance(180000);
    await waitFor(() => clients.every(c => result(c)?.raceId === race.raceId));
    clients.forEach(c => { expect(result(c)).toEqual(result(clients[0]!)); expect(result(c)?.entries).toHaveLength(8); });
    for (let round = 0; round < 10; round++) {
      const host = clients.find(c => c.session.memberId === state(c).hostMemberId)!;
      await h.command(host, 'room.returnLobby'); await waitFor(() => state(host).phase === 'LOBBY');
      await h.prepare(clients); await h.loaded(clients); await h.advance(3100);
      const fresh = h.server.rooms.get(room.roomId)!.race!;
      expect(fresh.raceId).not.toBe(race.raceId);
      for (const c of clients) expect(snapshot(c)?.self).toMatchObject({ heldItem: null, consumedGateIds: [], nextItemUseTick: 0 });
      expect(fresh.party.entities).toEqual({ inks: [], wisps: [] });
      expect(fresh.players.every(p => !p.windUntilTick && !p.cloudUntilTick && !p.shieldUntilTick && !p.slowUntilTick && !p.protectedUntilTick)).toBe(true);
      fresh.players.forEach(p => { p.s = 1799.8; }); await h.advance(100);
      await waitFor(() => clients.every(c => result(c)?.raceId === fresh.raceId));
    }
  });

  it('deduplicates pending and committed request IDs, including changed payload and a new connection, without consuming a new instance', async () => {
    const { clients, authority: race } = await group(1), c = clients[0]!, id = c.session.memberId;
    race.party.inventories.get(id)!.heldItem = { itemId: 'wind', itemInstanceId: 'old' };
    const frame = commandFrame(c, 'old'); c.ws.send(JSON.stringify(frame)); c.ws.send(JSON.stringify(frame));
    c.ws.send(JSON.stringify({ ...frame, payload: { itemInstanceId: 'tampered' } }));
    await new Promise(resolve => setTimeout(resolve, 5)); await h.advance(34);
    await waitFor(() => uses(c).length === 1);
    expect(c.messages.some(m => m.type === 'command.result' && m.code === 'INVALID_ARGUMENT')).toBe(true);
    race.party.inventories.get(id)!.heldItem = { itemId: 'cloud', itemInstanceId: 'new' };
    expect((await send(c, frame)).ok).toBe(true); expect(uses(c)).toHaveLength(1);
    expect((await send(c, commandFrame(c, 'old'))).code).toBe('ITEM_MISMATCH');
    const restored = await h.connect(c.session);
    expect((await send(restored, { ...frame, connectionId: restored.welcome.connectionId })).ok).toBe(true);
    expect(race.snapshot(0, id).self?.heldItem?.itemInstanceId).toBe('new'); expect(uses(restored)).toHaveLength(0);
  });

  it('cancels queued use on practice stop, clears live state on replay, and rejects an old raceId with a current instance', async () => {
    const { clients, authority: oldRace } = await group(1), c = clients[0]!, id = c.session.memberId;
    const inventory = oldRace.party.inventories.get(id)!;
    inventory.heldItem = { itemId: 'ink', itemInstanceId: 'live-ink' };
    expect((await h.command(c, 'item.use', { itemInstanceId: 'live-ink' }, true)).ok).toBe(true);
    await h.advance(300);
    inventory.heldItem = { itemId: 'wind', itemInstanceId: 'live-wind' };
    expect((await h.command(c, 'item.use', { itemInstanceId: 'live-wind' }, true)).ok).toBe(true);
    inventory.heldItem = { itemId: 'talisman', itemInstanceId: 'queued' };
    const queued = commandFrame(c, 'queued'); c.ws.send(JSON.stringify(queued));
    await h.command(c, 'practice.stop', {}, true);
    await waitFor(() => c.messages.some(m => m.type === 'command.result' && m.requestId === queued.requestId && m.code === 'NOT_RACING'));
    expect(oldRace.players[0]!.windUntilTick).toBeGreaterThan(oldRace.tick);
    expect(oldRace.party.entities.inks).toHaveLength(1); expect(inventory.heldItem?.itemInstanceId).toBe('queued');
    await h.command(c, 'room.returnLobby'); await h.prepare(clients, 'practice'); await h.loaded(clients); await h.advance(3100);
    const fresh = h.server.rooms.get(c.session.roomId)!.race!;
    expect(fresh.raceId).not.toBe(oldRace.raceId); expect(fresh.party.entities).toEqual({ inks: [], wisps: [] });
    expect(snapshot(c)?.self).toMatchObject({ heldItem: null, consumedGateIds: [], nextItemUseTick: 0 });
    expect(fresh.players[0]!.windUntilTick).toBe(0);
    fresh.party.inventories.get(id)!.heldItem = { itemId: 'cloud', itemInstanceId: 'current-instance' };
    const stale = { ...commandFrame(c, 'current-instance'), raceId: oldRace.raceId };
    expect((await send(c, stale)).code).toBe('STALE_RACE');
    expect(fresh.snapshot(0, id).self?.heldItem?.itemInstanceId).toBe('current-instance'); expect(fresh.players[0]!.cloudUntilTick).toBe(0);
  });

  it('never sends private grants, effects events or snapshots to waiting members, including resync', async () => {
    const { room, clients, authority: race } = await group(2);
    const waiting = await h.connect(await (await h.join(room.inviteCode, 3)).json());
    race.players.forEach(p => { p.s = 118.4; p.d = 0; }); await h.advance(100);
    expect(clients.every(c => grants(c).length === 1)).toBe(true);
    expect(waiting.welcome.snapshot).toBeNull();
    waiting.ws.send(JSON.stringify({ v: 1, type: 'resync', connectionId: waiting.welcome.connectionId }));
    await waitFor(() => waiting.messages.filter(m => m.type === 'welcome').length === 2);
    expect(waiting.messages.filter(m => m.type === 'welcome').at(-1)?.snapshot).toBeNull();
    expect(waiting.messages.some(m => m.type === 'race.snapshot' || m.type === 'race.event' || m.type === 'race.start')).toBe(false);
    expect((await h.command(waiting, 'item.use', { itemInstanceId: 'stolen' }, true)).code).toBe('NOT_RACING');
  });
});
