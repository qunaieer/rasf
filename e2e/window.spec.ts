// The window: tabs, the strip with the direction switch and the
// tools, the status bar, the small menu, the command box, the find row and
// the empty window. Design: docs/design.md.

import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { getSelection, getText, openPage, platformName, select, tabNames } from './support.ts';

const shots = resolve(process.env['RASF_SCREENSHOT_DIR'] ?? 'test-results/screenshots');

/** Opens sample files, each in a tab of its own. */
async function openSamples(page: Page, ...paths: string[]): Promise<void> {
  await openPage(page);
  for (const path of paths) {
    await page.evaluate((p) => window.rasf.app.loadSample(p, true), path);
  }
}

const activeTab = (page: Page) => page.locator('#tabs .tab[aria-selected="true"] .tab-name');
const mode = (page: Page) => page.evaluate(() => window.rasf.editor.directionMode);
const docCount = (page: Page) => page.evaluate(() => window.rasf.app.docs.length);

async function shot(page: Page, browserName: string, name: string): Promise<void> {
  const dir = join(shots, platformName(browserName));
  mkdirSync(dir, { recursive: true });
  await page.screenshot({ path: join(dir, `window-${name}.png`) });
}

test.describe('the empty window', () => {
  test('shows what to do, and has nothing to save or find', async ({ page, browserName }) => {
    await openPage(page);
    await expect(page.locator('#empty')).toBeVisible();
    await expect(page.locator('#empty h1')).toHaveText('Open a file to begin');
    await expect(page).toHaveTitle('Rasf');
    await expect(page.locator('#save')).toBeDisabled();
    await expect(page.locator('#find')).toBeDisabled();
    await expect(page.locator('#tabs .tab')).toHaveCount(0);
    await shot(page, browserName, 'empty');

    await page.locator('#empty-new').click();
    await expect(page.locator('#empty')).toBeHidden();
    expect(await tabNames(page)).toEqual(['Untitled']);
    await expect(page.locator('#save')).toBeEnabled();
    // The new file has the keyboard.
    await page.keyboard.type('مرحبا');
    expect(await getText(page)).toBe('مرحبا');
  });

  test('comes back when the last file is closed', async ({ page }) => {
    await openSamples(page, 'json/content.json');
    await page.keyboard.press('Control+w');
    await expect(page.locator('#empty')).toBeVisible();
    await expect(page).toHaveTitle('Rasf');
  });
});

