// "Copy with direction" (decision D-100): the selection with a direction mark
// before each line that a program going by the first letter would lay out in
// another order. The file is never changed, and plain copy stays as stored
// (D-030). Chromium only (D-028).

import { expect, test, type Page } from '@playwright/test';
import { getBytes, getText, openPage, select, setText } from './support.ts';

// The clipboard permissions are Chromium's names; WebKit and Firefox refuse them.
test.use({
  permissions: async ({ browserName }, use) =>
    use(browserName === 'chromium' ? ['clipboard-read', 'clipboard-write'] : []),
});

const ALM = String.fromCharCode(0x061c);
const LRM = String.fromCharCode(0x200e);
const RLM = String.fromCharCode(0x200f);

const utf8 = (text: string): number[] => Array.from(new TextEncoder().encode(text));

const clipboardText = (page: Page): Promise<string> =>
  page.evaluate(() => navigator.clipboard.readText());

const unsaved = (page: Page): Promise<boolean> =>
  page.evaluate(() => window.rasf.editor.status.unsaved);

const run = async (page: Page, id: string): Promise<void> => {
  await page.keyboard.press('Control+Shift+p');
  await page.locator(`#command-list [data-command="${id}"]`).click();
};

/** Selects everything and copies it with direction; gives what is on the clipboard. */
const copyAll = async (page: Page): Promise<string> => {
  await select(page, 0, (await getText(page)).length);
  await page.keyboard.press('Control+Shift+c');
  await expect(page.locator('#notice-text')).toContainText('Copied');
  return clipboardText(page);
};

test('plain text: a mark before the Arabic line that starts with a Latin word, and only there', async ({
  page,
}) => {
  await openPage(page);
  const lines = [
    'أفكار شاطحة:',
    'Agent المربي، يربي ال Agents الصغيرات ويعلمهم القيم.',
    '',
    'Plain English line.',
    '+966 50 123 4567',
  ];
  const text = lines.join('\n');
  await setText(page, text, 'a.txt');
  const bytes = await getBytes(page);

  const marked = lines.map((line, index) => (index === 1 ? ALM + line : line)).join('\n');
  expect(await copyAll(page)).toBe(marked);
  await expect(page.locator('#notice-text')).toContainText('marks: 1');

  // Nothing was written to the file.
  expect(await getText(page)).toBe(text);
  expect(await getBytes(page)).toEqual(bytes);
  expect(await unsaved(page)).toBe(false);

  // Plain copy still gives the text as stored.
  await page.keyboard.press('Control+c');
  expect(await clipboardText(page)).toBe(text);
});

test('a line whose first letter already gives the order Rasf shows needs no mark', async ({
  page,
}) => {
  await openPage(page);
  // A line that starts with an Arabic letter reads from the right in Rasf
  // (D-051), as it does by the first letter; an English line likewise.
  const text = 'مرحبا means hello in Arabic.\nThe word مرحبا means hello.';
  await setText(page, text, 'a.txt');
  expect(await copyAll(page)).toBe(text);
  await expect(page.locator('#notice-text')).toContainText('No line needed');
});

test('a line that already starts with a mark gets no second one', async ({ page }) => {
  await openPage(page);
  const text = `${RLM}Agent المربي يربي الصغيرات`;
  await setText(page, text, 'a.txt');
  expect(await copyAll(page)).toBe(text);
  await expect(page.locator('#notice-text')).toContainText('No line needed');
});

test('with nothing selected the line of the caret is copied, without its break', async ({
  page,
}) => {
  await openPage(page);
  const text = 'سطر أول\nAgent الراعي لقطعان ال Agents\nسطر أخير';
  await setText(page, text, 'a.txt');
  await select(page, text.indexOf('الراعي'));
  await run(page, 'direction.copy');
  await expect(page.locator('#notice-text')).toContainText('Copied');
  expect(await clipboardText(page)).toBe(`${ALM}Agent الراعي لقطعان ال Agents`);
  expect(await getText(page)).toBe(text);
});

