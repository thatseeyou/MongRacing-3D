import { once } from 'node:events';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import { deploymentOrigins } from '../src/origins.js';
import { createGameServer } from '../src/server.js';

const render = 'https://mong-test.onrender.com';
const northflank = 'web--mong--demo.code.run';

describe('deployment origins', () => {
  it('uses the platform domains, including custom Northflank hosts', () => {
    expect(deploymentOrigins({ RENDER_EXTERNAL_URL: render }, 10000)).toEqual([render]);
    expect(deploymentOrigins({ NF_HOSTS: northflank + ', game.example.com' }, 10000))
      .toEqual(['https://' + northflank, 'https://game.example.com']);
  });

  it('allows only the explicit list when supplied', () => {
    const env = { RENDER_EXTERNAL_URL: render, ALLOWED_ORIGINS: 'https://game.example.com/, https://play.example.com' };
    expect(deploymentOrigins(env, 10000)).toEqual(['https://game.example.com', 'https://play.example.com']);
    expect(() => deploymentOrigins({ ALLOWED_ORIGINS: 'https://*.example.com' }, 10000)).toThrow();
  });

  it('uses the local port without a hosting provider', () => {
    expect(deploymentOrigins({}, 8070)).toEqual(['http://localhost:8070', 'http://127.0.0.1:8070']);
  });
});

describe('web and game on one port', () => {
  let root: string, base: string, server: ReturnType<typeof createGameServer>;
  beforeAll(async () => {
    root = mkdtempSync(join(tmpdir(), 'mong-dist-'));
    mkdirSync(join(root, 'assets'));
    writeFileSync(join(root, 'index.html'), '<main>Racing</main>');
    writeFileSync(join(root, 'assets/game-abc.js'), 'export {}');
    server = createGameServer({ webRoot: root, allowedOrigins: [render] });
    base = 'http://127.0.0.1:' + await server.listen(0);
  });
  afterAll(async () => {
    await server.close();
    rmSync(root, { recursive: true });
  });

  it('serves invite deep links, versioned assets and health probes without a catch-all SPA fallback', async () => {
    const home = await fetch(base);
    expect(home.headers.get('cache-control')).toBe('no-cache');
    expect(await home.text()).toBe('<main>Racing</main>');
    const asset = await fetch(base + '/assets/game-abc.js?v=1', { method: 'HEAD' });
    expect(asset.headers.get('cache-control')).toContain('immutable');
    expect(asset.headers.get('content-type')).toContain('javascript');
    expect(await (await fetch(base + '/r/XyZ_1-2?ref=friend')).text()).toBe('<main>Racing</main>');
    expect(await (await fetch(base + '/healthz')).json()).toEqual({ ok: true });
    expect((await fetch(base + '/readyz')).ok).toBe(true);
    for (const path of ['/assets/missing.js', '/r/a/b', '/.env', '/metricsz', '/ws']) expect((await fetch(base + path)).status).toBe(404);
    expect((await fetch(base + '/api/missing')).headers.get('content-type')).toContain('application/json');
  });

  it('checks the same origin policy for room creation and WebSocket upgrades', async () => {
    const create = (origin: string) => fetch(base + '/api/rooms', {
      method: 'POST', headers: { origin }, body: JSON.stringify({ nickname: 'test', vehicleId: 'car' }),
    });
    const connect = (origin: string) => new WebSocket(base.replace('http:', 'ws:') + '/ws', { origin });
    const invalid = 'https://other.onrender.com';
    expect((await create(invalid)).status).toBe(403);
    await expect(once(connect(invalid), 'open')).rejects.toThrow('403');
    expect((await create(render)).status).toBe(201);
    const ws = connect(render);
    try { await once(ws, 'open'); } finally { ws.terminate(); }
  });
});
