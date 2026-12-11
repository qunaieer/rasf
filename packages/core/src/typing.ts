// The language that typing gives (decision D-060).
//
// In other editors the writer of mixed text changes the keyboard's language
// by hand, every time the caret goes into a word of the other language. Here
// the editor can write the letter of the wanted language for the key that was
// pressed, whatever language the keyboard of the system is set to:
//
//   - `caret` (the default): when the caret touches a word, the language of
//     that word; beside a sign or a digit between two words of one language,
//     that language (decision D-072); elsewhere the keyboard decides as usual;
//   - `arabic`: Arabic letters always;
//   - `english`: Latin letters always;
//   - `system`: the keyboard of the system decides every letter, as in
//     other programs (decision D-099).
//
// A key is known by its place on the keyboard (the `code` of a key event),
// which does not change with the language of the system.

/** Which language typing gives: by the place of the caret, always Arabic, always English, or the system's keyboard. */
export type TypingLanguage = 'caret' | 'arabic' | 'english' | 'system';

/** The choices in the order they are shown: English on the left, Arabic on the right, then the system's keyboard. */
export const TYPING_LANGUAGES: readonly TypingLanguage[] = ['english', 'caret', 'arabic', 'system'];

/** One of the two languages a key can be written in. */
export type KeyLanguage = 'ar' | 'en';

// What each key writes, plain and with Shift. The Arabic (101) keyboard of
// Windows and the US keyboard. Keys that write the same in both are left out:
// the digits, the space, and most signs of the top row.
const KEYS: Record<string, readonly [en: string, enShift: string, ar: string, arShift: string]> = {
  Backquote: ['`', '~', 'ذ', 'ّ'],
  KeyQ: ['q', 'Q', 'ض', 'َ'],
  KeyW: ['w', 'W', 'ص', 'ً'],
  KeyE: ['e', 'E', 'ث', 'ُ'],
  KeyR: ['r', 'R', 'ق', 'ٌ'],
  KeyT: ['t', 'T', 'ف', 'لإ'],
  KeyY: ['y', 'Y', 'غ', 'إ'],
  KeyU: ['u', 'U', 'ع', '‘'],
  KeyI: ['i', 'I', 'ه', '÷'],
  KeyO: ['o', 'O', 'خ', '×'],
  KeyP: ['p', 'P', 'ح', '؛'],
  BracketLeft: ['[', '{', 'ج', '<'],
  BracketRight: [']', '}', 'د', '>'],
  KeyA: ['a', 'A', 'ش', 'ِ'],
  KeyS: ['s', 'S', 'س', 'ٍ'],
  KeyD: ['d', 'D', 'ي', ']'],
  KeyF: ['f', 'F', 'ب', '['],
  KeyG: ['g', 'G', 'ل', 'لأ'],
  KeyH: ['h', 'H', 'ا', 'أ'],
  KeyJ: ['j', 'J', 'ت', 'ـ'],
  KeyK: ['k', 'K', 'ن', '،'],
  KeyL: ['l', 'L', 'م', '/'],
  Semicolon: [';', ':', 'ك', ':'],
  Quote: ["'", '"', 'ط', '"'],
  KeyZ: ['z', 'Z', 'ئ', '~'],
  KeyX: ['x', 'X', 'ء', 'ْ'],
  KeyC: ['c', 'C', 'ؤ', '}'],
  KeyV: ['v', 'V', 'ر', '{'],
  KeyB: ['b', 'B', 'لا', 'لآ'],
  KeyN: ['n', 'N', 'ى', 'آ'],
  KeyM: ['m', 'M', 'ة', '’'],
  Comma: [',', '<', 'و', ','],
  Period: ['.', '>', 'ز', '.'],
  Slash: ['/', '?', 'ظ', '؟'],
  Digit9: ['9', '(', '9', ')'],
  Digit0: ['0', ')', '0', '('],
};

/**
 * What the key at `code` writes in `language`, with or without Shift, or
 * undefined for a key that writes the same in both languages.
 */
