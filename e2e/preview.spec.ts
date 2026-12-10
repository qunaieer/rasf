// The Markdown preview (decision D-044): a page beside the
// source, each block on the side the source gives it, code and addresses
// left to right, raw HTML never run, nothing fetched until asked, the two
// sides scrolling together, a click that puts the caret at the matching
// place, and a large file that stays quick. Chromium only (decision D-028).

import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import {
  getBytes,
  getHead,
  getText,
  openPage,
  platformName,
  select,
  setText,
  typeIn,
} from './support.ts';

const shots = resolve(process.env['RASF_SCREENSHOT_DIR'] ?? 'test-results/screenshots');

const pane = (page: Page) => page.locator('.doc:not([hidden]) .preview-pane');
const sheet = (page: Page) => page.locator('.doc:not([hidden]) .preview-page');
const tool = (page: Page) => page.locator('#preview-tool');
const showPreview = (page: Page, on = true) =>
  page.evaluate((show) => window.rasf.app.settings.set({ showPreview: show }), on);

/** Opens a Markdown text with its preview shown. */
async function preview(page: Page, text: string, name = 'a.md'): Promise<void> {
  await openPage(page);
  await setText(page, text, name);
  await showPreview(page);
  await expect(pane(page)).toBeVisible();
}

async function shot(page: Page, browserName: string, name: string): Promise<void> {
  const dir = join(shots, platformName(browserName));
  mkdirSync(dir, { recursive: true });
  await page.screenshot({ path: join(dir, `preview-${name}.png`) });
}

const SAMPLE = [
  '# دليل الاستخدام',
  '',
  'هذه فقرة فيها **نص غامق** و*نص مؤكد* و`code()` ورابط [الموقع](https://example.org/path).',
  '',
  'An English paragraph with *emphasis* and a bare link https://example.org.',
  '',
  '- عنصر أول',
  '- Second item',
  '',
  '- [x] مهمة منجزة',
  '- [ ] مهمة لم تنجز',
  '',
  '> اقتباس قصير',
  '',
  '```json',
  '{ "اسم": "قيمة" }',
  '```',
  '',
  '| الاسم | Value |',
  '|:------|------:|',
  '| أحمد  | 10    |',
  '',
].join('\n');

test.describe('the tool', () => {
  test('is there only for Markdown, and shows the preview beside the source', async ({
    page,
    browserName,
  }) => {
    await openPage(page);
    await setText(page, '{ "a": 1 }', 'a.json');
    await expect(tool(page)).toBeHidden();

    await setText(page, SAMPLE, 'a.md');
    await expect(tool(page)).toBeVisible();
    await expect(tool(page)).toHaveAttribute('aria-pressed', 'false');
    await expect(pane(page)).toHaveCount(0);

    await tool(page).click();
    await expect(pane(page)).toBeVisible();
    await expect(tool(page)).toHaveAttribute('aria-pressed', 'true');
    expect(await page.evaluate(() => window.rasf.app.settings.value['showPreview'])).toBe(true);

    // Side by side: the source first, the preview after it, each about half.
    const source = await page.locator('.doc:not([hidden]) .cm-editor').boundingBox();
    const beside = await pane(page).boundingBox();
    if (!source || !beside) throw new Error('not drawn');
    expect(beside.x).toBeGreaterThanOrEqual(source.x + source.width - 1);
    expect(Math.abs(beside.width - source.width)).toBeLessThan(40);
    expect(Math.abs(beside.height - source.height)).toBeLessThan(2);
    await expect(sheet(page).locator('h1')).toHaveText('دليل الاستخدام');
    await shot(page, browserName, 'beside');

    await tool(page).click();
    await expect(pane(page)).toHaveCount(0);
    await expect(tool(page)).toHaveAttribute('aria-pressed', 'false');
  });

  test('has a shortcut and a command, and a file that stops being Markdown loses it', async ({
    page,
  }) => {
    await openPage(page);
    await setText(page, SAMPLE, 'a.md');
    await page.keyboard.press('Control+Shift+KeyM');
    await expect(pane(page)).toBeVisible();
    await page.keyboard.press('Control+Shift+KeyM');
    await expect(pane(page)).toHaveCount(0);

    await page.keyboard.press('Control+Shift+KeyP');
    await page.locator('#command-list [data-command="preview.toggle"]').click();
    await expect(pane(page)).toBeVisible();

    await setText(page, '{}', 'a.json');
    await expect(pane(page)).toHaveCount(0);
    await expect(tool(page)).toBeHidden();
    await setText(page, '# again', 'b.md');
    await expect(sheet(page).locator('h1')).toHaveText('again');
  });

  test('in the Arabic interface the sides are mirrored', async ({ page, browserName }) => {
    await preview(page, SAMPLE);
    await page.evaluate(() => window.rasf.setLanguage('ar'));
    await expect(pane(page)).toHaveAttribute('aria-label', 'معاينة');
    const source = await page.locator('.doc:not([hidden]) .cm-editor').boundingBox();
    const beside = await pane(page).boundingBox();
    if (!source || !beside) throw new Error('not drawn');
    expect(beside.x + beside.width).toBeLessThanOrEqual(source.x + 1);
    await shot(page, browserName, 'arabic-interface');
  });

  test('each file has its own preview', async ({ page }) => {
    await preview(page, '# first');
    await page.evaluate(() => {
      window.rasf.app.openBytes(new TextEncoder().encode('# second'), 'b.md');
    });
    await expect(sheet(page).locator('h1')).toHaveText('second');
    await page.locator('#tabs [role="tab"]').first().click();
    await expect(sheet(page).locator('h1')).toHaveText('first');
  });
});

