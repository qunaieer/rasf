// The menu of the text (decision D-101): a right click in the text, or the
// menu key, opens a small menu of Rasf's own with Cut, Copy, Copy with
// direction, Paste and Select all. Each does what its key does. Chromium only
// (D-028).

import { expect, test, type Page } from '@playwright/test';
import { getSelection, getText, openPage, select, setText, typeIn } from './support.ts';

// The clipboard permissions are Chromium's names; WebKit and Firefox refuse them.
test.use({
  permissions: async ({ browserName }, use) =>
    use(browserName === 'chromium' ? ['clipboard-read', 'clipboard-write'] : []),
});

const ALM = String.fromCharCode(0x061c);
const RLM = String.fromCharCode(0x200f);

const clipboardText = (page: Page): Promise<string> =>
  page.evaluate(() => navigator.clipboard.readText());

const setClipboard = (page: Page, text: string): Promise<void> =>
  page.evaluate((t) => navigator.clipboard.writeText(t), text);

/** The middle of the character after a position, on screen. */
const pointAt = (page: Page, position: number): Promise<{ x: number; y: number }> =>
  page.evaluate((p) => {
    const rect = window.rasf.editor.coordsAt(p, 1);
    if (!rect) throw new Error('not drawn');
    return { x: (rect.left + rect.right) / 2, y: (rect.top + rect.bottom) / 2 };
  }, position);

/** A right click on the character after a position. */
const rightClick = async (page: Page, position: number): Promise<void> => {
  const { x, y } = await pointAt(page, position);
  await page.mouse.click(x, y, { button: 'right' });
};

const menu = (page: Page) => page.getByRole('menu');
const item = (page: Page, name: string | RegExp) => menu(page).getByRole('menuitem', { name });

const TEXT = 'سطر أول\nAgent المربي يربي الصغيرات\nlast line';

test('a right click in the text opens the menu, where the pointer is', async ({ page }) => {
  await openPage(page);
  await setText(page, TEXT, 'a.txt');
  const at = TEXT.indexOf('last') + 2;
  const point = await pointAt(page, at);
  await rightClick(page, at);
  await expect(menu(page)).toBeVisible();
  await expect(menu(page)).toHaveAttribute('aria-label', 'Text actions');
  await expect(menu(page).getByRole('menuitem')).toHaveText([
    'CutCtrl+X',
    'CopyCtrl+C',
    'Copy with directionCtrl+Shift+C',
    'PasteCtrl+V',
    'Select allCtrl+A',
  ]);
  // Its corner is on the pointer (an interface that reads from the left).
  const box = await menu(page).boundingBox();
  expect(Math.abs((box?.x ?? 0) - point.x)).toBeLessThanOrEqual(1);
  expect(Math.abs((box?.y ?? 0) - point.y)).toBeLessThanOrEqual(1);
  // A click elsewhere closes it.
  await page.mouse.click(point.x + 400, point.y + 200);
  await expect(menu(page)).toBeHidden();
});

test('Copy and Cut give what their keys give', async ({ page }) => {
  await openPage(page);
  await setText(page, TEXT, 'a.txt');
  const from = TEXT.indexOf('المربي');
  const to = TEXT.indexOf('last') + 4;
  await select(page, from, to);
  await page.keyboard.press('Control+c');
  const byKey = await clipboardText(page);
  await setClipboard(page, '');

  // A right click on the selection keeps it.
  await rightClick(page, from + 2);
  expect(await getSelection(page)).toEqual({ anchor: from, head: to });
  await item(page, 'Copy').first().click();
  expect(await clipboardText(page)).toBe(byKey);
  expect(byKey).toBe(TEXT.slice(from, to));
  expect(await getText(page)).toBe(TEXT);

  await rightClick(page, from + 2);
  await item(page, 'Cut').click();
  expect(await clipboardText(page)).toBe(byKey);
  expect(await getText(page)).toBe(TEXT.slice(0, from) + TEXT.slice(to));
  // The keyboard is back in the text: one undo brings the cut back.
  await page.keyboard.press('Control+z');
  expect(await getText(page)).toBe(TEXT);
});

