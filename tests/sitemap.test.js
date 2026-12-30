import { describe, it, expect } from 'vitest';
import { renderSitemap, renderRoutePage } from '../scripts/route-page.mjs';
import { POPULAR_ROUTES, routeSlug } from '../src/data/routes.js';

describe('sitemap and route pages', () => {
  const xml = renderSitemap(POPULAR_ROUTES);
  it('lists the main pages, privacy and every route page once', () => {
    for (const p of ['/', '/plan/', '/routes/', '/sources/', '/privacy/']) expect(xml).toContain(`<loc>https://tripwise-sigma-ruby.vercel.app${p}</loc>`);
    const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    expect(new Set(locs).size).toBe(locs.length);
    expect(locs).toHaveLength(5 + POPULAR_ROUTES.length);
  });
  it('gives every url a lastmod date', () => {
    expect((xml.match(/<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/g) ?? []).length).toBe(5 + POPULAR_ROUTES.length);
  });
  it('route pages carry a share card, canonical and parseable structured data', () => {
    const [a, b] = POPULAR_ROUTES[0];
    const html = renderRoutePage(a, b, {});
    expect(html).toContain(`routes/${routeSlug(a, b)}/`);
    expect(html).toContain('summary_large_image');
    for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) expect(() => JSON.parse(m[1])).not.toThrow();
  });
});