test.describe('what is shown', () => {
  test('tables, lists, code, links and task lists', async ({ page }) => {
    await preview(page, SAMPLE);
    const s = sheet(page);
    await expect(s.locator('strong')).toHaveText('نص غامق');
    await expect(s.locator('em').first()).toHaveText('نص مؤكد');
    await expect(s.locator('p code')).toHaveText('code()');
    // The two lists use the same marker, so Markdown reads them as one.
    await expect(s.locator('ul').first().locator('li')).toHaveCount(4);
    await expect(s.locator('.preview-check[data-checked="true"]')).toHaveCount(1);
    await expect(s.locator('.preview-check[data-checked="false"]')).toHaveCount(1);
    await expect(s.locator('blockquote')).toHaveText('اقتباس قصير');
    await expect(s.locator('pre code')).toHaveText('{ "اسم": "قيمة" }');
    await expect(s.locator('pre.preview-code')).toHaveAttribute('data-info', 'json');
    await expect(s.locator('th')).toHaveText(['الاسم', 'Value']);
    await expect(s.locator('td')).toHaveText(['أحمد', '10']);
    expect(
      await s
        .locator('td')
        .nth(1)
        .evaluate((cell) => getComputedStyle(cell).textAlign),
    ).toBe('right');
  });

  test('a click on a link opens its address outside the page, and the page stays', async ({
    page,
  }) => {
    // Decision D-065. Nothing is fetched by this test: what the page asks to
    // open is noted, and nothing is opened.
    await page.addInitScript(() => {
      const opened: string[] = [];
      (window as unknown as { opened: string[] }).opened = opened;
      window.open = (address?: string | URL) => {
        opened.push(String(address));
        return null;
      };
    });
    const source =
      'اقرأ [الموقع](https://example.org/path) أو <help@example.org> أو [ملف](other.md) أو [x](javascript:alert(1)).\n';
    await preview(page, source);
    const opened = () => page.evaluate(() => (window as unknown as { opened: string[] }).opened);
    const links = sheet(page).locator('a');
    await expect(links).toHaveText(['الموقع', 'help@example.org', 'ملف', 'x']);
    const first = links.first();
    await expect(first).toHaveAttribute('title', 'Opens https://example.org/path');
    // The page itself can go nowhere: a link has no destination of its own.
    expect(await first.getAttribute('href')).toBeNull();
    await select(page, 0);
    await first.click();
    expect(await opened()).toEqual(['https://example.org/path']);
    expect(page.url()).toContain('localhost');
    // Opening a link does not move the caret.
    expect(await getHead(page)).toBe(0);

    // An e-mail address is opened as one; Enter on a link opens it too.
    await links.nth(1).focus();
    await page.keyboard.press('Enter');
    expect(await opened()).toEqual(['https://example.org/path', 'mailto:help@example.org']);

    // Any other link is only shown: a file beside this one, a script.
    for (const index of [2, 3]) {
      await expect(links.nth(index)).not.toHaveAttribute('data-open');
      await links.nth(index).click();
    }
    expect(await opened()).toHaveLength(2);
    // A click on such a link is a click on the page: the caret goes to its place in the source.
    expect(await getHead(page)).toBeGreaterThan(source.indexOf('[x]'));
  });

  test('code and addresses read from the left, wherever they are', async ({ page }) => {
    await preview(page, SAMPLE);
    const direction = (selector: string) =>
      sheet(page)
        .locator(selector)
        .first()
        .evaluate((element) => getComputedStyle(element).direction);
    expect(await direction('p code')).toBe('ltr');
    expect(await direction('pre')).toBe('ltr');
    // The code starts at the left edge of its box.
    const [box, text] = await sheet(page)
      .locator('pre code')
      .evaluate((code) => {
        const range = document.createRange();
        range.selectNodeContents(code);
        const pre = code.parentElement as HTMLElement;
        return [pre.getBoundingClientRect().left, range.getBoundingClientRect().left];
      });
    expect((text as number) - (box as number)).toBeLessThan(40);
  });

  test('follows what is typed, and leaves the other blocks as they are', async ({ page }) => {
    await preview(page, SAMPLE);
    const s = sheet(page);
    // A mark on two blocks: one before the change, one after it.
    await s.evaluate((element) => {
      (element.firstElementChild as HTMLElement).dataset['kept'] = 'first';
      (element.lastElementChild as HTMLElement).dataset['kept'] = 'last';
    });
    const at = SAMPLE.indexOf('An English');
    await select(page, at);
    await page.keyboard.type('New words. ');
    await expect(s.locator('p[dir="ltr"]').first()).toContainText('New words. An English');
    await expect(s.locator(':scope > [data-kept="first"]')).toHaveCount(1);
    await expect(s.locator(':scope > [data-kept="last"]')).toHaveCount(1);
    // The block after the change still knows its place: a click lands in it.
    await s.locator('td').first().click();
    const text = await getText(page);
    const head = await getHead(page);
    expect(head).toBeGreaterThanOrEqual(text.indexOf('أحمد'));
    expect(head).toBeLessThanOrEqual(text.indexOf('أحمد') + 4);
  });

  test('an empty file says so', async ({ page }) => {
    await preview(page, '');
    await expect(pane(page).locator('.preview-note')).toHaveText('Nothing to show yet.');
    await page.keyboard.type('text');
    await expect(sheet(page).locator('p')).toHaveText('text');
    await expect(pane(page).locator('.preview-note')).toBeHidden();
  });
});

