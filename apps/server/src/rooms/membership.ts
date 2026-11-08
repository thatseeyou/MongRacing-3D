import { createHash, randomUUID } from 'node:crypto';
import { BALANCE, DEFAULT_CHARACTER, type MemberView, type CommandMessage } from '@mong-racing/shared';
import type { Peer } from '../transport/peer.js';

export const tokenHash = (token: string): string => createHash('sha256').update(token).digest('hex');
export type Profile = Pick<MemberView, 'nickname' | 'vehicleId' | 'characterId'>;
export type CachedCommand = { fingerprint: string; at: number; ok: boolean; code: string | null; revision: number };
export type Seat = { authenticated: boolean; member: MemberView; token: string; peer: Peer | null; commands: Map<string, CachedCommand> };

export function createSeat(profile: Profile, token: string, number: number, order: number, now: number, waiting: boolean): Seat {
  return { authenticated: false, token: tokenHash(token), peer: null, commands: new Map(), member: {
    memberId: randomUUID(), displayNumber: number, ...profile, characterId: profile.characterId ?? DEFAULT_CHARACTER, ready: false, connected: false,
    joinedOrder: order, seatState: waiting ? 'waiting' : 'lobby', reconnectDeadlineMs: now + BALANCE.network.reconnectGraceMs } };
}
export function commandFingerprint(message: CommandMessage): string {
  const { connectionId: _connectionId, ...logical } = message;
  return JSON.stringify(logical);
}
