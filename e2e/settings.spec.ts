// Settings (decisions D-036 and D-073): a window in
// the middle of the app, its sections listed on the side, a live example
// beside the options; every setting applies at once, to the window, to every
// open file and to the example; the settings are kept as one plain text.
// Help and About are two of its sections, and the first start asks for the
// language of the window (decision D-074).

import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { installFakeHost } from './fake-desktop-host.ts';
import { getText, openPage, platformName, select } from './support.ts';

const shots = resolve(process.env['RASF_SCREENSHOT_DIR'] ?? 'test-results/screenshots');

async function shot(page: Page, browserName: string, name: string): Promise<void> {
  const dir = join(shots, platformName(browserName));
  mkdirSync(dir, { recursive: true });
  await page.screenshot({ path: join(dir, `settings-${name}.png`) });
}

/** Opens a sample file and then the settings page, on one of its sections. */
async function openSettings(page: Page, section = 'look', fixture = 'json/content.json') {
  await openPage(page, fixture);
  await page.keyboard.press('Control+Comma');
  await expect(page.locator('#settings-page')).toBeVisible();
  if (section !== 'look') await page.locator(`#set-section-${section}`).click();
}

const setting = (page: Page, key: string) =>
  page.evaluate((k) => window.rasf.app.settings.value[k], key);
const fonts = (page: Page) => page.evaluate(() => window.rasf.editor.fonts);
const radio = (page: Page, group: string, name: string | RegExp) =>
  page.locator(`#set-${group}`).getByRole('radio', { name });