test.describe('direction', () => {
  const dirs = (page: Page, selector = ':scope > *') =>
    sheet(page)
      .locator(selector)
      .evaluateAll((elements) => elements.map((element) => (element as HTMLElement).dir));

  test('each block starts from the side the source gives it', async ({ page }) => {
    await preview(
      page,
      'فقرة عربية with English\n\nEnglish text مع عربي\n\nEnglish مع كلمات عربية\n\n```\nنص\n```\n',
    );
    // The third paragraph starts with a Latin word, and most of it is Arabic.
    expect(await dirs(page)).toEqual(['rtl', 'ltr', 'rtl', 'ltr']);
    // The same sides as the source's own lines.
    const blocks = await page.evaluate(() => window.rasf.editor.blocks());
    expect(blocks.map((block) => block.direction)).toEqual(['rtl', 'ltr', 'rtl', 'ltr']);
  });

  test('Left and Right move the preview to a side too, and leave its order alone', async ({
    page,
  }) => {
    await preview(page, 'فقرة عربية\n\nEnglish\n');
    const sides = () =>
      sheet(page)
        .locator(':scope > *')
        .evaluateAll((elements) =>
          elements.map(
            (element) => `${(element as HTMLElement).dir} ${getComputedStyle(element).textAlign}`,
          ),
        );
    await page.locator('#direction [data-mode="right"]').click();
    await expect.poll(sides).toEqual(['rtl right', 'ltr right']);
    await page.locator('#direction [data-mode="left"]').click();
    await expect.poll(sides).toEqual(['rtl left', 'ltr left']);
    await page.locator('#direction [data-mode="auto"]').click();
    await expect.poll(sides).toEqual(['rtl right', 'ltr left']);
  });

  test('in Left and Right everything in the preview follows the side: lists, tables, code, the front matter', async ({
    page,
  }) => {
    // Part 1, section E (decision D-065).
    const source = [
      '---',
      'title: عنوان المقال',
      'tags: [توثيق, Markdown]',
      '---',
      '',
      '- عنصر أول',
      '- Second item',
      '',
      '| الاسم | Value |',
      '|-------|-------|',
      '| أحمد  | 10    |',
      '',
      '```js',
      'if (a) {',
      '  const x = 1;',
      '}',
      '```',
      '',
    ].join('\n');
    await preview(page, source);
    const s = sheet(page);
    const left = (locator: ReturnType<typeof s.locator>) =>
      locator.evaluate((element) => {
        const range = document.createRange();
        range.selectNodeContents(element);
        return range.getBoundingClientRect().left;
      });
    const where = async () => ({
      list: await s.locator('ul').evaluate((ul) => getComputedStyle(ul).direction),
      // The marker of an item: on the side of the list, whatever its text.
      items: await s
        .locator('li > p')
        .evaluateAll((ps) =>
          ps.map((p) => `${(p as HTMLElement).dir} ${getComputedStyle(p).textAlign}`),
        ),
      // The first column: left of the second, or right of it.
      firstColumnOnLeft:
        (await left(s.locator('th').first())) < (await left(s.locator('th').nth(1))),
      cells: await s
        .locator('th .preview-cell')
        .evaluateAll((cells) => cells.map((cell) => (cell as HTMLElement).dir)),
      code: await s.locator('pre.preview-code').evaluate((pre) => getComputedStyle(pre).direction),
      // Every line of code reads from the left.
      codeReads: (await left(s.locator('pre.preview-code'))) > 0,
      front: await s.locator('dl.preview-front').evaluate((dl) => getComputedStyle(dl).direction),
      keyOnLeft:
        (await left(s.locator('dl.preview-front dt').first())) <
        (await left(s.locator('dl.preview-front dd').first())),
    });

    // Auto: an Arabic file starts from the right; code and the front matter from the left.
    expect(await where()).toEqual({
      list: 'rtl',
      items: ['rtl right', 'rtl right'],
      firstColumnOnLeft: false,
      cells: ['rtl', 'ltr'],
      code: 'ltr',
      codeReads: true,
      front: 'ltr',
      keyOnLeft: true,
    });

    await page.locator('#direction [data-mode="left"]').click();
    await expect.poll(async () => (await where()).list).toBe('ltr');
    expect(await where()).toEqual({
      list: 'ltr',
      // The texts keep their order; they start from the left.
      items: ['rtl left', 'rtl left'],
      firstColumnOnLeft: true,
      cells: ['rtl', 'ltr'],
      code: 'ltr',
      codeReads: true,
      front: 'ltr',
      keyOnLeft: true,
    });

    await page.locator('#direction [data-mode="right"]').click();
    await expect.poll(async () => (await where()).code).toBe('rtl');
    expect(await where()).toEqual({
      list: 'rtl',
      items: ['rtl right', 'rtl right'],
      firstColumnOnLeft: false,
      cells: ['rtl', 'ltr'],
      code: 'rtl',
      codeReads: true,
      front: 'rtl',
      keyOnLeft: false,
    });
    // Code on the right: each line ends at the right edge and still reads
    // from the left, its indentation on the right.
    const lines = await s.locator('.preview-code-line').evaluateAll((spans) =>
      spans.map((span) => ({
        text: span.textContent,
        dir: (span as HTMLElement).dir,
        right: span.getBoundingClientRect().right,
      })),
    );
    expect(lines.map((line) => `${line.dir} ${line.text ?? ''}`)).toEqual([
      'ltr if (a) {',
      'ltr const x = 1;',
      'ltr }',
    ]);
    expect((lines[0]?.right ?? 0) - (lines[1]?.right ?? 0)).toBeGreaterThan(8);
    expect(Math.abs((lines[0]?.right ?? 0) - (lines[2]?.right ?? 0))).toBeLessThan(1);
    expect(await getText(page)).toBe(source);
  });

  test('a whole list has one side', async ({ page }) => {
    await preview(page, '- عربي\n- English\n');
    expect(await dirs(page, 'li')).toEqual(['rtl', 'rtl']);
  });

  test('a direction written in the file is honoured', async ({ page }) => {
    await preview(page, '<div dir="rtl">\n\nEnglish first\n\n</div>\n\nEnglish again\n');
    expect(await dirs(page)).toEqual(['rtl', 'ltr']);
  });
});

