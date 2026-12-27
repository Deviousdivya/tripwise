import { describe, it, expect } from 'vitest';
import { titleCase } from '../src/utils/format.js';

describe('titleCase', () => {
  it('softens all-caps station names', () => {
    expect(titleCase('NEW DELHI')).toBe('New Delhi');
    expect(titleCase('DELHI H NIZAMUDDIN - VASCO DA GAMA Goa Exp')).toBe('Delhi H Nizamuddin - Vasco Da Gama Goa Exp');
  });
  it('keeps known abbreviations and numbers', () => {
    expect(titleCase('AMRITSAR - KOCHUVELI SF Exp')).toBe('Amritsar - Kochuveli SF Exp');
    expect(titleCase('MEMU 64')).toBe('MEMU 64');
  });
});