export function keyText(code: string, shift: boolean, language: KeyLanguage): string | undefined {
  const key = KEYS[code];
  if (!key) return undefined;
  return key[(language === 'ar' ? 2 : 0) + (shift ? 1 : 0)];
}

const LETTER = /\p{L}/u;
const MARK = /\p{M}/u;

function inArabicBlock(ch: string): boolean {
  const unit = ch.charCodeAt(0);
  return (
    (unit >= 0x0590 && unit <= 0x08ff) ||
    (unit >= 0xfb1d && unit <= 0xfdff) ||
    (unit >= 0xfe70 && unit <= 0xfefc)
  );
}

/** The language of a letter, or undefined for what is not a letter (a digit, a sign, a space). */
export function letterLanguage(ch: string): KeyLanguage | undefined {
  if (ch === '' || !LETTER.test(ch)) return undefined;
  return inArabicBlock(ch) ? 'ar' : 'en';
}

/**
 * The language of the word the caret touches, from the text just before and
 * just after it: the letter before the caret (its marks are passed over),
 * or else the letter after it. Undefined when the caret touches no letter:
 * after a space, beside a number or a sign, in an empty line.
 */
export function wordLanguage(before: string, after: string): KeyLanguage | undefined {
  let i = before.length - 1;
  while (i >= 0 && MARK.test(before.charAt(i))) i--;
  const behind = i >= 0 ? letterLanguage(before.charAt(i)) : undefined;
  return behind ?? letterLanguage(after.charAt(0));
}

const SPACE = /\s/u;

/** A sign or a digit: something that is there and is neither a letter, a mark nor white space. */
const isSign = (ch: string): boolean =>
  ch !== '' && !SPACE.test(ch) && !LETTER.test(ch) && !MARK.test(ch);

/**
 * The language of the words around a caret that touches no word but stands
 * beside a sign or a digit (decision D-072): `before` is the text of the line
 * before the caret, `after` the text of the line after it. When the nearest
 * letter on each side is of the same language, that language: in
 * `if (a >| d)` a letter is English, whatever the keyboard is set to.
 *
 * Undefined, so that the keyboard decides, when the two sides differ, when a
 * side has no letter, and between two words with only white space between
 * them: there a writer may well want a word of the other language.
 */
export function aroundLanguage(before: string, after: string): KeyLanguage | undefined {
  if (!isSign(before.charAt(before.length - 1)) && !isSign(after.charAt(0))) return undefined;
  let behind: KeyLanguage | undefined;
  for (let i = before.length - 1; i >= 0 && !behind; i--) {
    behind = letterLanguage(before.charAt(i));
  }
  if (!behind) return undefined;
  for (let i = 0; i < after.length; i++) {
    const ahead = letterLanguage(after.charAt(i));
    if (ahead) return ahead === behind ? ahead : undefined;
  }
  return undefined;
}

/**
 * What a pressed key should write instead of what the keyboard of the system
 * gives, or undefined to leave the key alone.
 *
 * `key` is what the system's keyboard gives for the key at `code`. The key is
 * written anew only when the system's keyboard is plainly in the other
 * language: it gave what the other language's keyboard gives for this key,
 * or a letter of the other language. A keyboard of the wanted language is
 * never overruled, whatever its layout (a French or a Persian one).
 */
export function retypedKey(
  code: string,
  key: string,
  shift: boolean,
  capsLock: boolean,
  wanted: KeyLanguage,
): string | undefined {
  const other: KeyLanguage = wanted === 'ar' ? 'en' : 'ar';
  let text = keyText(code, shift, wanted);
  if (text === undefined) return undefined;
  if (wanted === 'en' && capsLock && /^[a-zA-Z]$/.test(text)) {
    text = shift ? text.toLowerCase() : text.toUpperCase();
  }
  if (text === key) return undefined;
  const fromOther =
    key === keyText(code, shift, other) ||
    key.toLowerCase() === keyText(code, false, other) ||
    letterLanguage(key.charAt(0)) === other;
  return fromOther ? text : undefined;
}