test.describe('raw HTML and pictures', () => {
  test('HTML in the file is shown as text and never run', async ({ page }) => {
    const source = [
      '<script>window.ranFromFile = 1</script>',
      '',
      'text <img src="x" onerror="window.ranFromFile = 2"> and <b>bold</b>',
      '',
      '<iframe src="https://example.org"></iframe>',
      '',
      '[link](javascript:window.ranFromFile=3)',
      '',
    ].join('\n');
    await preview(page, source);
    const s = sheet(page);
    await expect(s.locator('pre.preview-html').first()).toHaveText(
      '<script>window.ranFromFile = 1</script>',
    );
    await expect(s.locator('script, iframe, img, [onerror]')).toHaveCount(0);
    await expect(s.locator('strong')).toHaveText('bold');
    await s.locator('a').click();
    expect(await page.evaluate(() => 'ranFromFile' in window)).toBe(false);
  });

  test('a picture on the internet is fetched only when asked for', async ({ page }) => {
    const asked: string[] = [];
    // A one-pixel picture, so nothing leaves the machine.
    const pixel = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
      'base64',
    );
    await page.route('https://pictures.test/**', async (route) => {
      asked.push(route.request().url());
      await route.fulfill({ status: 200, contentType: 'image/png', body: pixel });
    });
    await preview(
      page,
      'نص\n\n![شعار](https://pictures.test/logo.png)\n\n![beside](images/a.png)\n',
    );
    await typeIn(page, 'english');
    const s = sheet(page);
    await expect(s.locator('.preview-picture')).toHaveCount(2);
    await expect(s.locator('img')).toHaveCount(0);
    await page.waitForTimeout(300);
    expect(asked).toEqual([]);

    // A picture beside the file has no button. In a browser tab the page
    // cannot read beside the file, and says where the picture is shown.
    await expect(s.locator('.preview-picture').nth(1).locator('button')).toHaveCount(0);
    await expect(s.locator('.preview-picture').nth(1)).toContainText('desktop app');

    const button = s.locator('.preview-picture-show');
    await expect(button).toHaveText('Show picture');
    await expect(button).toHaveAttribute('title', /pictures\.test/);
    await button.click();
    await expect(s.locator('img')).toHaveAttribute('alt', 'شعار');
    await expect.poll(() => asked).toEqual(['https://pictures.test/logo.png']);
    // The click on the button did not move the caret.
    expect(await getHead(page)).toBe(0);

    // It stays shown while the file is edited.
    await select(page, 0);
    await page.keyboard.type('x');
    await expect(s.locator('p').first()).toHaveText('xنص');
    await expect(s.locator('img')).toHaveCount(1);
  });

  test('a picture inside the file itself is shown at once', async ({ page }) => {
    const data =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
    await preview(page, `![dot](${data})\n`);
    await expect(sheet(page).locator('img')).toHaveAttribute('alt', 'dot');
  });
});

