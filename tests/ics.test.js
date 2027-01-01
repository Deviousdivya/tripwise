import { describe, it, expect } from 'vitest';
import { buildIcs, icsEscape, icsFold, icsStamp } from '../src/lib/ics.js';

const start = new Date(Date.UTC(2026, 11, 31, 14, 30));
const end = new Date(Date.UTC(2026, 11, 31, 15, 22));
const now = new Date(Date.UTC(2026, 11, 30, 9, 0));

describe('ics', () => {
  it('formats UTC stamps', () => {
    expect(icsStamp(start)).toBe('20261231T143000Z');
  });
  it('escapes commas, semicolons, backslashes and newlines', () => {
    expect(icsEscape('a,b;c\\d\ne')).toBe('a\\,b\\;c\\\\d\\ne');
  });
  it('folds long lines at 75 octets without splitting characters', () => {
    const folded = icsFold(`SUMMARY:${'₹'.repeat(60)}`);
    for (const part of folded.split('\r\n')) expect(new TextEncoder().encode(part).length).toBeLessThanOrEqual(75);
    expect(folded.replace(/\r\n /g, '')).toBe(`SUMMARY:${'₹'.repeat(60)}`);
  });
  it('builds a valid single-event calendar with CRLF endings', () => {
    const text = buildIcs({ title: 'RRTS Meerut → Muradnagar', start, end, location: 'Begumpul, Meerut', description: 'Door to door 52m', now, uid: 'x@marganaut' });
    expect(text.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(text.endsWith('END:VCALENDAR\r\n')).toBe(true);
    expect(text).toContain('DTSTART:20261231T143000Z');
    expect(text).toContain('DTEND:20261231T152200Z');
    expect(text).toContain('LOCATION:Begumpul\\, Meerut');
    expect(text.split('\r\n').filter((l) => l === 'BEGIN:VEVENT')).toHaveLength(1);
    expect(text).not.toMatch(/[^\r]\n/);
  });
  it('omits empty optional fields', () => {
    expect(buildIcs({ title: 'T', start, end, now })).not.toContain('LOCATION');
  });
});
