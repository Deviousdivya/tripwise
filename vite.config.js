import { defineConfig } from 'vite';
import { resolve } from 'node:path';
import { applyLayout } from './src/layout.mjs';

/** Inline the shared header and footer into every HTML page. */
const layoutPlugin = () => ({
  name: 'marganaut-layout',
  transformIndexHtml: { order: 'pre', handler: applyLayout },
});

/** In `vite dev`, serve /api/* with the same handlers Vercel runs in production. */
const devApiPlugin = () => ({
  name: 'marganaut-dev-api',
  configureServer(server) {
    server.middlewares.use(async (req, res, next) => {
      const url = new URL(req.url, 'http://localhost');
      const match = /^\/api\/([a-z-]+)$/.exec(url.pathname);
      if (!match) return next();
      try {
        const mod = await server.ssrLoadModule(`/api/${match[1]}.js`);
        const shim = {
          status(code) {
            res.statusCode = code;
            return shim;
          },
          setHeader: (k, v) => res.setHeader(k, v),
          json(body) {
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify(body));
          },
        };
        await mod.default({ query: Object.fromEntries(url.searchParams) }, shim);
      } catch (err) {
        res.statusCode = 500;
        res.end(String(err));
      }
    });
  },
});

export default defineConfig({
  plugins: [layoutPlugin(), devApiPlugin()],
  build: {
    outDir: 'dist',
    sourcemap: false,
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        plan: resolve(import.meta.dirname, 'plan/index.html'),
        sources: resolve(import.meta.dirname, 'sources/index.html'),
        privacy: resolve(import.meta.dirname, 'privacy/index.html'),
        routes: resolve(import.meta.dirname, 'routes/index.html'),
        notfound: resolve(import.meta.dirname, '404.html'),
      },
    },
  },
  test: { environment: 'node', include: ['tests/**/*.test.js'] },
});