test.describe('the two sides together', () => {
  const LONG = Array.from(
    { length: 160 },
    (_, index) =>
      `## Part ${String(index + 1)}\n\nفقرة رقم ${String(index + 1)} فيها نص عربي يكفي لسطر كامل.\n`,
  ).join('\n');

  /** The number of the first "Part" heading that is in view in a pane. */
  const firstPart = (page: Page, selector: string, item: string) =>
    page.evaluate(
      ([paneSelector, itemSelector]) => {
        const box = document.querySelector(paneSelector as string)?.getBoundingClientRect();
        if (!box) return -1;
        for (const element of document.querySelectorAll(itemSelector as string)) {
          const found = /Part (\d+)/.exec(element.textContent ?? '');
          const rect = element.getBoundingClientRect();
          if (found && rect.bottom > box.top + 2 && rect.top < box.bottom) return Number(found[1]);
        }
        return -1;
      },
      [selector, item] as const,
    );
  const inSource = (page: Page) =>
    firstPart(page, '.doc:not([hidden]) .cm-scroller', '.doc:not([hidden]) .cm-line');
  const inPreview = (page: Page) =>
    firstPart(page, '.doc:not([hidden]) .preview-pane', '.doc:not([hidden]) .preview-page h2');

  test('scrolling the source scrolls the preview, and the other way round', async ({ page }) => {
    await preview(page, LONG);
    const source = await page.locator('.doc:not([hidden]) .cm-scroller').boundingBox();
    const beside = await pane(page).boundingBox();
    if (!source || !beside) throw new Error('not drawn');

    await page.mouse.move(source.x + source.width / 2, source.y + source.height / 2);
    await page.mouse.wheel(0, 3000);
    await expect.poll(() => inSource(page)).toBeGreaterThan(20);
    await expect
      .poll(async () => Math.abs((await inSource(page)) - (await inPreview(page))))
      .toBeLessThanOrEqual(1);

    await page.mouse.move(beside.x + beside.width / 2, beside.y + beside.height / 2);
    await page.mouse.wheel(0, 6000);
    await expect.poll(() => inPreview(page)).toBeGreaterThan(60);
    await expect
      .poll(async () => Math.abs((await inSource(page)) - (await inPreview(page))))
      .toBeLessThanOrEqual(1);

    // Both ends are reached together.
    await page.mouse.wheel(0, 1_000_000);
    await expect.poll(() => inPreview(page)).toBeGreaterThan(150);
    await expect
      .poll(() =>
        page.evaluate(() => {
          const scroller = document.querySelector('.doc:not([hidden]) .cm-scroller');
          return scroller
            ? scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop
            : Infinity;
        }),
      )
      .toBeLessThan(2);
  });

  test('long tables and lists stay lined up row by row, and the two ends meet (D-097)', async ({
    page,
  }) => {
    // Rows and items of very different lengths: the first rows wrap over many
    // lines in the source and few on the page, the others take one line on
    // both sides, so a guess by the count of characters drifts by many rows.
    const rows = Array.from(
      { length: 90 },
      (_, index) =>
        `| Row ${String(index + 1)} | ${index < 30 ? 'نص طويل في الخلية '.repeat(14) : 'قصير'} | ${index % 7 === 0 ? 'x' : 'عمود ثالث فيه كلام'} |`,
    );
    const items = Array.from(
      { length: 60 },
      (_, index) =>
        `- Item ${String(index + 1)} ${index % 3 === 0 ? 'عنصر فيه كلام كثير '.repeat(12) : ''}`,
    );
    await preview(
      page,
      [
        '# جدول',
        '',
        '| A | B | C |',
        '|---|---|---|',
        ...rows,
        '',
        '## قائمة',
        '',
        ...items,
        '',
      ].join('\n'),
    );
    /** The number of the first row or item that is in view in a pane. */
    const first = (paneSelector: string, itemSelector: string) =>
      page.evaluate(
        ([paneAt, itemAt]) => {
          const box = document.querySelector(paneAt as string)?.getBoundingClientRect();
          if (!box) return -1;
          for (const element of document.querySelectorAll(itemAt as string)) {
            const found = /(?:Row|Item) (\d+)/.exec(element.textContent ?? '');
            const rect = element.getBoundingClientRect();
            if (found && rect.top >= box.top - 4 && rect.top < box.bottom) {
              return Number(found[1]) + (/Item/.test(found[0]) ? 1000 : 0);
            }
          }
          return -1;
        },
        [paneSelector, itemSelector] as const,
      );
    const inSource = () => first('.doc:not([hidden]) .cm-scroller', '.doc:not([hidden]) .cm-line');
    const inPreview = () =>
      first('.doc:not([hidden]) .preview-pane', '.doc:not([hidden]) .preview-page :is(tr, li)');
    const source = await page.locator('.doc:not([hidden]) .cm-scroller').boundingBox();
    if (!source) throw new Error('not drawn');
    await page.mouse.move(source.x + source.width / 2, source.y + source.height / 2);
    // Scroll the source step by step through the table and the list: the
    // row or item at the top of the source is at the top of the preview.
    const scrolled = () =>
      page.evaluate(() => {
        const scroller = document.querySelector('.doc:not([hidden]) .cm-scroller');
        return scroller
          ? {
              top: scroller.scrollTop,
              left: scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop,
            }
          : { top: 0, left: 0 };
      });
    let checked = 0;
    for (let step = 0; step < 12; step++) {
      const before = (await scrolled()).top;
      await page.mouse.wheel(0, 900);
      // The wheel is done once the source has moved and stopped.
      await expect.poll(async () => (await scrolled()).top).toBeGreaterThan(before);
      let now = -1;
      await expect
        .poll(async () => {
          const last = now;
          now = (await scrolled()).top;
          return now === last;
        })
        .toBe(true);
      // Not in the last screen, where the preview moves on to meet the end.
      if ((await scrolled()).left < source.height) break;
      const at = await inSource();
      await expect.poll(async () => Math.abs((await inPreview()) - at)).toBeLessThanOrEqual(1);
      checked++;
    }
    // The table and the list were both checked.
    expect(checked).toBeGreaterThanOrEqual(6);
    // At the end of the source the end of the page is at the bottom of the
    // preview, as the last line of the source is at the bottom of the source.
    await page.mouse.wheel(0, 1_000_000);
    const gap = () =>
      page.evaluate(() => {
        const box = document
          .querySelector('.doc:not([hidden]) .preview-pane')
          ?.getBoundingClientRect();
        const items = document.querySelectorAll('.doc:not([hidden]) .preview-page li');
        const last = items[items.length - 1]?.getBoundingClientRect();
        return box && last ? box.bottom - last.bottom : Infinity;
      });
    await expect.poll(gap).toBeGreaterThanOrEqual(0);
    expect(await gap()).toBeLessThan(60);
  });

  test('a click in the preview puts the caret at the matching place', async ({ page }) => {
    await preview(page, SAMPLE);
    const text = await getText(page);
    const s = sheet(page);

    await s.locator('strong').click();
    let head = await getHead(page);
    expect(head).toBeGreaterThanOrEqual(text.indexOf('نص غامق'));
    expect(head).toBeLessThanOrEqual(text.indexOf('نص غامق') + 'نص غامق'.length);
    // The keyboard is in the source: typing goes there.
    await expect(page.locator('.doc:not([hidden]) .cm-content')).toBeFocused();

    await s.locator('pre code').click();
    head = await getHead(page);
    expect(head).toBeGreaterThanOrEqual(text.indexOf('{ "اسم"'));
    expect(head).toBeLessThanOrEqual(text.indexOf('{ "اسم"') + '{ "اسم": "قيمة" }'.length);

    await s.locator('h1').click();
    head = await getHead(page);
    expect(head).toBeGreaterThanOrEqual(2);
    expect(head).toBeLessThanOrEqual('# دليل الاستخدام'.length);
  });

  test('a bar in the margin marks the block the caret is in', async ({ page }) => {
    await preview(page, SAMPLE);
    const bar = pane(page).locator('.preview-here');
    await select(page, SAMPLE.indexOf('An English') + 3);
    await expect(bar).toBeVisible();
    const paragraph = await sheet(page).locator('p[dir="ltr"]').first().boundingBox();
    if (!paragraph) throw new Error('not drawn');
    // The bar moves a moment after the caret.
    await expect
      .poll(async () => Math.abs(((await bar.boundingBox())?.y ?? -99) - paragraph.y))
      .toBeLessThan(2);
    const mark = await bar.boundingBox();
    if (!mark) throw new Error('not drawn');
    expect(Math.abs(mark.height - paragraph.height)).toBeLessThan(2);
    // On the side the block starts from.
    expect(mark.x).toBeLessThan(paragraph.x);

    await select(page, 3);
    const heading = await sheet(page).locator('h1').boundingBox();
    await expect
      .poll(async () => (await bar.boundingBox())?.x ?? 0)
      .toBeGreaterThan((heading?.x ?? 0) + (heading?.width ?? 0) - 1);
  });

  test('selecting text in the preview to copy it does not move the caret', async ({ page }) => {
    await preview(page, SAMPLE);
    await select(page, 0);
    const box = await sheet(page).locator('p[dir="ltr"]').first().boundingBox();
    if (!box) throw new Error('not drawn');
    // Along the first line of the paragraph.
    await page.mouse.move(box.x + 10, box.y + 10);
    await page.mouse.down();
    await page.mouse.move(box.x + 160, box.y + 10, { steps: 4 });
    await page.mouse.up();
    expect(
      (await page.evaluate(() => window.getSelection()?.toString() ?? '')).length,
    ).toBeGreaterThan(3);
    expect(await getHead(page)).toBe(0);
  });

  test('the keyboard reaches the preview and leaves it', async ({ page }) => {
    await preview(page, SAMPLE);
    await page.keyboard.press('F6');
    await expect(pane(page)).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.locator('.doc:not([hidden]) .cm-content')).toBeFocused();
  });
});

