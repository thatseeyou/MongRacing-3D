import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createGameServer } from './server.js';

const environment = fileURLToPath(new URL('../../../.env', import.meta.url));
if (existsSync(environment)) process.loadEnvFile(environment);
const list = (value: string | undefined) => value?.split(',').map(part => part.trim()).filter(Boolean);
const server = createGameServer({ allowedOrigins: list(process.env.ALLOWED_ORIGINS), trustedProxyIps: list(process.env.TRUSTED_PROXY_IPS) });
const port = await server.listen(Number(process.env.PORT ?? 3101), process.env.HOST ?? '127.0.0.1');
console.log(JSON.stringify({ event: 'server.listening', host: process.env.HOST ?? '127.0.0.1', port }));
const metricsTimer = setInterval(() => console.log(JSON.stringify({ event: 'server.metrics', rooms: server.rooms.size, activeRaces: server.activeRaces, metrics: server.operations.snapshot() })), 30_000);
metricsTimer.unref();
let stopping = false;
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => {
  if (stopping) return;
  stopping = true; server.drain();
  console.log(JSON.stringify({ event: 'server.draining', activeRaces: server.activeRaces }));
  const deadline = Date.now() + 300_000;
  let idleSince = Date.now();
  const timer = setInterval(() => {
    if (server.activeRaces) idleSince = Date.now();
    if (Date.now() < deadline && Date.now() - idleSince < 5000) return;
    clearInterval(timer);
    console.log(JSON.stringify({ event: 'server.stopping', forced: server.activeRaces > 0, metrics: server.operations.snapshot() }));
    void server.close().then(() => process.exit(0));
  }, 250);
});
