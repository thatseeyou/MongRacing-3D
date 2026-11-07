export class ServerClock {
  private samples: { rtt: number; offset: number }[] = [];
  private offset = 0;

  seed(serverTimeMs: number) {
    if (!this.samples.length) this.offset = serverTimeMs - Date.now();
  }

  observe(serverTimeMs: number, sentAt: number, receivedAt = Date.now()) {
    const rtt = Math.max(0, receivedAt - sentAt);
    this.samples.push({ rtt, offset: serverTimeMs - (sentAt + receivedAt) / 2 });
    this.samples = this.samples.slice(-20);
    const best = [...this.samples].sort((a, b) => a.rtt - b.rtt).slice(0, 5);
    best.sort((a, b) => a.offset - b.offset);
    this.offset = best[Math.floor(best.length / 2)].offset;
    return rtt;
  }

  now() { return Date.now() + this.offset; }
}
