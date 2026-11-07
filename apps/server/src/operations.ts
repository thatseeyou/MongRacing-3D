import { createHistogram, monitorEventLoopDelay, performance, type Histogram } from 'node:perf_hooks';

export function createOperations(gauges: () => Record<string, number> = () => ({})) {
  let draining = false;
  const advances = createHistogram(), ticks = createHistogram();
  const lag = monitorEventLoopDelay({ resolution: 10 });
  lag.enable();
  const counters = new Map<string, number>();
  const traffic = new Map<string, { messages: number; bytes: number; maxBytes: number }>();
  const startedAt = performance.now();
  return {
    get draining() { return draining; },
    drain() { draining = true; },
    advance(durationMs: number, simulated = false) {
      const ns = Math.max(1, Math.round(durationMs * 1e6)); advances.record(ns); if (simulated) ticks.record(ns);
    },
    count(key: string) { if (counters.size < 256 || counters.has(key)) counters.set(key, (counters.get(key) ?? 0) + 1); },
    sent(type: string, bytes: number, code?: string) {
      if (code) counters.set(`${type}:${code}`, (counters.get(`${type}:${code}`) ?? 0) + 1);
      const row = traffic.get(type) ?? { messages: 0, bytes: 0, maxBytes: 0 };
      row.messages++; row.bytes += bytes; row.maxBytes = Math.max(row.maxBytes, bytes); traffic.set(type, row);
    },
    snapshot() {
      const summary = (histogram: Histogram) => ({ count: histogram.count, p95Ms: histogram.count ? histogram.percentile(95) / 1e6 : 0, p99Ms: histogram.count ? histogram.percentile(99) / 1e6 : 0, maxMs: histogram.count ? histogram.max / 1e6 : 0 });
      return { draining, gauges: gauges(), counters: Object.fromEntries(counters), uptimeMs: performance.now() - startedAt, memory: process.memoryUsage(), cpu: process.cpuUsage(), tickWork: summary(ticks), advance: summary(advances), eventLoop: summary(lag),
        compression: 'none', traffic: Object.fromEntries([...traffic].map(([type, row]) => [type, { ...row, averageBytes: row.bytes / row.messages }])) };
    },
    close() { lag.disable(); },
  };
}
export type Operations = ReturnType<typeof createOperations>;