test('with nothing selected, Copy takes the line of the caret, as Ctrl+C does', async ({
  page,
}) => {
  await openPage(page);
  await setText(page, TEXT, 'a.txt');
  const at = TEXT.indexOf('يربي');
  await select(page, at);
  await page.keyboard.press('Control+c');
  const byKey = await clipboardText(page);
  expect(byKey).toContain('Agent المربي يربي الصغيرات');
  await setClipboard(page, '');
  await rightClick(page, at);
  await item(page, 'Copy').first().click();
  expect(await clipboardText(page)).toBe(byKey);
});

test('Copy with direction is in the menu', async ({ page }) => {
  await openPage(page);
  await setText(page, TEXT, 'a.txt');
  const from = TEXT.indexOf('Agent');
  const to = TEXT.indexOf('\nlast');
  await select(page, from, to);
  await rightClick(page, from + 2);
  await item(page, 'Copy with direction').click();
  await expect(page.locator('#notice-text')).toContainText('marks: 1');
  expect(await clipboardText(page)).toBe(`${ALM}Agent المربي يربي الصغيرات`);
});

test('Paste puts the clipboard at the caret, and is offered for cleaning as any paste', async ({
  page,
}) => {
  await openPage(page);
  await setText(page, 'قبل  بعد', 'a.txt');
  await typeIn(page, 'english');
  await setClipboard(page, `${RLM}نص ملصق`);
  await select(page, 4);
  await rightClick(page, 4);
  await item(page, 'Paste').click();
  await expect.poll(() => getText(page)).toBe(`قبل ${RLM}نص ملصق بعد`);
  await expect(page.locator('#paste-offer')).toBeVisible();
  // The keyboard is in the text, after what was pasted.
  await page.keyboard.type('X');
  expect(await getText(page)).toBe(`قبل ${RLM}نص ملصقX بعد`);
});

test('Select all selects the whole text', async ({ page }) => {
  await openPage(page);
  await setText(page, TEXT, 'a.txt');
  await rightClick(page, 3);
  await item(page, 'Select all').click();
  const selection = await getSelection(page);
  expect([selection.anchor, selection.head].sort((a, b) => a - b)).toEqual([0, TEXT.length]);
});

test('the keyboard opens it at the caret, walks it, and Escape gives the text the keyboard back', async ({
  page,
}) => {
  await openPage(page);
  await setText(page, TEXT, 'a.txt');
  await typeIn(page, 'english');
  const at = TEXT.indexOf('يربي');
  await select(page, at);
  await page.keyboard.press('Shift+F10');
  await expect(menu(page)).toBeVisible();
  // Near the caret, not in a corner of the window.
  const caret = await page.evaluate(() => window.rasf.editor.caretRect());
  const box = await menu(page).boundingBox();
  expect(Math.abs((box?.y ?? 0) - (caret?.bottom ?? 0))).toBeLessThan(40);
  await expect(item(page, 'Cut')).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(item(page, 'Copy').first()).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(menu(page)).toBeHidden();
  await page.keyboard.type('X');
  expect(await getText(page)).toBe(TEXT.replace('يربي', 'Xيربي'));
});

test('in Arabic the items are named in Arabic, and the menu opens to the left of the pointer', async ({
  page,
}) => {
  await openPage(page);
  await setText(page, TEXT, 'a.txt');
  await page.evaluate(() => window.rasf.setLanguage('ar'));
  const at = TEXT.indexOf('last') + 2;
  const point = await pointAt(page, at);
  await rightClick(page, at);
  await expect(menu(page).getByRole('menuitem')).toContainText([
    'قص',
    'نسخ',
    'نسخ مع الاتجاه',
    'لصق',
    'تحديد الكل',
  ]);
  const box = await menu(page).boundingBox();
  // Its right edge is on the pointer, unless the window has no room there.
  const right = (box?.x ?? 0) + (box?.width ?? 0);
  expect(right <= point.x + 1 || (box?.x ?? 0) <= 9).toBe(true);
});

test('outside the text the menu of the system stays', async ({ page }) => {
  await openPage(page);
  await setText(page, TEXT, 'a.txt');
  await page.keyboard.press('Control+f');
  await page.locator('#find-input').click({ button: 'right' });
  await expect(menu(page)).toBeHidden();
});
