// The three switches of the strip (decision D-067): the side of
// the lines, the typing language, the digits. Each is a group of the same
// build; in a narrow window they fold into buttons. Chromium only (D-028).

import { expect, test, type Page } from '@playwright/test';
import { openPage, setText } from './support.ts';

const SWITCHES = ['direction', 'typing', 'digits'] as const;

const folded = (page: Page): Promise<string[]> =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('.seg[data-folded]')].map(
      (seg) => seg.dataset['switch'] ?? '',
    ),
  );

test('three groups of the same build: a sign, the choices, Auto second', async ({ page }) => {
  await openPage(page);
  await setText(page, '{"a": "نص"}', 'a.json');
  for (const id of SWITCHES) {
    const group = page.locator(`.seg[data-switch="${id}"]`);
    await expect(group.locator('> .seg-sign svg')).toBeVisible();
    // Typing has a fourth choice, the system's keyboard (D-099).
    await expect(group.locator(`#${id} button[role="radio"]`)).toHaveCount(id === 'typing' ? 4 : 3);
    await expect(group.locator(`#${id} button`).nth(1)).toHaveText('Auto');
    // The sign says what the group is about.
    expect(await group.locator('> .seg-sign').getAttribute('title')).toBeTruthy();
  }
  await expect(page.locator('#direction button')).toHaveText(['Left', 'Auto', 'Right']);
  await expect(page.locator('#typing button')).toHaveText(['EN', 'Auto', 'ع', 'System']);
  await expect(page.locator('#digits button')).toHaveText(['123', 'Auto', '١٢٣']);
  // One size for every choice and for every sign.
  const sizes = await page.evaluate(() => ({
    heights: [...document.querySelectorAll('.seg-items button')].map(
      (b) => b.getBoundingClientRect().height,
    ),
    signs: [...document.querySelectorAll('.seg > .seg-sign svg')].map(
      (s) => s.getBoundingClientRect().width,
    ),
    tools: [...document.querySelectorAll('#tools .tool:not([hidden]) svg')].map(
      (s) => s.getBoundingClientRect().width,
    ),
  }));
  expect(new Set(sizes.heights).size).toBe(1);
  expect(new Set(sizes.signs).size).toBe(1);
  expect(new Set(sizes.tools).size).toBe(1);
});

test('the choice made stands on a lighter ground, with no line under it', async ({ page }) => {
  await openPage(page);
  await setText(page, '{"a": "نص"}', 'a.json');
  // Away from the strip, so that nothing is under the mouse.
  await page.mouse.move(400, 300);
  for (const id of SWITCHES) {
    const look = await page.locator(`#${id}`).evaluate((group) => {
      const read = (button: Element) => {
        const own = getComputedStyle(button);
        return {
          fill: own.backgroundColor,
          colour: own.color,
          line: getComputedStyle(button, '::after').content,
          edge: own.borderBottomWidth,
        };
      };
      const chosen = group.querySelector('button[aria-checked="true"]') as Element;
      const others = [...group.querySelectorAll('button[aria-checked="false"]')];
      return { chosen: read(chosen), others: others.map(read) };
    });
    // The chosen one has a ground of its own; the others have none.
    expect(look.chosen.fill).not.toBe('rgba(0, 0, 0, 0)');
    expect(look.others.length).toBeGreaterThanOrEqual(2);
    for (const other of look.others) expect(other.fill).toBe('rgba(0, 0, 0, 0)');
    // Its text is stronger than theirs.
    expect(look.chosen.colour).not.toBe(look.others[0]?.colour);
    // No line under any of them.
    for (const button of [look.chosen, ...look.others]) {
      expect(button.line).toBe('none');
      expect(button.edge).toBe('0px');
    }
  }
});