test.describe('tabs', () => {
  test('several files open side by side; a tab shows its file', async ({ page, browserName }) => {
    await openSamples(page, 'json/content.json', 'markdown/content.md', 'xml/content.xml');
    expect(await tabNames(page)).toEqual(['content.json', 'content.md', 'content.xml']);
    await expect(activeTab(page)).toHaveText('content.xml');
    await expect(page.locator('#status-format')).toHaveText('XML');
    await expect(page).toHaveTitle('content.xml · Rasf');
    // Each tab says its format, also to a screen reader.
    await expect(page.locator('#tabs .tab').first()).toHaveAttribute(
      'title',
      'content.json · JSON',
    );
    await shot(page, browserName, 'tabs');

    await page.locator('#tabs .tab', { hasText: 'content.json' }).click();
    await expect(activeTab(page)).toHaveText('content.json');
    await expect(page.locator('#status-format')).toHaveText('JSON');
    expect(await getText(page)).toContain('"title"');
    // Only the file in front is on screen.
    await expect(page.locator('#editor .doc:visible')).toHaveCount(1);
  });

  test('an unsaved file has a mark on its tab and in the title', async ({ page }) => {
    await openSamples(page, 'json/content.json', 'yaml/content.yaml');
    await select(page, 0);
    await page.keyboard.type('#');
    const yaml = page.locator('#tabs .tab', { hasText: 'content.yaml' });
    await expect(yaml).toHaveClass(/unsaved/);
    await expect(page).toHaveTitle(/^● content\.yaml/);
    await expect(page.locator('#status-saved')).toHaveText('Unsaved');
    // The other file is untouched.
    await page.locator('#tabs .tab', { hasText: 'content.json' }).click();
    await expect(page).toHaveTitle('content.json · Rasf');
    await expect(page.locator('#status-saved')).toHaveText('');
    await expect(yaml).toHaveClass(/unsaved/);
  });

  test('the window counts as unsaved while any file is, whichever is in front', async ({
    page,
  }) => {
    const unsaved = () => page.evaluate(() => window.rasf.host.unsaved);
    await openSamples(page, 'json/content.json', 'yaml/content.yaml');
    expect(await unsaved()).toBe(false);
    await select(page, 0);
    await page.keyboard.type('#');
    expect(await unsaved()).toBe(true);
    // The saved file comes to the front: the window still has unsaved work.
    await page.locator('#tabs .tab', { hasText: 'content.json' }).click();
    expect(await unsaved()).toBe(true);
    // Undoing the change, or closing that file without saving, settles it.
    await page.locator('#tabs .tab', { hasText: 'content.yaml' }).click();
    await page.keyboard.press('Control+z');
    expect(await unsaved()).toBe(false);
    await page.keyboard.type('#');
    await page.keyboard.press('Control+w');
    await page.locator('#dialog').getByRole('button', { name: 'Don’t save' }).click();
    expect(await unsaved()).toBe(false);
  });

  test('close with the mouse and with the keyboard', async ({ page }) => {
    await openSamples(page, 'json/content.json', 'markdown/content.md', 'xml/content.xml');
    await page.locator('#tabs .tab', { hasText: 'content.md' }).hover();
    await page.locator('#tabs .tab', { hasText: 'content.md' }).locator('.tab-close').click();
    expect(await tabNames(page)).toEqual(['content.json', 'content.xml']);
    // Ctrl+W closes the file in front; its neighbour comes forward.
    await page.keyboard.press('Control+w');
    expect(await tabNames(page)).toEqual(['content.json']);
    await expect(activeTab(page)).toHaveText('content.json');
    // The middle mouse button closes too.
    await page.locator('#tabs .tab').first().click({ button: 'middle' });
    expect(await docCount(page)).toBe(0);
  });

  test('closing a file with unsaved changes asks first', async ({ page, browserName }) => {
    await openSamples(page, 'json/content.json');
    await select(page, 0);
    await page.keyboard.type(' ');
    await page.keyboard.press('Control+w');
    const dialog = page.locator('#dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('h2')).toHaveText('“content.json” has unsaved changes.');
    await shot(page, browserName, 'close-question');
    // Escape keeps the file open.
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    expect(await docCount(page)).toBe(1);

    await page.keyboard.press('Control+w');
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    expect(await docCount(page)).toBe(1);

    await page.keyboard.press('Control+w');
    await dialog.getByRole('button', { name: 'Don’t save' }).click();
    expect(await docCount(page)).toBe(0);
  });

  test('the keyboard moves between tabs and moves a tab along the row', async ({ page }) => {
    await openSamples(page, 'json/content.json', 'markdown/content.md', 'xml/content.xml');
    await page.keyboard.press('Control+Tab');
    await expect(activeTab(page)).toHaveText('content.json');
    await page.keyboard.press('Control+Shift+Tab');
    await expect(activeTab(page)).toHaveText('content.xml');
    await page.keyboard.press('Control+Shift+PageUp');
    expect(await tabNames(page)).toEqual(['content.json', 'content.xml', 'content.md']);
    await page.keyboard.press('Control+Shift+PageDown');
    expect(await tabNames(page)).toEqual(['content.json', 'content.md', 'content.xml']);

    // In the row itself: arrows show the next file, Delete closes it.
    await page.locator('#tabs .tab[aria-selected="true"]').focus();
    await page.keyboard.press('ArrowLeft');
    await expect(activeTab(page)).toHaveText('content.md');
    await page.keyboard.press('Home');
    await expect(activeTab(page)).toHaveText('content.json');
    await page.keyboard.press('Delete');
    expect(await tabNames(page)).toEqual(['content.md', 'content.xml']);
  });

  test('a tab can be dragged to another place', async ({ page }) => {
    await openSamples(page, 'json/content.json', 'markdown/content.md', 'xml/content.xml');
    const first = await page.locator('#tabs .tab').nth(0).boundingBox();
    const last = await page.locator('#tabs .tab').nth(2).boundingBox();
    if (!first || !last) throw new Error('no tabs');
    const y = first.y + first.height / 2;
    await page.mouse.move(first.x + first.width / 2, y);
    await page.mouse.down();
    await page.mouse.move(last.x + last.width - 6, y, { steps: 12 });
    await page.mouse.up();
    expect(await tabNames(page)).toEqual(['content.md', 'content.xml', 'content.json']);
    await expect(activeTab(page)).toHaveText('content.json');
  });

  test('a new file takes the settings, not the mode of the file before it', async ({ page }) => {
    await openSamples(page, 'json/content.json');
    await page.locator('#direction [data-mode="right"]').click();
    expect(await mode(page)).toBe('right');
    await page.keyboard.press('Control+n');
    expect(await tabNames(page)).toEqual(['content.json', 'Untitled']);
    expect(await mode(page)).toBe('auto');
    await page.locator('#tabs .tab', { hasText: 'content.json' }).click();
    expect(await mode(page)).toBe('right');
  });
});

test.describe('the strip', () => {
  test('the direction switch is always Left, Auto, Right from the left', async ({ page }) => {
    for (const lang of ['en', 'ar']) {
      await openPage(page, 'json/content.json');
      if (lang === 'ar') await page.evaluate(() => window.rasf.setLanguage('ar'));
      const xs = await page
        .locator('#direction button')
        .evaluateAll((buttons) =>
          buttons.map((b) => [b.getAttribute('data-mode'), b.getBoundingClientRect().left]),
        );
      expect(xs.map(([m]) => m)).toEqual(['left', 'auto', 'right']);
      expect(Number(xs[0]?.[1])).toBeLessThan(Number(xs[1]?.[1]));
      expect(Number(xs[1]?.[1])).toBeLessThan(Number(xs[2]?.[1]));
    }
    await expect(page.locator('#direction [data-mode="auto"]')).toHaveText('تلقائي');
    await page.locator('#direction [data-mode="left"]').click();
    expect(await mode(page)).toBe('left');
    await expect(page.locator('#direction [data-mode="left"]')).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await expect(page.locator('#status-mode')).toHaveText('يسار');
  });

  test('the “…” button opens a small menu', async ({ page, browserName }) => {
    await openSamples(page, 'bytes/utf8-direction-controls.txt');
    await page.locator('#more').click();
    const menu = page.getByRole('menu');
    await expect(menu).toBeVisible();
    await expect(menu.getByRole('menuitem')).toHaveText([
      /^New file/,
      /^Save as…/,
      /^Close tab/,
      /^Reopen with encoding/,
      /^Convert encoding/,
      /^Line endings/,
      /^Write the direction of this text into the file/,
      /^Copy with direction/,
      /^Keyboard shortcuts/,
      /^Help/,
      /^About Rasf/,
      /^All actions…/,
    ]);
    await shot(page, browserName, 'menu');
    // The keyboard walks the menu; Escape closes it and gives the button back the focus.
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await expect(page.locator('#more')).toBeFocused();

    // Hidden direction marks: on and off from the menu, on screen only.
    const before = await page.evaluate(() => Array.from(window.rasf.editor.toBytes()));
    await page.locator('#more').click();
    await menu.getByRole('menuitemcheckbox', { name: 'Show invisible characters' }).click();
    await expect(page.locator('.rasf-direction-mark').first()).toBeVisible();
    expect(await page.evaluate(() => Array.from(window.rasf.editor.toBytes()))).toEqual(before);
    await page.locator('#more').click();
    await expect(menu.getByRole('menuitemcheckbox')).toHaveAttribute('aria-checked', 'true');
    await menu.getByRole('menuitem', { name: /^Line endings/ }).click();
    await expect(page.locator('#command-list [data-command="endings.CRLF"]')).toBeVisible();
  });

  test('the tools open, save and find; Settings opens beside the file', async ({ page }) => {
    await openSamples(page, 'json/content.json');
    await expect(page.locator('#open')).toHaveAttribute('title', 'Open (Ctrl+O)');
    await expect(page.locator('#save')).toHaveAttribute('aria-label', 'Save');
    await page.locator('#settings').click();
    await expect(page.locator('#sheet')).toBeVisible();
    await expect(page.locator('#editor')).toBeVisible();
    await expect(page.locator('#settings')).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('Escape');
    await expect(page.locator('#sheet')).toBeHidden();
    await expect(page.locator('#editor')).toBeVisible();
    await page.locator('#find').click();
    await expect(page.locator('#findbar')).toBeVisible();
    await expect(page.locator('#find-input')).toBeFocused();
  });
});

test.describe('the status bar', () => {
  test('says the format, the encoding, the line endings and where the caret is', async ({
    page,
  }) => {
    await openSamples(page, 'bytes/utf8-bom-crlf.txt');
    await expect(page.locator('#status-format')).toHaveText('Plain text');
    await expect(page.locator('#status-encoding')).toHaveText('UTF-8 with BOM');
    await expect(page.locator('#status-endings')).toHaveText('CRLF');
    await expect(page.locator('#status-mode')).toHaveText('Auto');
    await expect(page.locator('#status-position')).toHaveText('Ln 1, Col 1');
    await select(page, 0);
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('End');
    await expect(page.locator('#status-position')).toHaveText(/^Ln 2, Col \d+$/);
    // The encoding and the line endings open their actions.
    await page.locator('#status-encoding').click();
    await expect(page.locator('#command-list [role="option"]').first()).toHaveText(
      /^Reopen as UTF-8/,
    );
    await page.keyboard.press('Escape');
    await page.locator('#status-endings').click();
    await expect(page.locator('#command-list [role="option"]')).toHaveText([
      'Line endings: change to LF',
      'Line endings: change to CRLF',
      'Line endings: change to CR',
    ]);
  });

  test('says when the file holds invisible characters, and opens their list', async ({ page }) => {
    await openSamples(page, 'json/content.json');
    await expect(page.locator('#status-format')).toHaveText('JSON');
    await expect(page.locator('#status-marks')).toBeHidden();
    await page.evaluate(() =>
      window.rasf.app.loadSample('bytes/utf8-direction-controls.txt', true),
    );
    // The note is there while the markers are hidden; some of these can mislead.
    const note = page.locator('#status-marks');
    await expect(note).toHaveText(/^Invisible characters: \d+, \d+ to check$/);
    await expect(page.locator('.rasf-invisible')).toHaveCount(0);
    await note.click();
    await expect(page.locator('#inspector')).toBeVisible();
    await expect(note).toHaveAttribute('aria-expanded', 'true');
    await note.click();
    await expect(page.locator('#inspector')).toBeHidden();
  });

  test('shows the language typing gives: the word at the caret, else the last letter typed (D-098)', async ({
    page,
  }) => {
    await openSamples(page, 'extra/letters.txt');
    const sign = page.locator('#status-keyboard');
    // The caret at an Arabic word: Arabic is typed there.
    await select(page, 0);
    await expect(sign).toHaveText('ع');
    await expect(sign).toHaveAttribute('aria-label', 'Typing gives Arabic');
    // An empty line, and no letter typed yet: nothing is known.
    await page.keyboard.press('Control+End');
    await page.keyboard.press('Enter');
    await expect(sign).toBeHidden();
    await page.keyboard.type('a');
    await expect(sign).toHaveText('EN');
    // A space or a digit says nothing new: the last letter typed stands.
    await page.keyboard.type(' 5');
    await expect(sign).toHaveText('EN');
  });
});

test.describe('the command box', () => {
  test('lists every action and finds one from a few letters, in either language', async ({
    page,
    browserName,
  }) => {
    await openSamples(page, 'json/content.json');
    await page.keyboard.press('Control+Shift+p');
    const box = page.locator('#command-box');
    await expect(box).toBeVisible();
    await expect(page.locator('#command-input')).toBeFocused();
    await expect(box.locator('.box-group').first()).toHaveText('File');
    await shot(page, browserName, 'command-box');

    await page.keyboard.type('حفظ باسم');
    await expect(box.locator('[role="option"]')).toHaveText([/^Save as…/]);
    await page.locator('#command-input').fill('dir right');
    await expect(box.locator('[role="option"]')).toHaveText([/^Direction: Right/]);
    await page.keyboard.press('Enter');
    await expect(box).toBeHidden();
    expect(await mode(page)).toBe('right');
    // The keyboard is back in the file.
    await page.keyboard.type('x');
    expect(await getText(page)).toMatch(/^x\{/);
  });

  test('Escape closes it and changes nothing', async ({ page }) => {
    await openSamples(page, 'json/content.json');
    await select(page, 3);
    await page.keyboard.press('Control+Shift+p');
    await page.keyboard.type('zzzz');
    await expect(page.locator('#command-list .box-none')).toHaveText('Nothing matches');
    await page.keyboard.press('Escape');
    await expect(page.locator('#command-box')).toBeHidden();
    expect(await getSelection(page)).toEqual({ anchor: 3, head: 3 });
    expect(await mode(page)).toBe('auto');
  });
});

test.describe('the find row', () => {
  test('finds text, Arabic or English, and steps through the matches', async ({
    page,
    browserName,
  }) => {
    await openPage(page);
    await page.evaluate(() => {
      const text = '{\n  "a": "النظام جاهز",\n  "b": "System النظام",\n  "c": "system"\n}';
      window.rasf.editor.load(new TextEncoder().encode(text), 'a.json');
      window.rasf.editor.focus();
    });
    const text = await getText(page);
    await page.keyboard.press('Control+f');
    await expect(page.locator('#find-input')).toBeFocused();
    await page.keyboard.type('النظام');
    await expect(page.locator('#find-count')).toHaveText('1 of 2');
    await expect(page.locator('.rasf-mark').first()).toBeVisible();
    const first = text.indexOf('النظام');
    expect(await getSelection(page)).toEqual({ anchor: first, head: first + 6 });
    await shot(page, browserName, 'find');

    await page.keyboard.press('Enter');
    await expect(page.locator('#find-count')).toHaveText('2 of 2');
    const second = text.indexOf('النظام', first + 1);
    expect((await getSelection(page)).anchor).toBe(second);
    await page.keyboard.press('Enter');
    await expect(page.locator('#find-count')).toHaveText('1 of 2');
    await page.keyboard.press('Shift+Enter');
    await expect(page.locator('#find-count')).toHaveText('2 of 2');

    // Upper and lower case alike. The search starts from the caret.
    await page.evaluate(() => window.rasf.editor.select(0));
    await page.locator('#find-input').fill('SYSTEM');
    await expect(page.locator('#find-count')).toHaveText('1 of 2');
    await page.locator('#find-input').fill('nothing here');
    await expect(page.locator('#find-count')).toHaveText('No matches');

    // Escape closes the row, clears the marks and returns to the file. Nothing in the file changed.
    await page.keyboard.press('Escape');
    await expect(page.locator('#findbar')).toBeHidden();
    await expect(page.locator('.rasf-mark')).toHaveCount(0);
    expect(await getText(page)).toBe(text);
    await page.keyboard.type('!');
    expect(await getText(page)).not.toBe(text);
  });

  test('F3 goes to the next match, and the count follows edits', async ({ page }) => {
    await openPage(page);
    await page.evaluate(() => {
      window.rasf.editor.load(new TextEncoder().encode('one two one two one'), 'a.txt');
      window.rasf.editor.focus();
    });
    await page.keyboard.press('Control+f');
    await page.keyboard.type('one');
    await expect(page.locator('#find-count')).toHaveText('1 of 3');
    await page.keyboard.press('F3');
    await expect(page.locator('#find-count')).toHaveText('2 of 3');
    await page.keyboard.press('Shift+F3');
    await expect(page.locator('#find-count')).toHaveText('1 of 3');
    await page.evaluate(() => {
      window.rasf.editor.select(0, 3);
      window.rasf.editor.insert('x');
    });
    await expect(page.locator('#find-count')).toHaveText('1 of 2');
  });
});

test.describe('the whole window', () => {
  test('in Arabic everything is mirrored except the file and the direction switch', async ({
    page,
    browserName,
  }) => {
    await openPage(page, 'json/content.json');
    await page.evaluate(() => window.rasf.setLanguage('ar'));
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    const box = (selector: string) =>
      page.locator(selector).evaluate((el) => {
        const r = el.getBoundingClientRect();
        return { left: r.left, right: r.right };
      });
    const width = page.viewportSize()?.width ?? 0;
    // The icon is in the leading corner: the right. The tools are towards the left.
    expect((await box('.brand')).right).toBeGreaterThan(width - 4);
    expect((await box('#tools')).left).toBeLessThan((await box('#tabs')).left);
    // The status bar: format on the right, position on the left.
    expect((await box('#status-format')).left).toBeGreaterThan(
      (await box('#status-position')).left,
    );
    await expect(page.locator('#status-position')).toHaveText('السطر 1، العمود 1');
    await expect(page.locator('#open')).toHaveAttribute('aria-label', 'فتح');
    // The file keeps its own rules.
    const direction = await page.evaluate(() => {
      const content = document.querySelector('.cm-content');
      return content ? getComputedStyle(content).direction : '';
    });
    expect(direction).toBe('ltr');
    await shot(page, browserName, 'arabic');
  });

  test('is drawn in the colours of the theme, light and dark', async ({ page, browserName }) => {
    await openPage(page, 'json/content.json');
    await page.evaluate(() => window.rasf.setTheme('dark'));
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    const colours = await page.evaluate(() => {
      const theme = window.rasf.editor.theme;
      const rgb = (hex: string): string => {
        const n = parseInt(hex.slice(1), 16);
        return `rgb(${n >> 16}, ${(n >> 8) & 255}, ${n & 255})`;
      };
      return {
        strip: getComputedStyle(document.querySelector('#strip') as Element).backgroundColor,
        status: getComputedStyle(document.querySelector('#status') as Element).backgroundColor,
        wanted: rgb(theme.editor.background),
        file: getComputedStyle(document.querySelector('.cm-editor') as Element).backgroundColor,
      };
    });
    expect(colours.file).toBe(colours.wanted);
    expect(colours.strip).toBe(colours.status);
    expect(colours.strip).not.toBe(colours.file);
    await shot(page, browserName, 'dark');
  });

  test('still works in a small window, as at 200% zoom', async ({ page, browserName }) => {
    await page.setViewportSize({ width: 550, height: 400 });
    await openSamples(page, 'json/content.json', 'markdown/content.md', 'xml/content.xml');
    const fits = await page.evaluate(() => ({
      page: document.documentElement.scrollWidth <= window.innerWidth,
      parts: [
        '#open',
        '#save',
        '#find',
        '#settings',
        '#more',
        // The switch of the direction, as three choices or folded into one button.
        '.seg[data-switch="direction"]',
        '#status-position',
      ].map((selector) => {
        const r = (document.querySelector(selector) as Element).getBoundingClientRect();
        return r.left >= 0 && r.right <= window.innerWidth && r.width > 0;
      }),
    }));
    expect(fits.page).toBe(true);
    expect(fits.parts).toEqual([true, true, true, true, true, true, true]);
    // The file in front keeps its tab.
    await expect(page.locator('#tabs .tab[aria-selected="true"]')).toBeVisible();
    await page.keyboard.press('Control+Shift+p');
    await expect(page.locator('#command-box')).toBeVisible();
    await shot(page, browserName, 'small');
  });
});
