import { networkInterfaces } from 'node:os';

const WEB_PORTS = [5273, 4273];

// LAN clients reach the Vite proxy by this machine's IP, so their Origin carries that IP.
export function defaultOrigins(): string[] {
  const lan = Object.values(networkInterfaces()).flat()
    .filter(net => net && net.family === 'IPv4' && !net.internal).map(net => net!.address);
  return ['localhost', '127.0.0.1', ...lan].flatMap(host => WEB_PORTS.map(port => `http://${host}:${port}`));
}