test('in Arabic the middle choice reads تلقائي and the choices keep their places', async ({
  page,
}) => {
  await openPage(page);
  await setText(page, '{"a": "نص"}', 'a.json');
  await page.evaluate(() => window.rasf.setLanguage('ar'));
  await expect(page.locator('#direction button')).toHaveText(['يسار', 'تلقائي', 'يمين']);
  await expect(page.locator('#typing button')).toHaveText(['EN', 'تلقائي', 'ع', 'النظام']);
  await expect(page.locator('#digits button')).toHaveText(['123', 'تلقائي', '١٢٣']);
  // Left is on the left and Right on the right, whatever the interface language.
  const xs = await page
    .locator('#direction button')
    .evaluateAll((buttons) => buttons.map((b) => b.getBoundingClientRect().left));
  expect(xs[0]).toBeLessThan(xs[1] as number);
  expect(xs[1]).toBeLessThan(xs[2] as number);
  // The sign leads its group: on the right in Arabic.
  const sign = await page.locator('.seg[data-switch="direction"] > .seg-sign').boundingBox();
  expect(sign?.x).toBeGreaterThan(xs[2] as number);
});

test('a narrow window folds the switches one after the other, the direction last', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 500 });
  await openPage(page);
  await setText(page, '{"a": "نص"}', 'a.json');
  expect(await folded(page)).toEqual([]);
  const seen: string[][] = [];
  for (const width of [1280, 1000, 900, 800, 700, 620, 560, 500, 440]) {
    await page.setViewportSize({ width, height: 500 });
    await expect
      .poll(() => page.evaluate(() => document.querySelector('#strip')?.clientWidth))
      .toBe(width);
    await page.waitForTimeout(80);
    const now = await folded(page);
    seen.push(now);
    // Nothing of the strip is ever outside the window.
    const fits = await page.evaluate(() => {
      const strip = document.querySelector('#strip') as HTMLElement;
      return strip.scrollWidth <= strip.clientWidth;
    });
    expect(fits, `at ${String(width)}`).toBe(true);
  }
  // The order they fold in: the digits, then the typing language, then the direction.
  const order = ['digits', 'typing', 'direction'];
  for (const now of seen) {
    expect(now.sort()).toEqual(order.slice(0, now.length).sort());
  }
  expect(seen.at(-1)?.length).toBe(3);
  expect(seen[0]).toEqual([]);
  // Wide again: all three are back.
  await page.setViewportSize({ width: 1280, height: 500 });
  await expect.poll(() => folded(page)).toEqual([]);
});

test('a folded switch says its choice and opens a menu that explains each one', async ({
  page,
}) => {
  await page.setViewportSize({ width: 520, height: 500 });
  await openPage(page);
  await setText(page, '{"a": "نص"}', 'a.json');
  await expect.poll(async () => (await folded(page)).length).toBe(3);
  const fold = page.locator('#digits-fold');
  await expect(fold).toBeVisible();
  await expect(fold).toHaveAttribute('aria-label', /Auto/);
  await fold.click();
  const items = page.locator('.menu [role="menuitemcheckbox"]');
  await expect(items).toHaveCount(3);
  await expect(items.nth(1)).toHaveAttribute('aria-checked', 'true');
  await expect(items.nth(2).locator('.menu-hint')).toHaveText(/٠ to ٩/);
  await items.nth(2).click();
  expect(await page.evaluate(() => window.rasf.app.settings.value['typedDigits'])).toBe('arabic');
  await expect(fold).toHaveAttribute('aria-label', /١٢٣/);
  // The direction too, for the file in front.
  await page.locator('#direction-fold').click();
  await page.locator('.menu [role="menuitemcheckbox"]').nth(2).click();
  expect(await page.evaluate(() => window.rasf.editor.directionMode)).toBe('right');
  await expect(page.locator('#direction-fold')).toHaveAttribute('aria-label', /Right/);
  // Escape closes a menu and changes nothing.
  await page.locator('#typing-fold').click();
  await expect(page.locator('.menu')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.menu')).toHaveCount(0);
  expect(await page.evaluate(() => window.rasf.app.settings.value['typingLanguage'])).toBe('caret');
});
