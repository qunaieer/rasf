// What is on screen, checked through the page structure and positions rather
// than pixels (M0 checks 1 and 2, on every engine).

import { expect, test } from '@playwright/test';
import {
  getText,
  openPage,
  setText,
  wholeDocumentDrawn,
  type Rect,
  type Region,
} from './support.ts';

const formatFixtures = [
  'json/content.json',
  'xml/content.xml',
  'yaml/content.yaml',
  'markdown/content.md',
];

for (const path of formatFixtures) {
  test(`every content region of ${path} is one unbroken island`, async ({ page }) => {
    await page.setViewportSize({ width: 1400, height: 2400 });
    await openPage(page, path);
    await wholeDocumentDrawn(page);
    const text = await getText(page);
    const regions = await page.evaluate(() => window.rasf.editor.regions());
    const drawn = await page.evaluate(() =>
      Array.from(document.querySelectorAll('.rasf-content')).map((el) => {
        const style = getComputedStyle(el);
        return {
          text: el.textContent,
          dir: el.getAttribute('dir'),
          direction: style.direction,
          bidi: style.unicodeBidi,
        };
      }),
    );
    const expected = regions.filter((r: Region) => r.kind === 'content');
    // One element per region: colouring never splits a region.
    expect(drawn.map((d) => d.text)).toEqual(expected.map((r) => text.slice(r.from, r.to)));
    expect(drawn.map((d) => d.dir)).toEqual(expected.map((r) => r.direction));
    for (const d of drawn) {
      expect(d.direction).toBe(d.dir);
      expect(d.bidi).toBe('isolate');
    }
    expect(expected.some((r) => r.direction === 'rtl')).toBe(true);
  });
}

test('an Arabic JSON value reads right to left between quotes that stay in place', async ({
  page,
}) => {
  await openPage(page);
  const text = '{ "title": "المملكة العربية", "n": 1 }';
  await setText(page, text, 'a.json');
  const open = text.indexOf('"المملكة');
  const close = text.indexOf('", "n"');
  const xs = await page.evaluate(
    ([from, to]) => {
      const out: number[] = [];
      for (let p = from; p <= to; p++) {
        const rect = window.rasf.editor.coordsAt(p, 1);
        out.push(rect ? rect.left : NaN);
      }
      return out;
    },
    [open, close] as const,
  );
  const quoteOpen = xs[0] as number;
  const firstLetter = xs[1] as number;
  const lastLetter = xs[xs.length - 2] as number;
  const quoteClose = xs[xs.length - 1] as number;
  expect(quoteOpen).toBeLessThan(quoteClose); // syntax runs left to right
  expect(firstLetter).toBeGreaterThan(lastLetter); // content runs right to left
  expect(lastLetter).toBeGreaterThan(quoteOpen);
  expect(firstLetter).toBeLessThanOrEqual(quoteClose + 1);
});

test('Markdown blocks take their own direction; data formats stay left to right', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1400, height: 2400 });
  await openPage(page, 'markdown/content.md');
  await wholeDocumentDrawn(page);
  const lines = await page.evaluate(() =>
    Array.from(document.querySelectorAll('.cm-line')).map((el) => ({
      text: el.textContent,
      direction: getComputedStyle(el).direction,
    })),
  );
  const find = (start: string) => lines.find((l) => l.text.startsWith(start));
  expect(find('# ')?.direction).toBe('rtl');
  expect(find('- الرياض')?.direction).toBe('rtl');
  expect(find('3. System status')?.direction).toBe('rtl'); // the list decides, not the item
  expect(find('| Project Management System')?.direction).toBe('rtl'); // the table decides
  expect(find('```json')?.direction).toBe('ltr');
  expect(find('{ "title"')?.direction).toBe('ltr');

  await openPage(page, 'yaml/content.yaml');
  await wholeDocumentDrawn(page);
  const directions = await page.evaluate(() =>
    Array.from(document.querySelectorAll('.cm-line')).map((el) => getComputedStyle(el).direction),
  );
  expect(new Set(directions)).toEqual(new Set(['ltr']));
});

test('a right-to-left list keeps its markers on the right of the text', async ({ page }) => {
  await openPage(page);
  const text = '- بند أول\n- English item\n';
  await setText(page, text, 'a.md');
  const rects = await page.evaluate(() =>
    [0, 2, 10, 12].map((p) => window.rasf.editor.coordsAt(p, 1)),
  );
  const [marker1, text1, marker2, text2] = rects as Rect[];
  if (!marker1 || !text1 || !marker2 || !text2) throw new Error('No coordinates');
  expect(marker1.left).toBeGreaterThan(text1.left);
  expect(Math.abs(marker1.left - marker2.left)).toBeLessThan(2); // markers line up
  expect(marker2.left).toBeGreaterThan(text2.left); // the English item still hangs from the right
});

test('the interface language and the theme do not touch the document', async ({ page }) => {
  await openPage(page, 'json/content.json');
  const before = await page.evaluate(() => Array.from(window.rasf.editor.toBytes()));
  await page.evaluate(() => window.rasf.setLanguage('ar'));
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await page.evaluate(() => window.rasf.setTheme('dark'));
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  // The editor stays left to right inside a right-to-left page.
  const direction = await page.evaluate(() => {
    const content = document.querySelector('.cm-content');
    return content ? getComputedStyle(content).direction : '';
  });
  expect(direction).toBe('ltr');
  const after = await page.evaluate(() => Array.from(window.rasf.editor.toBytes()));
  expect(after).toEqual(before);
  expect(await page.evaluate(() => window.rasf.editor.status.unsaved)).toBe(false);
});

test('the mark after each line has a font of its own and no height', async ({ page }) => {
  // The browser of the Windows app drew a line typed into an empty line with
  // no width when it had to search the system for a font for this mark.
  await openPage(page);
  await setText(page, 'سطر عربي\n\nEnglish line\n', 'a.md');
  const lines = await page.evaluate(() =>
    [...document.querySelectorAll('.cm-content > .cm-line')].map((line) => {
      const after = getComputedStyle(line, '::after');
      return {
        content: after.content,
        font: after.fontFamily,
        lineHeight: after.lineHeight,
        height: line.getBoundingClientRect().height,
      };
    }),
  );
  const [arabic, empty, english] = lines;
  expect(arabic?.content).toBe('"‏"');
  expect(english?.content).toBe('"‎"');
  for (const line of [arabic, english]) {
    expect(line?.font).toContain('Segoe UI');
    expect(line?.lineHeight).toBe('0px');
  }
  // An empty line and a line of text are as tall as each other.
  expect(Math.abs((arabic?.height ?? 0) - (empty?.height ?? -1))).toBeLessThan(0.5);
  expect(Math.abs((english?.height ?? 0) - (empty?.height ?? -1))).toBeLessThan(0.5);
});