test.describe('the settings page', () => {
  test('opens as a window in the middle, with its sections on the side', async ({
    page,
    browserName,
  }) => {
    await openSettings(page);
    // In the middle of the app, over the file.
    const view = page.viewportSize();
    const box = await page.locator('#settings-page').boundingBox();
    if (!view || !box) throw new Error('not drawn');
    expect(Math.abs(box.x + box.width / 2 - view.width / 2)).toBeLessThan(2);
    expect(Math.abs(box.y + box.height / 2 - view.height / 2)).toBeLessThan(2);
    expect(box.width).toBeLessThan(view.width);
    await expect(page.locator('#settings-page')).toHaveAttribute('role', 'dialog');
    await expect(page.locator('#settings-page')).toHaveAttribute('aria-modal', 'true');
    await expect(page.locator('#settings-page h1')).toHaveText('Settings');
    await expect(page.locator('#settings-page')).toBeFocused();
    // The list of sections is on the side: its entries are one under the other.
    await expect(page.locator('.section-link')).toHaveText([
      'Look',
      'Text',
      'Direction',
      'Editing',
      'Language',
      'Help',
      'About Rasf',
    ]);
    const links = await page
      .locator('.section-link')
      .evaluateAll((items) => items.map((item) => item.getBoundingClientRect()));
    expect(new Set(links.map((rect) => Math.round(rect.left))).size).toBe(1);
    expect(links[1]?.top).toBeGreaterThan(links[0]?.bottom ?? 0);
    await expect(page.locator('#set-section-look')).toHaveAttribute('aria-current', 'true');
    await expect(page.locator('#settings-section-title')).toHaveText('Look');
    await expect(page.locator('.settings-section:visible')).toHaveCount(1);
    await shot(page, browserName, 'look');

    // Corners are rounded a little, never into pills.
    const radius = await page
      .locator('#set-themeScheme .chip')
      .first()
      .evaluate((chip) => parseFloat(getComputedStyle(chip).borderRadius));
    expect(radius).toBeGreaterThan(2);
    expect(radius).toBeLessThanOrEqual(8);

    // The Tab key stays inside the window.
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press('Tab');
      expect(
        await page.evaluate(
          () => document.querySelector('#settings-page')?.contains(document.activeElement) ?? false,
        ),
      ).toBe(true);
    }

    // Escape closes it and goes back to the file.
    await page.locator('#set-section-text').click();
    await page.keyboard.press('Escape');
    await expect(page.locator('#sheet')).toBeHidden();
    await expect(page.locator('#editor .cm-content')).toBeFocused();
    // It remembers its section; a press beside the window closes it too.
    await page.locator('#settings').click();
    await expect(page.locator('#set-section-text')).toHaveAttribute('aria-current', 'true');
    await page.mouse.click(8, (view.height ?? 0) / 2);
    await expect(page.locator('#sheet')).toBeHidden();
    // And the button on it.
    await page.locator('#settings').click();
    await page.locator('#settings-page-close').click();
    await expect(page.locator('#sheet')).toBeHidden();
    await expect(page.locator('#settings')).toHaveAttribute('aria-pressed', 'false');
  });

  test('a live example beside the options follows every choice', async ({ page, browserName }) => {
    await openSettings(page);
    const example = page.locator('#set-preview');
    await expect(page.locator('#set-live')).toBeVisible();
    await expect(example.locator('.cm-content')).toBeVisible();
    // Beside the options, not under them.
    const panes = await page.locator('.settings-panes').boundingBox();
    const live = await page.locator('#set-live').boundingBox();
    if (!panes || !live) throw new Error('not drawn');
    expect(live.x).toBeGreaterThanOrEqual(panes.x + panes.width - 1);
    expect(Math.abs(live.y - panes.y)).toBeLessThan(2);
    // It is a real file, of a kind one chooses.
    await expect(page.locator('#set-sample [role="radio"]')).toHaveText([
      'JSON',
      'XML',
      'Markdown',
      'Text',
    ]);
    await expect(example.locator('.jt-key').first()).toBeVisible();
    const colour = (selector: string) =>
      example
        .locator(selector)
        .first()
        .evaluate((el) => getComputedStyle(el).color);
    const background = () =>
      example.locator('.cm-editor').evaluate((el) => getComputedStyle(el).backgroundColor);

    // The theme, light or dark, and more contrast: seen at once.
    const light = await background();
    await radio(page, 'themeScheme', 'Dark').click();
    await expect.poll(background).not.toBe(light);
    await radio(page, 'themeScheme', 'Light').click();
    await radio(page, 'themeFamily', 'Diriyah').click();
    await expect.poll(background).not.toBe(light);
    await radio(page, 'themeFamily', 'Rasf').click();
    const comment = async (): Promise<string> => {
      await page.locator('#set-sample [data-value="xml"]').click();
      return colour('.jt-comment');
    };
    const quiet = await comment();
    await page.locator('#set-moreContrast').click();
    await expect.poll(comment).not.toBe(quiet);
    await page.locator('#set-moreContrast').click();

    // A font and its size.
    await page.locator('#set-section-text').click();
    const size = () =>
      example
        .locator('.cm-line')
        .first()
        .evaluate((line) => getComputedStyle(line).fontSize);
    const before = await size();
    await page.getByRole('button', { name: 'Latin font: Size: Larger' }).click();
    await expect.poll(size).not.toBe(before);
    // The open file follows too, behind the window.
    expect(
      await page
        .locator('#editor .cm-line')
        .first()
        .evaluate((line) => getComputedStyle(line).fontSize),
    ).toBe(await size());

    // Direction: the example becomes plain text, and its lines move with the choice.
    await page.locator('#set-section-direction').click();
    await expect(page.locator('#set-sample [data-value="text"]')).toHaveAttribute(
      'aria-checked',
      'true',
    );
    const lineStart = () =>
      example
        .locator('.cm-line')
        .nth(1)
        .evaluate((line) => getComputedStyle(line).textAlign + getComputedStyle(line).direction);
    const auto = await lineStart();
    await radio(page, 'directionMode', 'Right').click();
    await expect.poll(lineStart).not.toBe(auto);
    await radio(page, 'directionMode', 'Auto').click();
    // The invisible characters of the example show when asked.
    await expect(example.locator('.rasf-invisible')).toHaveCount(0);
    await page.locator('#set-showInvisibles').click();
    await expect(example.locator('.rasf-invisible').first()).toBeVisible();
    await shot(page, browserName, 'direction');

    // It can be typed in, to try the settings of typing.
    await page.locator('#set-section-editing').click();
    await example.locator('.cm-content').click();
    await page.keyboard.type('x');
    await expect(example.locator('.cm-content')).toContainText('x');
    // And the file behind the window was not touched.
    expect(await page.evaluate(() => window.rasf.editor.status.unsaved)).toBe(false);

    // Markdown: its source, and the document drawn under it in the chosen look.
    await page.locator('#set-section-look').click();
    await page.locator('#set-sample [data-value="markdown"]').click();
    await expect(page.locator('#set-drawn .preview-page h1')).toBeVisible();
    await radio(page, 'previewLook', 'One colour').click();
    await expect(page.locator('html')).toHaveAttribute('data-preview-look', 'plain');

    // The sections that are not settings have no example.
    await page.locator('#set-section-language').click();
    await expect(page.locator('#set-live')).toBeHidden();
  });

  test('with no file open, the example is there all the same', async ({ page }) => {
    await openPage(page);
    await page.keyboard.press('Control+KeyW');
    await page.keyboard.press('Control+Comma');
    await page.locator('#set-section-text').click();
    await expect(page.locator('#set-preview .cm-content')).toBeVisible();
    await expect(page.locator('#empty')).toBeVisible();
  });

  test('a theme applies at once to the window and to the open file', async ({ page }) => {
    await openSettings(page);
    // Five families, each a small picture of its colours; then light, dark or as the system.
    await expect(page.locator('#set-themeFamily [role="radio"]')).toHaveText([
      'Rasf',
      'Paper',
      'Khuzama',
      'Sadu',
      'Diriyah',
    ]);
    await expect(page.locator('#set-themeFamily .theme-mini')).toHaveCount(5);
    await expect(radio(page, 'themeFamily', 'Rasf')).toHaveAttribute('aria-checked', 'true');
    await expect(radio(page, 'themeScheme', 'As the system')).toHaveAttribute(
      'aria-checked',
      'true',
    );

    await radio(page, 'themeFamily', 'Sadu').click();
    expect(await page.evaluate(() => window.rasf.editor.theme.id)).toBe('sadu-light');
    await expect(page.locator('html')).toHaveAttribute('data-family', 'sadu');
    await radio(page, 'themeScheme', 'Dark').click();
    expect(await page.evaluate(() => window.rasf.editor.theme.id)).toBe('sadu-dark');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    expect(await setting(page, 'themeScheme')).toBe('dark');
    // A tile shows its family in the scheme now in use.
    const tile = (name: string) =>
      radio(page, 'themeFamily', name)
        .locator('.theme-mini')
        .evaluate((mini) => getComputedStyle(mini).backgroundColor);
    const dark = await tile('Paper');

    // Following the system again keeps the family and takes the system's light or dark.
    await radio(page, 'themeScheme', 'As the system').click();
    expect(await page.evaluate(() => window.rasf.editor.theme.id)).toBe('sadu-light');
    expect(await tile('Paper')).not.toBe(dark);
    await page.evaluate(() => window.rasf.setTheme('dark'));
    expect(await page.evaluate(() => window.rasf.editor.theme.id)).toBe('sadu-dark');
    await expect(radio(page, 'themeScheme', 'As the system')).toHaveAttribute(
      'aria-checked',
      'true',
    );

    // The arrow keys walk the families.
    await radio(page, 'themeFamily', 'Sadu').focus();
    await page.keyboard.press('ArrowLeft');
    expect(await page.evaluate(() => window.rasf.editor.theme.id)).toBe('khuzama-dark');
    await expect(radio(page, 'themeFamily', 'Khuzama')).toBeFocused();
  });

  test('the colours of the text are in Look: a swatch for each kind opens its palette', async ({
    page,
    browserName,
  }) => {
    await openSettings(page);
    await expect(page.locator('#set-colours h3')).toContainText('Colours of the text');
    await expect(page.locator('.colour-row')).toHaveCount(8);
    await expect(page.locator('#set-colours-reset')).toBeDisabled();
    // One swatch a row; no palette is open until a swatch is pressed.
    await expect(page.locator('.colour-swatch')).toHaveCount(8);
    await expect(page.locator('.colour-palette:visible')).toHaveCount(0);
    const drawn = (selector: string) =>
      page
        .locator(`#editor .cm-content ${selector}`)
        .first()
        .evaluate((element) => getComputedStyle(element).color);
    const designed = await drawn('.jt-key');
    const open = (role: string) => page.locator(`#set-colour-${role}-swatch`).click();

    // The first colour of a palette is the theme's own, and is the one chosen.
    await open('key');
    await expect(page.locator('#set-colour-key-swatch')).toHaveAttribute('aria-expanded', 'true');
    const keys = page.locator('#set-colour-key [role="radio"]');
    await expect(keys.first()).toBeVisible();
    await expect(keys.first()).toHaveAttribute('aria-checked', 'true');
    await expect(keys.first()).toHaveAccessibleName('The theme’s colour');
    // Pick the colour the theme uses for numbers: the keys of the file change at once.
    await page
      .locator('#set-colour-key')
      .getByRole('radio', { name: 'The colour of: Numbers' })
      .click();
    const numbers = await drawn('.jt-number');
    expect(await drawn('.jt-key')).toBe(numbers);
    await expect(page.locator('.colour-row[data-role="key"] .colour-sample')).toHaveCSS(
      'color',
      numbers,
    );
    await expect(page.locator('#set-colour-key-swatch')).toHaveCSS('background-color', numbers);
    await expect(page.locator('#set-colours-reset')).toBeEnabled();
    await shot(page, browserName, 'colours');
    // Escape closes the palette, not the window.
    await page.keyboard.press('Escape');
    await expect(page.locator('.colour-palette:visible')).toHaveCount(0);
    await expect(page.locator('#settings-page')).toBeVisible();
    await expect(page.locator('#set-colour-key-swatch')).toBeFocused();

    // Any other colour, through the system's colour picker. One palette at a time.
    await open('string');
    await page.locator('#set-colour-string-own').fill('#0a7d4f');
    expect(await drawn('.rasf-content .jt-string')).toBe('rgb(10, 125, 79)');
    await expect(page.locator('.colour-row[data-role="string"] .colour-own')).toHaveClass(/on/);
    // A colour that is hard to read says so, and is still the user's choice.
    await open('comment');
    await expect(page.locator('.colour-palette:visible')).toHaveCount(1);
    await page.locator('#set-colour-comment-own').fill('#e8eef8');
    await expect(page.locator('.colour-row[data-role="comment"] .colour-low')).toBeVisible();
    expect(await setting(page, 'tokenColours')).toEqual({
      'rasf-light': { key: '#b45309', string: '#0a7d4f', comment: '#e8eef8' },
    });

    // The dark version of the theme has its own colours, untouched.
    await radio(page, 'themeScheme', 'Dark').click();
    await expect(keys.first()).toHaveAttribute('aria-checked', 'true');
    await expect(page.locator('#set-colours-reset')).toBeDisabled();

    // Back on the light one: there they are; one click gives the theme's colours back.
    await radio(page, 'themeScheme', 'Light').click();
    expect(await drawn('.jt-key')).toBe(numbers);
    await page.locator('#set-colours-reset').click();
    expect(await drawn('.jt-key')).toBe(designed);
    expect(await setting(page, 'tokenColours')).toEqual({});
    // The arrow keys move along the colours of an open palette.
    await open('key');
    await expect(keys.first()).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await expect(keys.nth(1)).toHaveAttribute('aria-checked', 'true');
    await expect(keys.nth(1)).toBeFocused();
  });

  test('in a narrow window it fills the window, its sections in a row on top', async ({ page }) => {
    await page.setViewportSize({ width: 620, height: 700 });
    await openSettings(page);
    const body = await page.locator('.body-row').boundingBox();
    const sheet = await page.locator('#sheet').boundingBox();
    if (!body || !sheet) throw new Error('not drawn');
    expect(Math.abs(sheet.width - body.width)).toBeLessThan(2);
    await expect(page.locator('#set-themeFamily [role="radio"]')).toHaveCount(5);
    // No room for the example; the sections are side by side.
    await expect(page.locator('#set-live')).toBeHidden();
    const tops = await page
      .locator('.section-link')
      .evaluateAll((items) => items.map((item) => Math.round(item.getBoundingClientRect().top)));
    expect(new Set(tops).size).toBe(1);
    await page.locator('#settings-page-close').click();
    await expect(page.locator('#editor .cm-content')).toBeVisible();
  });

  test('fonts and sizes change the open file and the preview', async ({ page }) => {
    await openSettings(page, 'text');
    await expect(radio(page, 'arabicFont', 'IBM Plex Sans Arabic')).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await radio(page, 'arabicFont', 'Noto Naskh Arabic').click();
    await radio(page, 'latinFont', 'JetBrains Mono').click();
    let now = await fonts(page);
    expect(now.arabic.family).toBe('Noto Naskh Arabic');
    expect(now.latin.family).toBe('JetBrains Mono');
    // Fonts we ship come with their files.
    expect(now.arabic.sources?.length).toBeGreaterThan(0);
    expect(now.latin.sources?.length).toBeGreaterThan(0);

    const arabicSize = page.getByRole('group', { name: 'Arabic font: Size' });
    await arabicSize.getByRole('button', { name: /Larger/ }).click();
    await arabicSize.getByRole('button', { name: /Larger/ }).click();
    await expect(page.locator('#set-arabicSize')).toHaveText('18');
    await page
      .getByRole('group', { name: 'Latin font: Size' })
      .getByRole('button', { name: /Smaller/ })
      .click();
    now = await fonts(page);
    expect([now.arabic.size, now.latin.size]).toEqual([18, 14]);

    // The example is a real editor and follows.
    const previewFont = await page
      .locator('#set-preview .cm-scroller')
      .evaluate((el) => [getComputedStyle(el).fontFamily, getComputedStyle(el).fontSize]);
    expect(previewFont[0]).toContain('JetBrains Mono');
    expect(previewFont[1]).toBe('14px');

    // A font is a card written in its own face.
    const face = await radio(page, 'latinFont', 'JetBrains Mono')
      .locator('b')
      .evaluate((sample) => getComputedStyle(sample).fontFamily);
    expect(face).toContain('JetBrains Mono');
  });

  test('a font on this device can be named under the cards (D-092)', async ({ page }) => {
    await openSettings(page, 'text');
    const own = page.locator('#set-latinFont-own');
    await expect(own).toHaveValue('');
    await own.fill('Courier New');
    await own.press('Enter');
    expect(await setting(page, 'latinFont')).toBe('Courier New');
    expect((await fonts(page)).latin.family).toBe('Courier New');
    // No card is chosen, and the field says whether the device has the font.
    await expect(page.locator('#set-latinFont [aria-checked="true"]')).toHaveCount(0);
    await expect(page.locator('#set-latinFont-own-status')).toHaveText('Installed on this device');

    const arabic = page.locator('#set-arabicFont-own');
    await arabic.fill('No Such Font Here');
    await arabic.press('Enter');
    expect(await setting(page, 'arabicFont')).toBe('No Such Font Here');
    await expect(page.locator('#set-arabicFont-own-status')).toHaveText(
      'Not on this device: a fallback font is used',
    );

    // A card again: the field empties.
    await radio(page, 'latinFont', 'JetBrains Mono').click();
    await expect(own).toHaveValue('');
    expect(await setting(page, 'latinFont')).toBe('JetBrains Mono');
  });

  test("the device's fonts are a list to choose from; the Arabic one has only Arabic fonts (D-094)", async ({
    page,
  }) => {
    await installFakeHost(page, {
      systemFonts: [
        { family: 'Arial', arabic: true },
        { family: 'Courier New', arabic: false },
        { family: 'Tahoma', arabic: true },
      ],
    });
    await openSettings(page, 'text');
    const arabic = page.locator('#set-arabicFont-own');
    const arabicList = page.locator('#set-arabicFont-own-list');
    await arabic.click();
    await expect(arabicList).toBeVisible();
    await expect(arabicList.locator('[role="option"] span')).toHaveText(['Arial', 'Tahoma']);
    // Each font is written in its own face.
    const face = await arabicList
      .locator('[role="option"] b')
      .first()
      .evaluate((sample) => sample.style.fontFamily);
    expect(face).toContain('Arial');
    // Typing narrows the list; the keys choose.
    await arabic.fill('tah');
    await expect(arabicList.locator('[role="option"]')).toHaveCount(1);
    await arabic.press('ArrowDown');
    await arabic.press('Enter');
    expect(await setting(page, 'arabicFont')).toBe('Tahoma');
    await expect(arabicList).toBeHidden();

    // The Latin list has every font; Escape closes the list, not Settings.
    const latin = page.locator('#set-latinFont-own');
    await latin.click();
    const latinList = page.locator('#set-latinFont-own-list');
    await expect(latinList.locator('[role="option"]')).toHaveCount(3);
    await latin.press('Escape');
    await expect(latinList).toBeHidden();
    await expect(page.locator('#settings-page')).toBeVisible();
    // A click on a font chooses it.
    await latin.click();
    await latinList.getByText('Courier New').click();
    expect(await setting(page, 'latinFont')).toBe('Courier New');
  });

  test('a size stops at its limits', async ({ page }) => {
    await openSettings(page, 'text');
    await page.evaluate(() => window.rasf.app.settings.set({ latinSize: 36 }));
    const group = page.getByRole('group', { name: 'Latin font: Size' });
    await expect(group.getByRole('button', { name: /Larger/ })).toBeDisabled();
    await expect(group.getByRole('button', { name: /Smaller/ })).toBeEnabled();
    await expect(page.locator('#set-latinSize')).toHaveText('36');
  });

  test('line height and wrapping apply at once', async ({ page }) => {
    await openSettings(page, 'text', 'extra/long-line.txt');
    const scroller = () =>
      page.evaluate(() => {
        const element = document.querySelector('#editor .cm-scroller') as Element;
        const style = getComputedStyle(element);
        return parseFloat(style.lineHeight) / parseFloat(style.fontSize);
      });
    expect(await scroller()).toBeCloseTo(1.85, 2);
    const lineHeight = page.getByRole('group', { name: 'Line height' });
    await lineHeight.getByRole('button', { name: /Larger/ }).click();
    await lineHeight.getByRole('button', { name: /Larger/ }).click();
    await expect(page.locator('#set-lineHeight')).toHaveText('1.95');
    expect(await scroller()).toBeCloseTo(1.95, 2);

    await expect(page.locator('#editor .cm-content')).toHaveClass(/cm-lineWrapping/);
    await page.locator('#set-wrapLines').click();
    await expect(page.locator('#editor .cm-content')).not.toHaveClass(/cm-lineWrapping/);
    // The file itself never changes for a setting.
    expect(await page.evaluate(() => window.rasf.editor.status.unsaved)).toBe(false);
  });

  test('the direction settings: new files, hidden marks', async ({ page }) => {
    await openSettings(page, 'direction', 'bytes/utf8-direction-controls.txt');
    await radio(page, 'directionMode', 'Right').click();
    // The file that is open keeps its own mode; a new file starts in the new one.
    expect(await page.evaluate(() => window.rasf.editor.directionMode)).toBe('auto');
    await page.locator('#set-showInvisibles').click();
    // The option for Markdown list items is gone (decision D-064).
    await expect(page.locator('#set-separateListItems')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(page.locator('.rasf-direction-mark').first()).toBeVisible();
    await page.keyboard.press('Control+n');
    expect(await page.evaluate(() => window.rasf.editor.directionMode)).toBe('right');
    // The switch in the strip shows the mode of the file in front.
    await expect(page.locator('#direction [data-mode="right"]')).toHaveAttribute(
      'aria-checked',
      'true',
    );
  });

  test('pairing and the caret flag can be switched off', async ({ page }) => {
    await openPage(page);
    await page.evaluate(() => {
      window.rasf.editor.load(new TextEncoder().encode(''), 'a.json');
      window.rasf.editor.focus();
    });
    const flag = () =>
      page.evaluate(() =>
        (document.querySelector('#editor .cm-editor') as Element).getAttribute('data-rasf-caret'),
      );
    await page.keyboard.type('{');
    expect(await getText(page)).toBe('{}');
    await expect.poll(flag).toBe('ltr');

    await page.keyboard.press('Control+Comma');
    await page.locator('#set-section-editing').click();
    await page.locator('#set-pairBrackets').click();
    await page.locator('#set-caretFlag').click();
    await expect(page.locator('#set-caretFlag')).toHaveAttribute('aria-checked', 'false');
    await page.keyboard.press('Escape');

    await select(page, 1);
    await page.keyboard.type('[');
    expect(await getText(page)).toBe('{[}');
    await expect.poll(flag).toBeNull();
  });

  test('the language changes the whole window and keeps the place in Settings', async ({
    page,
    browserName,
  }) => {
    await openSettings(page, 'language');
    await expect(radio(page, 'language', 'English')).toHaveAttribute('aria-checked', 'true');
    await radio(page, 'language', 'العربية').click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
    await expect(page.locator('#settings-page h1')).toHaveText('الإعدادات');
    await expect(page.locator('#set-section-language')).toHaveAttribute('aria-current', 'true');
    await expect(radio(page, 'language', 'العربية')).toBeFocused();
    await expect(page.locator('#open')).toHaveAttribute('aria-label', 'فتح');
    expect(await setting(page, 'language')).toBe('ar');
    await page.locator('#set-section-text').click();
    await shot(page, browserName, 'arabic');
    // And back, with the keyboard.
    await page.locator('#set-section-language').click();
    await radio(page, 'language', 'العربية').focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  });

  test('reset goes back to the defaults', async ({ page }) => {
    await openSettings(page);
    await page.evaluate(() =>
      window.rasf.app.settings.set({
        themeFamily: 'khuzama',
        themeScheme: 'dark',
        arabicSize: 22,
        wrapLines: false,
        directionMode: 'left',
        caretFlag: false,
      }),
    );
    await expect(radio(page, 'themeFamily', 'Khuzama')).toHaveAttribute('aria-checked', 'true');
    await expect(radio(page, 'themeScheme', 'Dark')).toHaveAttribute('aria-checked', 'true');
    await expect(page.locator('#set-reset')).toHaveText('Restore the original settings');
    await page.locator('#set-reset').click();
    await expect(radio(page, 'themeFamily', 'Rasf')).toHaveAttribute('aria-checked', 'true');
    await expect(radio(page, 'themeScheme', 'As the system')).toHaveAttribute(
      'aria-checked',
      'true',
    );
    expect(await page.evaluate(() => window.rasf.editor.theme.id)).toBe('rasf-light');
    expect(await page.evaluate(() => ({ ...window.rasf.app.settings.value }))).toMatchObject({
      arabicSize: 16,
      wrapLines: true,
      directionMode: 'auto',
      caretFlag: true,
      language: 'system',
    });
  });

  test('reset keeps the language of the window', async ({ page }) => {
    await openSettings(page, 'language');
    await radio(page, 'language', 'العربية').click();
    await page.evaluate(() => window.rasf.app.settings.set({ arabicSize: 22 }));
    await expect(page.locator('#set-reset')).toHaveText('استعادة الإعدادات الأصلية');
    await page.locator('#set-reset').click();
    expect(await setting(page, 'arabicSize')).toBe(16);
    expect(await setting(page, 'language')).toBe('ar');
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  });

  test('Direction: every setting has a line that says what it does and an example of it', async ({
    page,
  }) => {
    await openSettings(page, 'direction');
    // The side of the lines in new files: three lines, each where it would start.
    const sides = () =>
      page
        .locator('#set-directionMode-example .example-line')
        .evaluateAll((lines) => lines.map((line) => getComputedStyle(line).textAlign));
    expect(await sides()).toEqual(['right', 'left', 'right']);
    await radio(page, 'directionMode', 'Left').click();
    expect(await sides()).toEqual(['left', 'left', 'left']);
    await radio(page, 'directionMode', 'Right').click();
    expect(await sides()).toEqual(['right', 'right', 'right']);
    await radio(page, 'directionMode', 'Auto').click();
    // The line that begins with an English word: two cards, each with that line.
    const cards = page.locator('#set-autoSide .sample-card');
    await expect(cards).toHaveCount(2);
    await expect(cards.nth(0)).toContainText('Follows the sentence');
    await expect(cards.nth(1)).toContainText('Follows the first letter');
    expect(
      await cards
        .locator('.example-line')
        .evaluateAll((lines) => lines.map((line) => getComputedStyle(line).textAlign)),
    ).toEqual(['right', 'left']);
    await cards.nth(1).click();
    expect(await setting(page, 'autoSide')).toBe('start');
    expect(await sides()).toEqual(['right', 'left', 'left']);
    // The invisible characters: the example shows them by name, as a sign, or not at all.
    const marks = page.locator('#set-invisible-example .sample-mark');
    await expect(marks).toHaveCount(0);
    await page.locator('#set-showInvisibles').click();
    await expect(marks).toHaveText(['RLM', 'NBSP']);
    await radio(page, 'invisibleStyle', 'Sign').click();
    await expect(marks.first()).not.toHaveText('RLM');
    // No hint is longer than a line or two.
    const longest = await page
      .locator('.settings-section:visible small, .settings-section:visible p')
      .evaluateAll((hints) => Math.max(...hints.map((hint) => (hint.textContent ?? '').length)));
    expect(longest).toBeLessThan(110);
  });

  test('Editing: short lines, and Auto in the middle of the two switches', async ({ page }) => {
    await openSettings(page, 'editing');
    await expect(page.locator('#set-typingLanguage [role="radio"]')).toHaveText([
      'EN',
      'Auto',
      'ع',
      'System',
    ]);
    await expect(page.locator('#set-typedDigits [role="radio"]')).toHaveText([
      '123',
      'Auto',
      '١٢٣',
    ]);
    // Auto is the choice a new user starts with, in both.
    await expect(radio(page, 'typingLanguage', 'Auto')).toHaveAttribute('aria-checked', 'true');
    await expect(radio(page, 'typedDigits', 'Auto')).toHaveAttribute('aria-checked', 'true');
    await radio(page, 'typedDigits', '١٢٣').click();
    expect(await setting(page, 'typedDigits')).toBe('arabic');
    const longest = await page
      .locator('.settings-section:visible small')
      .evaluateAll((hints) => Math.max(...hints.map((hint) => (hint.textContent ?? '').length)));
    expect(longest).toBeLessThan(60);
  });

  test('Help and About are the last two sections, and are in the menu of "…"', async ({
    page,
    browserName,
  }) => {
    await openPage(page, 'json/content.json');
    await page.locator('#more').click();
    await page.getByRole('menuitem', { name: 'Help' }).click();
    await expect(page.locator('#settings-page')).toBeVisible();
    await expect(page.locator('#set-section-help')).toHaveAttribute('aria-current', 'true');
    // One line that says what Rasf is, then short cards in three groups: each
    // with a sign, what it is about, and a shortcut where there is one.
    await expect(page.locator('#set-help .help-intro')).toContainText(
      'Rasf is a text editor that respects how Arabic works',
    );
    await expect(page.locator('#set-help .help-group')).toHaveText(['Reading', 'Writing', 'Tools']);
    const cards = page.locator('#set-help .help-card');
    await expect(cards).toHaveCount(14);
    await expect(cards.first().locator('h4')).toHaveText('Arabic reads as it is written');
    await expect(cards.locator('.help-sign svg')).toHaveCount(14);
    // Two of them: selection, and the digits one types.
    await expect(page.locator('.help-card[data-help="selection"] h4')).toHaveText(
      'Selection follows the eye',
    );
    await expect(page.locator('.help-card[data-help="digits"] h4')).toHaveText(
      'Western or Arabic digits',
    );
    await expect(page.locator('.help-card[data-help="fields"] kbd')).toHaveText('Ctrl+Shift+L');
    const longest = await cards
      .locator('p')
      .evaluateAll((texts) => Math.max(...texts.map((text) => (text.textContent ?? '').length)));
    expect(longest).toBeLessThan(170);
    // Nothing to reset here, and no example.
    await expect(page.locator('#set-reset')).toBeHidden();
    await expect(page.locator('#set-live')).toBeHidden();
    await shot(page, browserName, 'help');

    // About: the name, the logo, the slogan and the version.
    await page.locator('#set-section-about').click();
    await expect(page.locator('#set-about .about-name')).toHaveText('Rasf');
    await expect(page.locator('#set-about img.appicon')).toBeVisible();
    await expect(page.locator('#set-about .about-slogan')).toHaveText('رصفٌ يليق بالعربية');
    // The version of the workspace's package.json (D-076), a test version included.
    await expect(page.locator('#set-about-version')).toHaveText(/^\d+\.\d+\.\d+(-[0-9A-Za-z.]+)?$/);
    await shot(page, browserName, 'about');
    await page.keyboard.press('Escape');
    // From the menu straight to About, and from the command box.
    await page.locator('#more').click();
    await page.getByRole('menuitem', { name: 'About Rasf' }).click();
    await expect(page.locator('#set-section-about')).toHaveAttribute('aria-current', 'true');
    await page.keyboard.press('Escape');
    await page.keyboard.press('Control+Shift+P');
    await page.locator('#command-list [data-command="window.help"]').click();
    await expect(page.locator('#set-section-help')).toHaveAttribute('aria-current', 'true');
    // In Arabic the slogan is the same, and the name is رصف.
    await page.evaluate(() => window.rasf.setLanguage('ar'));
    await page.locator('#set-section-about').click();
    await expect(page.locator('#set-about .about-name')).toHaveText('رصف');
    await expect(page.locator('#set-about .about-slogan')).toHaveText('رصفٌ يليق بالعربية');
  });

  test('no part is wider than the window, in either language', async ({ page }) => {
    // The sample cards of the side rule ran over each other.
    await openSettings(page);
    for (const language of ['en', 'ar'] as const) {
      await page.evaluate((l) => window.rasf.setLanguage(l), language);
      for (const section of ['look', 'text', 'direction', 'editing', 'language', 'help', 'about']) {
        await page.locator(`#set-section-${section}`).click();
        const [inner, outer] = await page
          .locator('.settings-panes')
          .evaluate((panes) => [panes.scrollWidth, panes.clientWidth]);
        expect(inner, `${section} in ${language}`).toBeLessThanOrEqual(outer as number);
        // Nothing inside a card is wider than the card.
        const spill = await page
          .locator(
            '.settings-section:visible .sample-card, .settings-section:visible .font-card, .settings-section:visible .help-card, .settings-section:visible .colour-row, .settings-section:visible .setting',
          )
          .evaluateAll(
            (cards) =>
              cards.filter((card) =>
                Array.from(card.querySelectorAll('*')).some((child) => {
                  const inner = child.getBoundingClientRect();
                  // What is not drawn (a palette that is closed) is nowhere.
                  if (inner.width === 0 && inner.height === 0) return false;
                  const outer = card.getBoundingClientRect();
                  return inner.right > outer.right + 1 || inner.left < outer.left - 1;
                }),
              ).length,
          );
        expect(spill, `cards of ${section} in ${language}`).toBe(0);
      }
    }
  });

  test('works in a small window', async ({ page }) => {
    await page.setViewportSize({ width: 550, height: 400 });
    await openSettings(page, 'text');
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    await expect(page.locator('#set-section-language')).toBeVisible();
    await page.locator('#set-wrapLines').scrollIntoViewIfNeeded();
    await page.locator('#set-wrapLines').click();
    expect(await setting(page, 'wrapLines')).toBe(false);
  });
});

