import { describe, expect, it } from 'vitest';
import {
  TYPING_LANGUAGES,
  keyText,
  letterLanguage,
  retypedKey,
  aroundLanguage,
  wordLanguage,
} from '../src/index.ts';

describe('keyText', () => {
  it('gives what a key writes on the Arabic and on the US keyboard', () => {
    expect(keyText('KeyA', false, 'ar')).toBe('ش');
    expect(keyText('KeyA', false, 'en')).toBe('a');
    expect(keyText('KeyA', true, 'en')).toBe('A');
    expect(keyText('KeyB', false, 'ar')).toBe('لا');
    expect(keyText('Comma', false, 'ar')).toBe('و');
    expect(keyText('Slash', true, 'ar')).toBe('؟');
  });

  it('knows nothing of a key that writes the same in both', () => {
    expect(keyText('Digit5', false, 'ar')).toBeUndefined();
    expect(keyText('Space', false, 'en')).toBeUndefined();
    expect(keyText('Enter', false, 'ar')).toBeUndefined();
  });
});

describe('letterLanguage', () => {
  it('tells an Arabic letter from a Latin one', () => {
    expect(letterLanguage('ع')).toBe('ar');
    expect(letterLanguage('پ')).toBe('ar');
    expect(letterLanguage('a')).toBe('en');
    expect(letterLanguage('É')).toBe('en');
  });

  it('gives nothing for what is not a letter', () => {
    for (const ch of ['', ' ', '5', '٥', '.', '،', '"', 'َ']) {
      expect(letterLanguage(ch), JSON.stringify(ch)).toBeUndefined();
    }
  });
});

describe('wordLanguage', () => {
  it('is the language of the letter before the caret', () => {
    expect(wordLanguage('مرحبا', ' world')).toBe('ar');
    expect(wordLanguage('hello', 'عالم')).toBe('en');
  });

  it('passes over the marks of the letter before the caret', () => {
    expect(wordLanguage('مَرحبًّ', '')).toBe('ar');
  });

  it('is the language of the letter after the caret when none stands before it', () => {
    expect(wordLanguage('مرحبا ', 'world')).toBe('en');
    expect(wordLanguage('"', 'الرياض')).toBe('ar');
    expect(wordLanguage('', 'a')).toBe('en');
  });

  it('gives nothing where the caret touches no letter', () => {
    expect(wordLanguage('', '')).toBeUndefined();
    expect(wordLanguage('مرحبا ', '')).toBeUndefined();
    expect(wordLanguage('عام 2026', ' ')).toBeUndefined();
    expect(wordLanguage('x = ', '"')).toBeUndefined();
  });
});

describe('aroundLanguage', () => {
  it('beside a sign between two words of one language, is that language', () => {
    // A case from testing: `if (a >| d)` inside an Arabic sentence.
    expect(aroundLanguage('الشرط if (a >', ' d && c > b) يُكتب')).toBe('en');
    expect(aroundLanguage('if (a > ', '> d)')).toBe('en');
    expect(aroundLanguage('كلمة،', ' أخرى')).toBe('ar');
    // A digit is a sign too: it has no language of its own.
    expect(aroundLanguage('version 2', ' beta')).toBe('en');
    expect(aroundLanguage('عام 2026', ' هجري')).toBe('ar');
  });

  it('leaves the keyboard to decide when the two sides differ or one is missing', () => {
    expect(aroundLanguage('"name": ', '"أحمد"')).toBeUndefined();
    expect(aroundLanguage('if (a >', '')).toBeUndefined();
    expect(aroundLanguage('(', 'word')).toBeUndefined();
    expect(aroundLanguage('12 + ', '34')).toBeUndefined();
  });

  it('is not asked between two words with only spaces between them', () => {
    // A word of the other language may be wanted there.
    expect(aroundLanguage('هذه ', ' جملة')).toBeUndefined();
    expect(aroundLanguage('some ', ' words')).toBeUndefined();
    expect(aroundLanguage('', '')).toBeUndefined();
  });
});

describe('retypedKey', () => {
  it('writes Arabic for a key of a keyboard set to English', () => {
    expect(retypedKey('KeyA', 'a', false, false, 'ar')).toBe('ش');
    expect(retypedKey('KeyY', 'Y', true, false, 'ar')).toBe('إ');
    expect(retypedKey('KeyB', 'b', false, false, 'ar')).toBe('لا');
    expect(retypedKey('Comma', ',', false, false, 'ar')).toBe('و');
    // Caps Lock on: the keyboard gave a capital without Shift.
    expect(retypedKey('KeyA', 'A', false, true, 'ar')).toBe('ش');
  });

  it('writes English for a key of a keyboard set to Arabic', () => {
    expect(retypedKey('KeyA', 'ش', false, false, 'en')).toBe('a');
    expect(retypedKey('KeyA', 'ِ', true, false, 'en')).toBe('A');
    expect(retypedKey('Comma', 'و', false, false, 'en')).toBe(',');
    expect(retypedKey('KeyB', 'لا', false, false, 'en')).toBe('b');
  });

  it('follows Caps Lock for English letters', () => {
    expect(retypedKey('KeyA', 'ش', false, true, 'en')).toBe('A');
    expect(retypedKey('KeyA', 'ِ', true, true, 'en')).toBe('a');
    expect(retypedKey('Comma', 'و', false, true, 'en')).toBe(',');
  });

  it('leaves a key alone when the keyboard already gives the wanted language', () => {
    expect(retypedKey('KeyA', 'a', false, false, 'en')).toBeUndefined();
    expect(retypedKey('KeyA', 'ش', false, false, 'ar')).toBeUndefined();
    // A French keyboard, where this key writes "a": still English.
    expect(retypedKey('KeyQ', 'a', false, false, 'en')).toBeUndefined();
    // A Persian keyboard, where this key writes another Arabic-script letter.
    expect(retypedKey('KeyM', 'پ', false, false, 'ar')).toBeUndefined();
  });

  it('leaves alone the keys that write the same in both languages', () => {
    expect(retypedKey('Digit5', '5', false, false, 'ar')).toBeUndefined();
    expect(retypedKey('Space', ' ', false, false, 'ar')).toBeUndefined();
    expect(retypedKey('Enter', 'Enter', false, false, 'en')).toBeUndefined();
    expect(retypedKey('ArrowLeft', 'ArrowLeft', false, false, 'ar')).toBeUndefined();
  });
});

describe('TYPING_LANGUAGES', () => {
  it('lists the choices with English on the left and Arabic on the right', () => {
    expect(TYPING_LANGUAGES).toEqual(['english', 'caret', 'arabic', 'system']);
  });
});
