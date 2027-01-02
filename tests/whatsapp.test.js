import { describe, it, expect } from 'vitest';
import { whatsappUrl } from '../src/lib/whatsapp.js';

describe('whatsappUrl', () => {
  it('builds a wa.me link with the route and plan link encoded', () => {
    const u = whatsappUrl({ from: 'Meerut', to: 'Delhi', url: 'https://yaanly.vercel.app/plan/?a=1&b=2' });
    expect(u.startsWith('https://wa.me/?text=')).toBe(true);
    const text = decodeURIComponent(u.split('text=')[1]);
    expect(text).toContain('Meerut to Delhi');
    expect(text).toContain('https://yaanly.vercel.app/plan/?a=1&b=2');
  });
  it('keeps & and # inside the message instead of cutting it', () => {
    const u = whatsappUrl({ from: 'A & B', to: 'C #1', url: 'https://x.test/?q=1&r=2' });
    expect(u.split('text=')).toHaveLength(2);
    expect(u).not.toMatch(/text=[^&]*&[^=]*=/);
  });
});
