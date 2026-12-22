/**
 * Post-build step: write one static, crawlable HTML page per popular route plus
 * sitemap.xml and robots.txt into dist/. Run after `vite build`.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { POPULAR_ROUTES, routeSlug } from '../src/data/routes.js';
import { SITE_URL, renderRoutePage, renderSitemap } from './route-page.mjs';

const dist = new URL('../dist/', import.meta.url);
const index = await readFile(new URL('index.html', dist), 'utf8');
const css = /<link rel="stylesheet"[^>]*href="([^"]+)"/.exec(index)?.[1];

for (const [a, b] of POPULAR_ROUTES) {
  const dir = new URL(`routes/${routeSlug(a, b)}/`, dist);
  await mkdir(dir, { recursive: true });
  await writeFile(new URL('index.html', dir), renderRoutePage(a, b, { css }));
}

await writeFile(new URL('sitemap.xml', dist), renderSitemap(POPULAR_ROUTES));
await writeFile(new URL('robots.txt', dist), `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`);
console.log(`Generated ${POPULAR_ROUTES.length} route pages, sitemap.xml and robots.txt`);