test.describe('keeping the settings', () => {
  /** The page as a person opens it: no address parameters, so settings are stored. */
  async function openPlain(page: Page): Promise<void> {
    await page.goto('/');
    await page.waitForFunction(() => 'rasf' in window);
    await page.evaluate(() => window.rasf.ready);
  }
  const stored = (page: Page) =>
    page.evaluate(
      () => JSON.parse(localStorage.getItem('rasf.settings') ?? '{}') as Record<string, unknown>,
    );

  test('the first start asks for the language of the window, once', async ({ page }) => {
    await openPlain(page);
    // One question, in both languages, before anything else.
    const question = page.locator('#first-run');
    await expect(question).toBeVisible();
    await expect(question).toContainText('Choose the interface language');
    await expect(question).toContainText('اختر لغة الواجهة');
    await expect(question).toContainText('You can change it later in Settings.');
    await expect(question).toContainText('يمكنك تغييرها لاحقاً من الإعدادات.');
    await expect(question.locator('.first-run-choice')).toHaveText(['العربية', 'English']);
    // The language of the system is the one in front.
    await expect(question.locator('.first-run-choice[data-language="en"]')).toBeFocused();
    expect(await page.evaluate(() => localStorage.getItem('rasf.settings'))).toBeNull();
    await question.locator('.first-run-choice[data-language="ar"]').click();
    await expect(question).toHaveCount(0);
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
    expect(await stored(page)).toMatchObject({ language: 'ar' });

    // The answer is kept: the next start asks nothing, and speaks Arabic.
    await page.reload();
    await page.waitForFunction(() => 'rasf' in window);
    await page.evaluate(() => window.rasf.ready);
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
    await expect(page.locator('#first-run')).toHaveCount(0);
    // It can be changed later, in Settings.
    await page.keyboard.press('Control+Comma');
    await page.locator('#set-section-language').click();
    await radio(page, 'language', 'English').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  });

  test('Escape at the first start keeps the language of the system, and is not asked again', async ({
    page,
  }) => {
    await openPlain(page);
    await expect(page.locator('#first-run')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#first-run')).toHaveCount(0);
    expect(await stored(page)).toMatchObject({ language: 'en' });
    await page.reload();
    await page.waitForFunction(() => 'rasf' in window);
    await page.evaluate(() => window.rasf.ready);
    await expect(page.locator('#first-run')).toHaveCount(0);
  });

  test('a change is stored as plain JSON and is there after a restart', async ({ page }) => {
    await openPlain(page);
    expect(await page.evaluate(() => localStorage.getItem('rasf.settings'))).toBeNull();
    // The first start: the question about the language comes first.
    await page.locator('#first-run .first-run-choice[data-language="en"]').click();
    await page.keyboard.press('Control+Comma');
    await radio(page, 'themeFamily', 'Paper').click();
    await radio(page, 'themeScheme', 'Dark').click();
    await page.locator('#set-section-direction').click();
    await radio(page, 'directionMode', 'Right').click();
    expect(await stored(page)).toMatchObject({
      themeFamily: 'paper',
      themeScheme: 'dark',
      directionMode: 'right',
      arabicFont: 'IBM Plex Sans Arabic',
    });

    await page.reload();
    await page.waitForFunction(() => 'rasf' in window);
    await page.evaluate(() => window.rasf.ready);
    await expect(page.locator('html')).toHaveAttribute('data-family', 'paper');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.locator('#empty-new').click();
    expect(await page.evaluate(() => window.rasf.editor.directionMode)).toBe('right');
    expect(await page.evaluate(() => window.rasf.editor.theme.id)).toBe('paper-dark');
  });

  test('keys of another version are kept, and a damaged text does not stop the start', async ({
    page,
  }) => {
    await openPlain(page);
    await page.evaluate(() =>
      localStorage.setItem(
        'rasf.settings',
        JSON.stringify({ recentFiles: ['a.json'], latinSize: 500, themeFamily: 'neon' }),
      ),
    );
    await page.reload();
    await page.waitForFunction(() => 'rasf' in window);
    await page.evaluate(() => window.rasf.ready);
    // Wrong values fall back; the window starts.
    expect(await setting(page, 'themeFamily')).toBe('rasf');
    expect(await setting(page, 'latinSize')).toBe(36);
    await page.evaluate(() => window.rasf.app.settings.set({ wrapLines: false }));
    expect(await stored(page)).toMatchObject({ recentFiles: ['a.json'], wrapLines: false });

    await page.evaluate(() => localStorage.setItem('rasf.settings', '{ this is not JSON'));
    await page.reload();
    await page.waitForFunction(() => 'rasf' in window);
    await page.evaluate(() => window.rasf.ready);
    await expect(page.locator('#empty h1')).toHaveText('Open a file to begin');
    expect(await setting(page, 'wrapLines')).toBe(true);
  });

  test('nothing is stored during a visit with address parameters', async ({ page }) => {
    await openPage(page, 'json/content.json', '&mode=right');
    expect(await page.evaluate(() => window.rasf.editor.directionMode)).toBe('right');
    await page.evaluate(() => window.rasf.app.settings.set({ wrapLines: false }));
    expect(await page.evaluate(() => localStorage.getItem('rasf.settings'))).toBeNull();
  });
});
