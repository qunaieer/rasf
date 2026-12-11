// The switch for the language that typing gives (decision D-060):
// English, by the place of the caret, Arabic, the system (D-099). Chromium
// only (decision D-028).
//
// The keyboard of the tests is a US one: a pressed key says so in its event.
// A keyboard that Windows has set to Arabic is played by a key event that
// carries the Arabic letter of that key (see arabicKey).

import { expect, test, type Page } from '@playwright/test';
import { getText, openPage, select, setText } from './support.ts';

type Language = 'english' | 'caret' | 'arabic' | 'system';

const choose = (page: Page, language: Language) =>
  page.locator(`#typing [data-typing="${language}"]`).click();
const chosen = (page: Page) =>
  page.locator('#typing [aria-checked="true"]').getAttribute('data-typing');
const flag = (page: Page) =>
  page.evaluate(
    () => (document.querySelector('.cm-editor') as Element).getAttribute('data-rasf-caret') ?? '',
  );

/**
 * A key pressed on a keyboard set to Arabic. Gives true when the editor wrote
 * the key itself, false when it left the key to the keyboard (which, in a key
 * event made by a test, writes nothing).
 */
const arabicKey = (page: Page, code: string, key: string, init: Record<string, boolean> = {}) =>
  page.evaluate(
    ([c, k, i]) => {
      const content = [...document.querySelectorAll<HTMLElement>('.cm-content')].find(
        (element) => element.offsetParent !== null,
      );
      if (!content) throw new Error('No editor');
      const event = new KeyboardEvent('keydown', {
        code: c,
        key: k,
        bubbles: true,
        cancelable: true,
        ...i,
      });
      content.dispatchEvent(event);
      return event.defaultPrevented;
    },
    [code, key, init] as const,
  );

test('by default the caret decides, and where it touches no word the keyboard does', async ({
  page,
}) => {
  await openPage(page);
  await setText(page, '', 'a.txt');
  expect(await chosen(page)).toBe('caret');
  // An empty line: the key is left to the keyboard, whatever its language.
  expect(await arabicKey(page, 'KeyA', 'ش')).toBe(false);
  await page.keyboard.press('KeyA');
  expect(await getText(page)).toBe('a');
  // After a space at the end of an Arabic word: the same.
  await setText(page, 'مرحبا ', 'a.txt');
  await select(page, 6);
  expect(await arabicKey(page, 'KeyA', 'ش')).toBe(false);
  await page.keyboard.press('KeyA');
  expect(await getText(page)).toBe('مرحبا a');
});

test('by the caret: beside a sign between two English words, English is written', async ({
  page,
}) => {
  // Decision D-072: a condition inside an Arabic sentence.
  const text = 'الشرط if (a > d && c > b) يُكتب هنا.';
  await openPage(page);
  await setText(page, text, 'a.txt');
  const at = text.indexOf('>') + 1;
  await select(page, at);
  // The flag on the caret says so before the key is pressed.
  await expect.poll(() => flag(page)).toBe('ltr');
  // On a keyboard set to Arabic, the key of "d" writes "d".
  expect(await arabicKey(page, 'KeyD', 'ي')).toBe(true);
  expect(await getText(page)).toBe(text.replace('a >', 'a >d'));
  // Beside a sign between two Arabic words, on a keyboard set to English: Arabic.
  await setText(page, 'كلمة، أخرى', 'a.txt');
  await select(page, 5);
  await page.keyboard.press('KeyA');
  expect(await getText(page)).toBe('كلمة،ش أخرى');
  // Between two words with only spaces between them the keyboard decides, as before.
  await setText(page, 'هذه  جملة', 'a.txt');
  await select(page, 4);
  expect(await arabicKey(page, 'KeyA', 'ش')).toBe(false);
  await page.keyboard.press('KeyA');
  expect(await getText(page)).toBe('هذه a جملة');
  // Where the two sides differ, too.
  await setText(page, '"name": "أحمد"', 'a.txt');
  await select(page, 7);
  expect(await arabicKey(page, 'KeyA', 'ش')).toBe(false);
});

test('by the caret: inside a word, a key writes the language of that word', async ({ page }) => {
  await openPage(page);
  await setText(page, 'مرحبا world', 'a.txt');
  // Inside the Arabic word, on a keyboard set to English.
  await select(page, 3);
  await page.keyboard.press('KeyA');
  expect(await getText(page)).toBe('مرحشبا world');
  // Inside the English word, on a keyboard set to Arabic.
  await select(page, 9);
  expect(await arabicKey(page, 'KeyS', 'س')).toBe(true);
  expect(await getText(page)).toBe('مرحشبا wosrld');
  // At the end of the Arabic word, before the space: still that word.
  await select(page, 6);
  await page.keyboard.press('Comma');
  expect(await getText(page)).toBe('مرحشباو wosrld');
  // At the start of the English word, after the space: that word.
  await select(page, 8);
  expect(await arabicKey(page, 'KeyD', 'ي')).toBe(true);
  expect(await getText(page)).toBe('مرحشباو dwosrld');
  // A digit, a space and Enter are the same in both: never touched.
  await select(page, 3);
  await page.keyboard.type('5 ');
  expect(await getText(page)).toBe('مرح5 شباو dwosrld');
});