test.describe('look', () => {
  test('follows the theme and the font settings', async ({ page, browserName }) => {
    await preview(page, SAMPLE);
    const look = () =>
      sheet(page).evaluate((element) => {
        const style = getComputedStyle(element);
        const paneStyle = getComputedStyle(element.parentElement as HTMLElement);
        const code = getComputedStyle(element.querySelector('pre') as HTMLElement);
        return {
          background: paneStyle.backgroundColor,
          color: style.color,
          size: style.fontSize,
          family: style.fontFamily,
          code: code.fontFamily,
          codeSize: code.fontSize,
        };
      });
    const light = await look();
    expect(light.size).toBe('17px');
    expect(light.codeSize).toBe('14px');
    expect(light.family).toContain('Rasf Preview Arabic');
    expect(light.code).toContain('Geist Mono');
    const surface = await page.evaluate(() => {
      const probe = document.createElement('span');
      probe.style.color = window.rasf.editor.theme.editor.background;
      document.body.append(probe);
      const colour = getComputedStyle(probe).color;
      probe.remove();
      return colour;
    });
    expect(light.background).toBe(surface);
    await shot(page, browserName, 'light');

    await page.evaluate(() => {
      window.rasf.setTheme('dark');
      window.rasf.app.settings.set({ arabicSize: 20, latinFont: 'JetBrains Mono', latinSize: 13 });
    });
    await expect.poll(async () => (await look()).size).toBe('21px');
    const dark = await look();
    expect(dark.background).not.toBe(light.background);
    expect(dark.color).not.toBe(light.color);
    expect(dark.code).toContain('JetBrains Mono');
    expect(dark.codeSize).toBe('12px');
    // The Arabic letters come from the Arabic font the user chose.
    await page.evaluate(() => window.rasf.app.settings.set({ arabicFont: 'Noto Naskh Arabic' }));
    await expect
      .poll(() =>
        page.evaluate(async () => {
          await document.fonts.ready;
          const style = document.querySelector('style[data-rasf-preview-fonts]')?.textContent ?? '';
          return (
            style.includes('noto-naskh-arabic') &&
            document.fonts.check('17px "Rasf Preview Arabic"', 'ب')
          );
        }),
      )
      .toBe(true);
    await shot(page, browserName, 'dark');
  });

  test('a narrow window puts the preview under the source', async ({ page }) => {
    await page.setViewportSize({ width: 620, height: 800 });
    await preview(page, SAMPLE);
    const source = await page.locator('.doc:not([hidden]) .cm-editor').boundingBox();
    const beside = await pane(page).boundingBox();
    if (!source || !beside) throw new Error('not drawn');
    expect(beside.y).toBeGreaterThanOrEqual(source.y + source.height - 1);
    expect(Math.abs(beside.width - source.width)).toBeLessThan(2);
  });
});

