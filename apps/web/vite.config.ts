import { defineConfig } from 'vite';

const api = process.env.API_PORT ?? 3101;
const proxy = {
  '/api': `http://127.0.0.1:${api}`,
  '/ws': { target: `ws://127.0.0.1:${api}`, ws: true },
};

export default defineConfig({
  server: { host: '127.0.0.1', port: 5273, strictPort: true, proxy },
  preview: { host: '127.0.0.1', port: 4273, strictPort: true, proxy },
  build: { chunkSizeWarningLimit: 1200 },
});
