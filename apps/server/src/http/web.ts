import { accessSync } from 'node:fs';
import type { RequestListener } from 'node:http';
import { join } from 'node:path';
import sirv from 'sirv';

export function withWebClient(root: string, api: RequestListener): RequestListener {
  accessSync(join(root, 'index.html'));
  const serve = sirv(root, {
    extensions: [],
    etag: true,
    setHeaders(res, path) {
      const hashed = path.startsWith('/assets/');
      res.setHeader('Cache-Control', hashed ? 'public, max-age=31536000, immutable' : 'no-cache');
      res.setHeader('X-Content-Type-Options', 'nosniff');
    },
  });
  return (req, res) => {
    const path = req.url?.split('?', 1)[0] ?? '';
    if (path === '/api' || path.startsWith('/api/') || path === '/healthz' || path === '/readyz') return api(req, res);
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { Allow: 'GET, HEAD' }).end();
      return;
    }
    if (path === '/' || /^\/r\/[A-Za-z0-9_-]+$/.test(path)) req.url = '/index.html';
    serve(req, res);
  };
}
