import { describe, it, expect } from 'vitest';
import { renderRoutePage, summariseRoute } from '../scripts/route-page.mjs';

describe('Meerut → Muradnagar route page', () => {
  const s = summariseRoute('meerut', 'muradnagar');
  it('lists RRTS and no flight', () => {
    const ids = s.options.map((o) => o.id);
    expect(ids).toContain('rrts');
    expect(ids).not.toContain('flight');
  });
  it('names only the modes that serve the route in the page title', () => {
    const html = renderRoutePage('meerut', 'muradnagar', {});
    const title = html.match(/<title>(.*?)<\/title>/)[1];
    expect(title).toMatch(/RRTS/);
    expect(title).not.toMatch(/Flight/);
  });
});
