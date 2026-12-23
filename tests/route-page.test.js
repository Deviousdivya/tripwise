import { describe, it, expect } from 'vitest';
import { POPULAR_ROUTES, CITIES } from '../src/data/routes.js';
import { renderRoutePage, renderSitemap, summariseRoute } from '../scripts/route-page.mjs';

describe('static route pages', () => {
  it('only references known cities', () => {
    for (const [a, b] of POPULAR_ROUTES) {
      expect(CITIES[a]).toBeTruthy();
      expect(CITIES[b]).toBeTruthy();
    }
  });
  it('summarises a route with sensible figures', () => {
    const s = summariseRoute('delhi', 'jaipur');
    expect(s.roadKm).toBeGreaterThan(200);
    expect(s.roadKm).toBeLessThan(400);
    expect(s.options.map((o) => o.id)).toEqual(expect.arrayContaining(['cab', 'bus', 'train']));
  });
  it('renders crawlable HTML with title, canonical, JSON-LD and a planner link', () => {
    const html = renderRoutePage('delhi', 'jaipur', { css: '/assets/x.css' });
    expect(html).toContain('<title>Delhi to Jaipur');
    expect(html).toContain('rel="canonical"');
    expect(html).toContain('/routes/delhi-to-jaipur/');
    expect(html).toContain('application/ld+json');
    expect(html).toContain('<h1>Delhi to Jaipur');
    expect(html).toContain('href="/plan/?f=');
  });
  it('builds a sitemap including every route', () => {
    const xml = renderSitemap(POPULAR_ROUTES);
    expect(xml.match(/<loc>/g)).toHaveLength(POPULAR_ROUTES.length + 4);
  });
});
