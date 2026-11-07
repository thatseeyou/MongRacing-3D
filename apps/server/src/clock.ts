import { performance } from 'node:perf_hooks';

export interface Clock { now(): number }
export function createClock(): Clock {
  const epoch = Date.now();
  const origin = performance.now();
  return { now: () => epoch + performance.now() - origin };
}
