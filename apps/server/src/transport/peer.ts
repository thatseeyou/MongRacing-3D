import { randomUUID } from 'node:crypto';
import { WebSocket } from 'ws';

export class Peer {
  readonly id = randomUUID();
  memberId: string | null = null;
  roomId: string | null = null;
  lastReceived: number;
  private congestionSince: number | null = null;
  private limits = new Map<string, { tokens: number; at: number }>();

  constructor(readonly socket: WebSocket, private now: () => number, private sent?: (type: string, bytes: number, code?: string) => void) {
    this.lastReceived = now();
  }

  allow(key: string, perSecond: number, burst = perSecond): boolean {
    const now = this.now();
    const bucket = this.limits.get(key) ?? { tokens: burst, at: now };
    bucket.tokens = Math.min(burst, bucket.tokens + (now - bucket.at) * perSecond / 1000);
    bucket.at = now;
    this.limits.set(key, bucket);
    if (bucket.tokens < 1) return false;
    bucket.tokens--;
    return true;
  }

  send(type: string, payload: Record<string, unknown>, snapshot = false): void {
    if (this.socket.readyState !== WebSocket.OPEN) return;
    const now = this.now();
    const backlog = this.socket.bufferedAmount;
    if (backlog > 262144) this.congestionSince ??= now;
    else this.congestionSince = null;
    if (backlog > 1048576 || this.congestionSince !== null && now - this.congestionSince > 3000) {
      this.close('SLOW_CLIENT', 1013);
      return;
    }
    if (snapshot && backlog > 262144) return;
    const frame = JSON.stringify({ v: 1, type, serverTimeMs: now, ...payload });
    this.socket.send(frame); this.sent?.(type, Buffer.byteLength(frame), typeof payload.code === 'string' ? payload.code : undefined);
  }

  error(code: string, fatal = false): void {
    this.send('error', { code, message: code, fatal });
    if (fatal) this.socket.close(1008, code);
  }

  close(code: string, status = 1000): void {
    if (this.socket.readyState === WebSocket.OPEN && this.socket.bufferedAmount < 1048576) {
      const type = code === 'SLOW_CLIENT' ? 'error' : 'session.closed';
      const payload = type === 'error' ? { code, message: code, fatal: true } : { code };
      this.socket.send(JSON.stringify({ v: 1, type, serverTimeMs: this.now(), ...payload }));
    }
    this.socket.close(status, code);
  }
}