test.describe('the file', () => {
  test('showing the preview and clicking in it never changes the file', async ({ page }) => {
    await openPage(page, 'markdown/content.md');
    const before = await getBytes(page);
    await showPreview(page);
    await expect(sheet(page).locator('h1')).toBeVisible();
    await sheet(page).locator('h2').click();
    await sheet(page).locator('td').first().click();
    await page.locator('#direction [data-mode="right"]').click();
    expect(await getBytes(page)).toEqual(before);
    expect(await page.evaluate(() => window.rasf.editor.status.unsaved)).toBe(false);
  });

  test('a file of one megabyte is shown, and typing in it stays quick', async ({
    page,
    browserName,
  }) => {
    test.slow();
    const part = `${SAMPLE}\n`;
    const text = part.repeat(Math.ceil(1_000_000 / part.length));
    await openPage(page);
    await setText(page, text, 'big.md');
    const started = Date.now();
    await showPreview(page);
    // The first part is there at once; the rest follows.
    await expect(sheet(page).locator('h1').first()).toBeVisible();
    await expect(pane(page).locator('.preview-note')).toBeHidden({ timeout: 20_000 });
    const shown = Date.now() - started;
    expect(await sheet(page).evaluate((element) => element.childElementCount)).toBeGreaterThan(
      10_000,
    );
    expect(shown).toBeLessThan(15_000);

    // Typing: the letter is in the source at once, whatever the preview is doing.
    const at = text.indexOf('An English', 500_000);
    await select(page, at);
    const pauses = await page.evaluate(async () => {
      const editor = window.rasf.editor;
      let longest = 0;
      for (let i = 0; i < 12; i++) {
        const before = performance.now();
        editor.insert('x');
        longest = Math.max(longest, performance.now() - before);
        await new Promise((done) => setTimeout(done, 60));
      }
      return longest;
    });
    // The WebKit that the tests drive on Windows is several times slower at
    // this than the WebKit of a real macOS or Linux window: there the limit
    // only says that typing is not held up for seconds (decision D-082).
    expect(pauses).toBeLessThan(browserName === 'webkit' ? 4000 : 400);
    // And the preview catches up after the pause.
    await select(page, at);
    await expect
      .poll(
        () =>
          page.evaluate(() => {
            const head = window.rasf.editor.selection.head;
            const text = window.rasf.editor.text.slice(head, head + 22);
            const page = document.querySelector('.doc:not([hidden]) .preview-page');
            return page?.textContent?.includes(text) ?? false;
          }),
        { timeout: 15_000 },
      )
      .toBe(true);
  });
});