test('a selection that starts inside a line: the piece is judged as the line it will be', async ({
  page,
}) => {
  await openPage(page);
  const text = 'هذا هو Agent المربي الذي يربي الصغيرات\nوهذا Agent آخر';
  await setText(page, text, 'a.txt');
  await select(page, text.indexOf('Agent'), text.length);
  await page.keyboard.press('Control+Shift+c');
  await expect(page.locator('#notice-text')).toContainText('Copied');
  expect(await clipboardText(page)).toBe(`${ALM}Agent المربي الذي يربي الصغيرات\nوهذا Agent آخر`);
});

test('line breaks are written as the file has them', async ({ page }) => {
  await openPage(page);
  const text = 'سطر أول\r\nAgent المربي يربي الصغيرات\r\nlast';
  await page.evaluate(
    ([bytes, name]) => {
      window.rasf.editor.load(new Uint8Array(bytes), name);
      window.rasf.editor.focus();
    },
    [utf8(text), 'crlf.txt'] as const,
  );
  expect(await copyAll(page)).toBe(`سطر أول\r\n${ALM}Agent المربي يربي الصغيرات\r\nlast`);
  expect(await getBytes(page)).toEqual(utf8(text));
});

test('Markdown: the mark goes before the marker of the line; code reads from the left', async ({
  page,
}) => {
  await openPage(page);
  const lines = [
    '# Agent المربي والصغيرات',
    '',
    '- Agent الراعي لقطعان الصغيرات',
    '- بند عربي عادي',
    '',
    'An English paragraph.',
    '',
    '```',
    'تعليق = 1',
    'x = 2',
    '```',
  ];
  await setText(page, lines.join('\n'), 'a.md');
  const marks: Record<number, string> = { 0: ALM, 2: ALM, 8: LRM };
  const marked = lines.map((line, index) => (marks[index] ?? '') + line).join('\n');
  expect(await copyAll(page)).toBe(marked);
  await expect(page.locator('#notice-text')).toContainText('marks: 3');
});

test('JSON: lines of structure read from the left, whatever their strings hold', async ({
  page,
}) => {
  await openPage(page);
  const lines = ['{', '  "title": "Agent المربي يربي الصغيرات",', '  "اسم": "Agent"', '}'];
  const text = lines.join('\n');
  await setText(page, text, 'a.json');
  // Only the line whose first letter is Arabic would be turned round elsewhere.
  const marked = lines.map((line, index) => (index === 2 ? LRM + line : line)).join('\n');
  expect(await copyAll(page)).toBe(marked);
  expect(await getText(page)).toBe(text);
});

test('XML: a line that is all text takes the order of its text', async ({ page }) => {
  await openPage(page);
  const lines = ['<p>', '  Agent المربي يربي الصغيرات ويعلمهم', '</p>'];
  await setText(page, lines.join('\n'), 'a.xml');
  const marked = lines.map((line, index) => (index === 1 ? ALM + line : line)).join('\n');
  expect(await copyAll(page)).toBe(marked);
});

test('the command is in the small menu, with its shortcut', async ({ page }) => {
  await openPage(page);
  await setText(page, 'Agent المربي يربي الصغيرات', 'a.txt');
  await page.locator('#more').click();
  const item = page.getByRole('menuitem', { name: /Copy with direction/ });
  await expect(item).toContainText('Ctrl+Shift+C');
  await item.click();
  await expect(page.locator('#notice-text')).toContainText('marks: 1');
  expect(await clipboardText(page)).toBe(`${ALM}Agent المربي يربي الصغيرات`);
});

test('the notice of a copy leaves by itself', async ({ page }) => {
  await openPage(page);
  await setText(page, 'Agent المربي يربي الصغيرات', 'a.txt');
  await page.keyboard.press('Control+Shift+c');
  await expect(page.locator('#notice-text')).toContainText('marks: 1');
  await expect(page.locator('#notice')).toBeHidden({ timeout: 6000 });
});
