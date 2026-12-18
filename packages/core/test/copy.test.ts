import { describe, expect, it } from 'vitest';
import { COPY_MARK_LTR, COPY_MARK_RTL, directionMarkFor } from '../src/index.ts';

const c = (...codes: number[]) => String.fromCharCode(...codes);
const ALM = c(0x061c);
const LRM = c(0x200e);
const RLM = c(0x200f);

describe('the mark a copied line needs', () => {
  it('is the Arabic letter mark and the left-to-right mark', () => {
    expect(COPY_MARK_RTL).toBe(ALM);
    expect(COPY_MARK_LTR).toBe(LRM);
  });

  it('marks an Arabic line that starts with a Latin word', () => {
    expect(directionMarkFor('Agent المربي، يربي ال Agents الصغيرات.', 'rtl')).toBe(ALM);
  });

  it('marks a left-to-right line that starts with an Arabic word', () => {
    expect(directionMarkFor('// تعليق', 'ltr')).toBe(LRM);
    expect(directionMarkFor('مرحبا means hello in Arabic', 'ltr')).toBe(LRM);
  });

  it('leaves a line whose first letter already says its order', () => {
    expect(directionMarkFor('أفكار شاطحة:', 'rtl')).toBe('');
    expect(directionMarkFor('- ٣ أفكار عن Agents', 'rtl')).toBe('');
    expect(directionMarkFor('Plain English line.', 'ltr')).toBe('');
  });

  it('looks past a marker, digits and signs to the first letter', () => {
    expect(directionMarkFor('- Agent المربي', 'rtl')).toBe(ALM);
    expect(directionMarkFor('  12) Agent المربي', 'rtl')).toBe(ALM);
  });

  it('leaves a line that has no letter', () => {
    expect(directionMarkFor('', 'rtl')).toBe('');
    expect(directionMarkFor('   ', 'rtl')).toBe('');
    expect(directionMarkFor('+966 50 123 4567', 'rtl')).toBe('');
    expect(directionMarkFor('---', 'rtl')).toBe('');
  });

  it('takes a direction mark in the text as its first letter', () => {
    expect(directionMarkFor(`${RLM}Agent المربي`, 'rtl')).toBe('');
    expect(directionMarkFor(`${ALM}Agent المربي`, 'rtl')).toBe('');
    expect(directionMarkFor(`${LRM}مرحبا means hello`, 'ltr')).toBe('');
    // A mark that says the other order: the line is given the one it reads in.
    expect(directionMarkFor(`${LRM}Agent المربي`, 'rtl')).toBe(ALM);
  });
});
