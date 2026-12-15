import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createGameServer } from './server.js';
import { deploymentOrigins, list } from './origins.js';

const environment = fileURLToPath(new URL('../../../.env', import.meta.url));
if (existsSync(environment)) process.loadEnvFile(environment);
const web = process.argv.includes('--web');
const listenPort = Number(process.env.PORT ?? 3101);
const server = createGameServer({
  webRoot: web ? fileURLToPath(new URL('../../web/dist/', import.meta.url)) : undefined,
  allowedOrigins: web ? deploymentOrigins(process.env, listenPort) : list(process.env.ALLOWED_ORIGINS),
  trustedProxyIps: list(process.env.TRUSTED_PROXY_IPS),
});
const host = process.env.HOST ?? '0.0.0.0';
const port = await server.listen(listenPort, host);
console.log(JSON.stringify({ event: 'server.listening', host, port }));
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