test('by the caret: a change of the keyboard language by hand, while typing, wins until the caret moves', async ({
  page,
}) => {
  await openPage(page);
  await setText(page, '', 'a.txt');
  // Typed on a keyboard set to Arabic (text that arrives the way typing does).
  await page.keyboard.insertText('ال');
  // Alt+Shift, then English letters inside the Arabic word: they stay English.
  await page.keyboard.type('API');
  expect(await getText(page)).toBe('الAPI');
  // Alt+Shift again, and Arabic goes on after the English letters.
  await page.keyboard.insertText('ات');
  expect(await getText(page)).toBe('الAPIات');
  await expect.poll(() => flag(page)).toBe('rtl');
  // The caret is moved: the word it touches decides again.
  await select(page, 1);
  await page.keyboard.press('KeyA');
  expect(await getText(page)).toBe('اشلAPIات');
  // A keyboard that was left on English before the caret was moved is not
  // a change made while typing here.
  await select(page, 5);
  await expect.poll(() => flag(page)).toBe('ltr');
  await select(page, 8);
  await page.keyboard.press('KeyA');
  expect(await getText(page)).toBe('اشلAPIاتش');
});

test('Arabic: every letter key writes Arabic, on a keyboard set to English', async ({ page }) => {
  await openPage(page);
  await setText(page, '', 'a.txt');
  await choose(page, 'arabic');
  expect(await chosen(page)).toBe('arabic');
  // The keyboard is back in the file: typing goes on at once.
  await page.keyboard.type('hello, 5');
  expect(await getText(page)).toBe('اثممخو 5');
  // With Shift, and a key that writes two letters.
  await page.keyboard.press('Shift+KeyY');
  await page.keyboard.press('KeyB');
  expect(await getText(page)).toBe('اثممخو 5إلا');
  // A shortcut is not typing: Ctrl+A selects everything, and writes no letter.
  await page.keyboard.press('Control+KeyA');
  expect(await getText(page)).toBe('اثممخو 5إلا');
  await page.keyboard.press('KeyA');
  expect(await getText(page)).toBe('ش');
  // Also inside an English word.
  await setText(page, 'word', 'a.txt');
  await select(page, 2);
  await page.keyboard.press('KeyA');
  expect(await getText(page)).toBe('woشrd');
  // A keyboard already set to Arabic is left to write by itself.
  expect(await arabicKey(page, 'KeyA', 'ش')).toBe(false);
});

test('English: every letter key writes English, on a keyboard set to Arabic', async ({ page }) => {
  await openPage(page);
  await setText(page, '', 'a.txt');
  await choose(page, 'english');
  expect(await arabicKey(page, 'KeyH', 'ا')).toBe(true);
  expect(await arabicKey(page, 'KeyH', 'أ', { shiftKey: true })).toBe(true);
  expect(await arabicKey(page, 'KeyB', 'لا')).toBe(true);
  expect(await arabicKey(page, 'Comma', 'و')).toBe(true);
  // Caps Lock gives capitals, as it does on an English keyboard.
  expect(await arabicKey(page, 'KeyH', 'ا', { modifierCapsLock: true })).toBe(true);
  expect(await getText(page)).toBe('hHb,H');
  // Also inside an Arabic word.
  await setText(page, 'مرحبا', 'a.txt');
  await select(page, 2);
  expect(await arabicKey(page, 'KeyA', 'ش')).toBe(true);
  expect(await getText(page)).toBe('مرaحبا');
  // A keyboard already set to English is left to write by itself.
  await page.keyboard.press('KeyZ');
  expect(await getText(page)).toBe('مرazحبا');
  // A shortcut with Ctrl or Alt is never written as a letter.
  await arabicKey(page, 'KeyG', 'ل', { altKey: true });
  expect(await getText(page)).toBe('مرazحبا');
});

test('what is written by the switch is typing: pairing, digits and undo see it', async ({
  page,
}) => {
  await openPage(page);
  // A bracket written for an Arabic key gets its closing bracket.
  await setText(page, '', 'a.json');
  await choose(page, 'english');
  expect(await arabicKey(page, 'BracketLeft', 'ج')).toBe(true);
  expect(await getText(page)).toBe('[]');
  // The digits switch still decides the digits.
  await setText(page, '', 'a.txt');
  await choose(page, 'arabic');
  await page.locator('#digits [data-digits="arabic"]').click();
  await page.keyboard.type('a5');
  expect(await getText(page)).toBe('ش٥');
  // Undo takes it back.
  for (let i = 0; i < 4 && (await getText(page)) !== ''; i++) {
    await page.keyboard.press('Control+KeyZ');
  }
  expect(await getText(page)).toBe('');
});

