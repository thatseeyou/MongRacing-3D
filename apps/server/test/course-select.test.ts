import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BALANCE, COURSES } from '@mong-racing/shared';
import { harness, result, state, waitFor } from './harness.js';

let h: Awaited<ReturnType<typeof harness>>;
beforeEach(async () => { h = await harness(); });
afterEach(async () => { await h.close(); });

describe('host course selection', () => {
  it('lets only the host pick a course in the lobby and starts the race on it', async () => {
    const room = await h.create();
    const host = await h.connect(room), guest = await h.connect(await (await h.join(room.inviteCode, 1)).json());
    await waitFor(() => state(guest).members.length === 2);
    expect(state(host).courseId).toBe('cloud-road');
    expect((await h.command(guest, 'member.ready', { ready: true })).ok).toBe(true);

    expect((await h.command(guest, 'room.course', { courseId: 'moon-lake' })).code).toBe('NOT_HOST');
    expect((await h.command(host, 'room.course', { courseId: 'moon-lake' })).ok).toBe(true);
    await waitFor(() => state(guest).courseId === 'moon-lake');
    expect(state(guest).members.every(m => !m.ready)).toBe(true);

    const context = await h.prepare([host, guest]);
    expect(context).toMatchObject({ courseId: 'moon-lake', courseVersion: COURSES['moon-lake'].courseVersion });
    expect((await h.command(host, 'room.course', { courseId: 'bamboo-pass' })).code).toBe('WRONG_PHASE');
    await h.loaded([host, guest]);
    await h.advance(BALANCE.race.hardLimitTicks * 1000 / BALANCE.network.simulationHz + 3100);
    await waitFor(() => result(host)?.raceId === context.raceId);
    expect(result(host)?.entries[0]).toMatchObject({ status: 'FINISHED', finalS: COURSES['moon-lake'].lengthM });
  });
});
