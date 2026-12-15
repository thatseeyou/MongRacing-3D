import { networkInterfaces } from 'node:os';

const WEB_PORTS = [5273, 4273];

export const list = (value?: string) => value?.split(',').map(part => part.trim()).filter(Boolean);

function origin(value: string) {
  const url = new URL(value);
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.pathname !== '/' || url.search || url.hash || url.hostname.includes('*')) {
    throw new Error('Expected an exact HTTP(S) origin without a path');
  }
  return url.origin;
}

export function deploymentOrigins(env: NodeJS.ProcessEnv, port: number) {
  const explicit = list(env.ALLOWED_ORIGINS);
  if (explicit?.length) return explicit.map(origin);
  const urls = (list(env.NF_HOSTS) ?? []).map(host => `https://${host}`);
  if (env.RENDER_EXTERNAL_URL) urls.push(env.RENDER_EXTERNAL_URL);
  if (urls.length) return urls.map(origin);
  return [`http://localhost:${port}`, `http://127.0.0.1:${port}`];
}

// LAN clients reach the Vite proxy by this machine's IP, so their Origin carries that IP.
export function defaultOrigins(): string[] {
  const lan = Object.values(networkInterfaces()).flat()
    .filter(net => net && net.family === 'IPv4' && !net.internal).map(net => net!.address);
  return ['localhost', '127.0.0.1', ...lan].flatMap(host => WEB_PORTS.map(port => `http://${host}:${port}`));
}
