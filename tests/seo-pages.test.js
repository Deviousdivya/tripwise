import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const PAGES = ['index.html', 'plan/index.html', 'routes/index.html', 'sources/index.html', 'privacy/index.html'];
const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

describe.each(PAGES)('%s head', (file) => {
  const html = read(file);
  it('has a title that fits a search result and a description of useful length', () => {
    const title = /<title>([^<]*)<\/title>/.exec(html)[1];
    const desc = /<meta\s+name="description"\s+content="([^"]*)"/.exec(html)[1];
    expect(title.length).toBeGreaterThan(20);
    expect(title.length).toBeLessThanOrEqual(80);
    expect(desc.length).toBeGreaterThan(70);
    expect(desc.length).toBeLessThanOrEqual(260);
  });
  it('has a canonical URL on the site', () => {
    expect(html).toMatch(/<link rel="canonical" href="https:\/\/tripwise-sigma-ruby\.vercel\.app\/[^"]*"/);
  });
  it('has a large share card with an absolute image', () => {
    expect(html).toContain('name="twitter:card" content="summary_large_image"');
    expect(html).toContain('property="og:image" content="https://tripwise-sigma-ruby.vercel.app/og.png"');
  });
  it('links the manifest and a touch icon', () => {
    expect(html).toContain('rel="manifest"');
    expect(html).toContain('rel="apple-touch-icon"');
  });
  it('has exactly one h1 or h1 supplied by the layout', () => {
    expect((html.match(/<h1\b/g) ?? []).length).toBe(1);
  });
  it('has any JSON-LD parse as JSON', () => {
    for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) expect(() => JSON.parse(m[1])).not.toThrow();
  });
});