test.describe('the looks of the preview', () => {
  test('a setting chooses between three looks; Calm is the first', async ({ page }) => {
    await preview(page, SAMPLE);
    const look = () => page.evaluate(() => document.documentElement.dataset['previewLook']);
    const heading = () =>
      sheet(page)
        .locator('h1')
        .evaluate((h1) => getComputedStyle(h1).color);
    const text = () =>
      sheet(page)
        .locator('p')
        .first()
        .evaluate((p) => getComputedStyle(p).color);
    expect(await look()).toBe('calm');
    // Calm: the heading in the theme's colour for headings, not in the text colour.
    expect(await heading()).not.toBe(await text());
    // A table with clear columns: a line between two cells.
    const between = () =>
      sheet(page)
        .locator('td')
        .nth(1)
        .evaluate((cell) => {
          const style = getComputedStyle(cell);
          return Math.max(parseFloat(style.borderLeftWidth), parseFloat(style.borderRightWidth));
        });
    expect(await between()).toBeGreaterThan(0);
    // The name of the language stands on the code block.
    expect(
      await sheet(page)
        .locator('pre.preview-code')
        .evaluate((pre) => getComputedStyle(pre, '::before').content),
    ).toContain('json');

    // In Settings, under Look.
    await page.keyboard.press('Control+Comma');
    const choice = page.locator('#set-previewLook');
    await expect(choice.getByRole('radio')).toHaveText(['Calm', 'Rich', 'One colour']);
    await choice.getByRole('radio', { name: 'One colour' }).click();
    expect(await look()).toBe('plain');
    expect(await page.evaluate(() => window.rasf.app.settings.value['previewLook'])).toBe('plain');
    // One colour: the heading is in the text colour, and cells have no line between them.
    expect(await heading()).toBe(await text());
    expect(await between()).toBe(0);

    await choice.getByRole('radio', { name: 'Rich' }).click();
    expect(await look()).toBe('rich');
    // Rich: the code block is dark on a light theme (the colours of the frame).
    const code = await sheet(page)
      .locator('pre.preview-code')
      .evaluate((pre) => getComputedStyle(pre).backgroundColor);
    const frame = await page.evaluate(() => {
      const probe = document.createElement('div');
      probe.style.background = 'var(--chrome)';
      document.body.append(probe);
      const colour = getComputedStyle(probe).backgroundColor;
      probe.remove();
      return colour;
    });
    expect(code).toBe(frame);
  });

  test('every look keeps its colours readable in every theme', async ({ page }) => {
    await preview(page, SAMPLE);
    const luminance = (rgb: string): number => {
      const [r, g, b] = (rgb.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number) as [
        number,
        number,
        number,
      ];
      const channel = (v: number): number => {
        const c = v / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
    };
    const ratio = (a: string, b: string): number => {
      const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
      return (hi + 0.05) / (lo + 0.05);
    };
    for (const family of ['rasf', 'paper', 'khuzama', 'sadu', 'diriyah']) {
      for (const scheme of ['light', 'dark']) {
        for (const look of ['calm', 'rich']) {
          await page.evaluate(
            ([f, s, l]) =>
              window.rasf.app.settings.set({ themeFamily: f, themeScheme: s, previewLook: l }),
            [family, scheme, look] as const,
          );
          const colours = await page.evaluate(() => {
            const page = document.querySelector('.doc:not([hidden]) .preview-page') as HTMLElement;
            const paper = getComputedStyle(page.parentElement as HTMLElement).backgroundColor;
            // The background an element is drawn on: its own, or the page's.
            const on = (element: Element): string => {
              const own = getComputedStyle(element).backgroundColor;
              return /rgba?\(0, 0, 0, 0\)|transparent/.test(own) || own.includes('color(')
                ? paper
                : own;
            };
            const pick = (selector: string): [string, string] | undefined => {
              const element = page.querySelector(selector);
              return element ? [getComputedStyle(element).color, on(element)] : undefined;
            };
            return {
              h1: pick('h1'),
              link: pick('a'),
              code: pick('pre.preview-code'),
              header: pick('th'),
            };
          });
          for (const [name, pair] of Object.entries(colours)) {
            if (!pair) continue;
            expect(
              ratio(pair[0], pair[1]),
              `${name} in ${look}, ${family} ${scheme}`,
            ).toBeGreaterThan(4.5);
          }
        }
      }
    }
  });
});
