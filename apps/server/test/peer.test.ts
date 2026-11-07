import { describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import { ServerMessageSchema } from '@mong-racing/shared';
import { Peer } from '../src/transport/peer.js';

describe('outbound congestion protection', () => {
  it('skips snapshots and closes a sustained slow peer once without recursion', () => {
    let now = 0;
    const frames: string[] = [];
    const closes: number[] = [];
    const socket = { readyState: WebSocket.OPEN, bufferedAmount: 300000,
      send: (frame: string) => frames.push(frame), close: (code: number) => closes.push(code) };
    const peer = new Peer(socket as unknown as WebSocket, () => now);
    peer.send('race.snapshot', {}, true);
    expect(frames).toHaveLength(0);
    now = 3001;
    peer.send('race.snapshot', {}, true);
    expect(closes).toEqual([1013]);
    expect(ServerMessageSchema.parse(JSON.parse(frames[0]!))).toMatchObject({ type: 'error', code: 'SLOW_CLIENT', fatal: true });
  });
});
