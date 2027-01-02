import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { BRAND } from '../src/brand.js';

const SKIP = new Set(['node_modules', 'dist', '.git', '.vercel', 'archive', 'package-lock.json', 'brand.test.js']);
const TEXT = /\.(js|mjs|cjs|html|css|json|md|yml|yaml|txt|svg|webmanifest)$/;

function walk(dir, out = []) {
  for (const n of readdirSync(dir)) {
    if (SKIP.has(n)) continue;
    const p = join(dir, n);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (TEXT.test(n)) out.push(p);
  }
  return out;
}

describe('brand', () => {
  it('exposes the product identity', () => {
    expect(BRAND.name).toBe('Yaanly');
    expect(BRAND.url).toBe('https://yaanly.vercel.app');
    expect(Object.isFrozen(BRAND)).toBe(true);
  });

  it('leaves no earlier name behind except migration keys and old-host redirects', () => {
    const hits = [];
    for (const f of walk('.')) {
      const text = readFileSync(f, 'utf8');
      text.split(/\r?\n/).forEach((line, i) => {
        if (/tripwise|marganaut/i.test(line) && !/LEGACY|tripwise\.recent\.v1|marganaut\.(recent|favourites)\.v1|tripwise-sigma-ruby|"value": "marganaut\.vercel\.app"|another name|previous name/.test(line)) hits.push(`${f}:${i + 1}`);
      });
    }
    expect(hits).toEqual([]);
  });
});