test('the flag on the caret shows the language that will be typed', async ({ page }) => {
  await openPage(page);
  await setText(page, 'مرحبا world', 'a.txt');
  // By the caret: the word it touches.
  await select(page, 2);
  await expect.poll(() => flag(page)).toBe('rtl');
  await select(page, 8);
  await expect.poll(() => flag(page)).toBe('ltr');
  // Arabic and English: the switch, wherever the caret is.
  await choose(page, 'arabic');
  await expect.poll(() => flag(page)).toBe('rtl');
  await choose(page, 'english');
  await select(page, 2);
  await expect.poll(() => flag(page)).toBe('ltr');
  // By the caret, where it touches no word: the keyboard, as last seen.
  await choose(page, 'caret');
  await setText(page, '', 'a.txt');
  await arabicKey(page, 'KeyA', 'ش');
  await expect.poll(() => flag(page)).toBe('rtl');
  await page.keyboard.press('Shift');
  await page.keyboard.press('Digit5');
  await expect.poll(() => flag(page)).toBe('rtl');
});

test('the choice is a setting: it holds for every file and is in the settings and the commands', async ({
  page,
}) => {
  await openPage(page);
  await setText(page, '', 'a.txt');
  await choose(page, 'arabic');
  expect(await page.evaluate(() => window.rasf.app.settings.value['typingLanguage'])).toBe(
    'arabic',
  );
  await page.evaluate(() => {
    window.rasf.app.openBytes(new TextEncoder().encode(''), 'b.txt');
    window.rasf.editor.focus();
  });
  await page.keyboard.press('KeyA');
  expect(await getText(page)).toBe('ش');
  // From the command box.
  await page.keyboard.press('Control+Shift+p');
  await page.locator('#command-list [data-command="typing.english"]').click();
  expect(await chosen(page)).toBe('english');
  await page.keyboard.press('KeyA');
  expect(await getText(page)).toBe('شa');
  // From the settings.
  await page.evaluate(() => window.rasf.app.settings.set({ typingLanguage: 'caret' }));
  expect(await chosen(page)).toBe('caret');
});

test('the switch is in the strip between the direction switch and the digits switch', async ({
  page,
}) => {
  await openPage(page);
  await setText(page, '', 'a.txt');
  const left = (selector: string) =>
    page.locator(selector).evaluate((element) => element.getBoundingClientRect().left);
  expect(await left('#typing')).toBeGreaterThan(await left('#direction'));
  expect(await left('#digits')).toBeGreaterThan(await left('#typing'));
  // English on the left, Arabic on the right, in both interface languages.
  for (const language of ['en', 'ar'] as const) {
    await page.evaluate((l) => window.rasf.setLanguage(l), language);
    expect(await left('#typing [data-typing="english"]')).toBeLessThan(
      await left('#typing [data-typing="caret"]'),
    );
    expect(await left('#typing [data-typing="caret"]')).toBeLessThan(
      await left('#typing [data-typing="arabic"]'),
    );
  }
  await page.evaluate(() => window.rasf.setLanguage('en'));
  await page.locator('#typing [data-typing="caret"]').focus();
  await page.keyboard.press('ArrowRight');
  expect(await chosen(page)).toBe('arabic');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  expect(await chosen(page)).toBe('english');
  await expect(page.locator('#typing [data-typing="english"]')).toHaveAttribute(
    'aria-label',
    /English/,
  );
});

test('System: the keyboard decides every letter, and the sign says which (D-099)', async ({
  page,
}) => {
  await openPage(page);
  await setText(page, 'مرحبا world', 'a.txt');
  // The fourth choice, after Arabic.
  const left = (selector: string) =>
    page.locator(selector).evaluate((element) => element.getBoundingClientRect().left);
  expect(await left('#typing [data-typing="system"]')).toBeGreaterThan(
    await left('#typing [data-typing="arabic"]'),
  );
  // Chosen from the command box.
  await page.keyboard.press('Control+Shift+p');
  await page.locator('#command-list [data-command="typing.system"]').click();
  expect(await chosen(page)).toBe('system');
  await expect(page.locator('#typing [data-typing="system"]')).toHaveText('System');
  // Inside the Arabic word, on a keyboard set to English: English is written.
  await select(page, 3);
  await page.keyboard.press('KeyA');
  expect(await getText(page)).toBe('مرحaبا world');
  await expect(page.locator('#status-keyboard')).toHaveText('EN');
  // Inside the English word, on a keyboard set to Arabic: left to the keyboard.
  await select(page, 10);
  expect(await arabicKey(page, 'KeyS', 'س')).toBe(false);
  await expect(page.locator('#status-keyboard')).toHaveText('ع');
  // Kept as a setting.
  expect(await page.evaluate(() => window.rasf.app.settings.value['typingLanguage'])).toBe(
    'system',
  );
});
