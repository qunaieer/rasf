import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { firstStrongDirection } from '@rasf/core';
import { describe, expect, it } from 'vitest';
import {
  DIRECTION_SCAN_LIMIT,
  findBlocks,
  findRegions,
  formatForFileName,
  formats,
  json,
  markdown,
  text as plainText,
  xml,
  yaml,
  type FormatModule,
  type Region,
  type TextLike,
} from '../src/index.ts';

const fixturesDir = join(import.meta.dirname, '..', '..', '..', 'fixtures');
const fixture = (path: string) => readFileSync(join(fixturesDir, path), 'utf8');

const regionsOf = (format: FormatModule, source: string, from?: number, to?: number) => {
  if (!format.parser) throw new Error(`${format.id} has no parser`);
  return findRegions(format, format.parser.parse(source), source, from, to);
};
const blocksOf = (format: FormatModule, source: string, from?: number, to?: number) =>
  findBlocks(format, format.parser?.parse(source), source, from, to);

/** Regions as readable strings: "rtl:النص" for content, "  ltr:\\n" for inline syntax. */
const show = (source: string, regions: readonly Region[]) =>
  regions
    .filter((r) => r.kind !== 'part')
    .map((r) => `${r.kind === 'unit' ? '  ' : ''}${r.direction}:${source.slice(r.from, r.to)}`);

/** The parts (escapes, entities) inside the inline units, in order. */
const showParts = (source: string, regions: readonly Region[]) =>
  regions.filter((r) => r.kind === 'part').map((r) => source.slice(r.from, r.to));

const ARABIC_LETTER = /[ؠ-يٱ-ۓ]/g;

const structured: [FormatModule, string][] = [
  [json, 'json/content.json'],
  [json, 'json/escapes.json'],
  [json, 'mixed/mix.json'],
  [xml, 'xml/content.xml'],
  [yaml, 'yaml/content.yaml'],
  [markdown, 'markdown/content.md'],
  [json, 'extra/incomplete.json'],
  [xml, 'extra/incomplete.xml'],
  [yaml, 'extra/incomplete.yaml'],
  [markdown, 'extra/incomplete.md'],
];

describe('findRegions on the fixtures', () => {
  it.each(structured)('%o %s: regions are well formed', (format, path) => {
    const source = fixture(path);
    const regions = regionsOf(format, source);
    expect(regions.length).toBeGreaterThan(0);

    let content: Region | undefined;
    let previousFrom = -1;
    for (const region of regions) {
      const body = source.slice(region.from, region.to);
      expect(region.from).toBeLessThan(region.to);
      expect(region.from).toBeGreaterThanOrEqual(previousFrom);
      expect(body, 'a region never crosses a line break').not.toContain('\n');
      if (region.kind === 'content') {
        if (content)
          expect(region.from, 'content regions do not overlap').toBeGreaterThanOrEqual(content.to);
        expect(body.trim().length, 'a content region is never blank').toBeGreaterThan(0);
        content = region;
      } else {
        // A part is always left to right; a unit can be a right-to-left name inside a unit.
        if (region.kind === 'part') expect(region.direction).toBe('ltr');
        expect(content, 'inline syntax lies inside content').toBeDefined();
        expect(region.from).toBeGreaterThanOrEqual(content?.from ?? Infinity);
        expect(region.to).toBeLessThanOrEqual(content?.to ?? -1);
      }
      previousFrom = region.from;
    }
  });

  it.each(structured)(
    '%o %s: a window gives the same regions as the whole file',
    (format, path) => {
      const source = fixture(path);
      const all = regionsOf(format, source);
      let lineStart = 0;
      for (const line of source.split('\n')) {
        const lineEnd = lineStart + line.length;
        const expected = all.filter((r) => r.from >= lineStart && r.to <= lineEnd);
        expect(regionsOf(format, source, lineStart, lineEnd), `line at ${lineStart}`).toEqual(
          expected,
        );
        lineStart = lineEnd + 1;
      }
    },
  );

  it.each([
    [json, 'json/content.json'],
    [json, 'json/escapes.json'],
    [xml, 'xml/content.xml'],
    [yaml, 'yaml/content.yaml'],
  ] as [FormatModule, string][])('%o %s: every Arabic letter is inside content', (format, path) => {
    const source = fixture(path);
    const content = regionsOf(format, source).filter((r) => r.kind === 'content');
    for (const match of source.matchAll(ARABIC_LETTER)) {
      const at = match.index;
      expect(
        content.some((r) => r.from <= at && at < r.to),
        `Arabic letter at ${at}: ${source.slice(Math.max(0, at - 10), at + 10)}`,
      ).toBe(true);
    }
  });

  it.each(structured)(
    '%o %s: a content node has the direction of its first strong character',
    (format, path) => {
      const source = fixture(path);
      const regions = regionsOf(format, source);
      regions.forEach((region, index) => {
        if (region.kind !== 'content') return;
        // The direction ignores the escapes themselves (the parts), not the
        // Latin text that travels with them.
        const skip = [];
        for (
          let i = index + 1;
          i < regions.length && (regions[i] as Region).kind !== 'content';
          i++
        ) {
          const inline = regions[i] as Region;
          if (inline.kind !== 'part') continue;
          skip.push({ from: inline.from - region.from, to: inline.to - region.from });
        }
        const own = firstStrongDirection(source.slice(region.from, region.to), skip);
        // A later line of a multi-line node follows the node, so only check lines that decide.
        if (own === 'rtl') return;
        if (own === 'ltr' && region.direction === 'ltr') return;
        if (own === undefined) return;
        // own is ltr but the region is rtl: allowed only for a continuation line.
        const before = source.lastIndexOf('\n', region.from);
        expect(before, `${source.slice(region.from, region.to)} should be ltr`).toBeGreaterThan(-1);
      });
    },
  );
});

describe('JSON', () => {
  it('treats keys and values as content and leaves the quotes outside', () => {
    const source = '{ "نظام ERP": "the system (النظام)", "n": 12, "ok": true, "e": "" }';
    const regions = regionsOf(json, source);
    expect(show(source, regions)).toEqual([
      'rtl:نظام ERP',
      'ltr:the system (النظام)',
      'ltr:n',
      'ltr:ok',
      'ltr:e',
    ]);
    for (const region of regions) {
      expect(source[region.from - 1]).toBe('"');
      expect(source[region.to]).toBe('"');
    }
  });

  it('keeps escapes left to right and ignores them when choosing the direction', () => {
    const source = '["\\n مرحبا", "\\u0645\\u0631 ok", "a\\\\b", "قال \\"نعم\\""]';
    expect(show(source, regionsOf(json, source))).toEqual([
      'rtl:\\n مرحبا',
      '  ltr:\\n',
      // In text shown left to right, a unit that starts with a Latin letter
      // is not an island.
      'ltr:\\u0645\\u0631 ok',
      'ltr:a\\\\b',
      'rtl:قال \\"نعم\\"',
      '  ltr:\\"',
      '  ltr:\\"',
    ]);
  });

  it('joins an escape and the technical text touching it into one left-to-right unit', () => {
    const path = '["افتح C:\\\\Users\\\\Admin\\\\report.md الآن"]';
    expect(show(path, regionsOf(json, path))).toEqual([
      'rtl:افتح C:\\\\Users\\\\Admin\\\\report.md الآن',
      '  ltr:C:\\\\Users\\\\Admin\\\\report.md',
    ]);
    expect(showParts(path, regionsOf(json, path))).toEqual(['\\\\', '\\\\', '\\\\']);

    // Punctuation at the outer ends stays with the sentence.
    const quoted = '["قال (\\"Hello\\")."]';
    expect(show(quoted, regionsOf(json, quoted))).toEqual([
      'rtl:قال (\\"Hello\\").',
      '  ltr:\\"Hello\\"',
    ]);
    expect(showParts(quoted, regionsOf(json, quoted))).toEqual(['\\"', '\\"']);

    // A unit goes on across a space into Latin words and numbers...
    const phrase = '["السعودية\\nProject Management System 2 ثم"]';
    expect(show(phrase, regionsOf(json, phrase))).toEqual([
      'rtl:السعودية\\nProject Management System 2 ثم',
      '  ltr:\\nProject Management System 2',
    ]);
    const before = '["يجب x \\u003e= 10 دائما"]';
    expect(show(before, regionsOf(json, before)).slice(1)).toEqual(['  ltr:x \\u003e= 10']);

    // ...but not into another escape: those stay two things, in sentence order.
    const two = '["قال \\"a\\" \\"b\\" نعم"]';
    expect(show(two, regionsOf(json, two)).slice(1)).toEqual(['  ltr:\\"a\\"', '  ltr:\\"b\\"']);

    // Arabic letters end a unit, so each escape stays on its own here.
    const arabic = '["قال \\"نعم\\" ثم \\n سطر"]';
    expect(show(arabic, regionsOf(json, arabic)).slice(1)).toEqual([
      '  ltr:\\"',
      '  ltr:\\"',
      '  ltr:\\n',
    ]);
  });

  it('keeps spaces inside the quotes in the region', () => {
    const source = '[" مرحبا ", "   "]';
    expect(show(source, regionsOf(json, source))).toEqual(['rtl: مرحبا ']);
  });

  it('copes with a string that is still being typed', () => {
    expect(show('{ "title": "المملكة', regionsOf(json, '{ "title": "المملكة'))).toEqual([
      'ltr:title',
      'rtl:المملكة',
    ]);
    const lines = ['{', '  "a": "المملكة', '  "b": 1', '}'].join('\n');
    expect(show(lines, regionsOf(json, lines))).toContain('rtl:المملكة');
    expect(show('{ "', regionsOf(json, '{ "'))).toEqual([]);
    // Other broken input is not mistaken for content.
    expect(show('{ a: عربي }', regionsOf(json, '{ a: عربي }'))).toEqual([]);
  });
});

describe('XML', () => {
  it('joins text and entities into one region', () => {
    const source = '<a>القيمة &lt;اسم المستخدم&gt;</a>';
    expect(show(source, regionsOf(xml, source))).toEqual([
      'rtl:القيمة &lt;اسم المستخدم&gt;',
      '  ltr:&lt;',
      '  ltr:&gt;',
    ]);
  });

  it('keeps an entity and the word it wraps in written order', () => {
    const source = '<a>استخدم الوسم &lt;div&gt; هنا</a>';
    expect(show(source, regionsOf(xml, source))).toEqual([
      'rtl:استخدم الوسم &lt;div&gt; هنا',
      '  ltr:&lt;div&gt;',
    ]);
    expect(showParts(source, regionsOf(xml, source))).toEqual(['&lt;', '&gt;']);
  });

  it('starts a region with an entity when the text follows it', () => {
    const source = '<a>&#1605;&amp; مرحبا</a><b>&lt;</b>';
    expect(show(source, regionsOf(xml, source))).toEqual([
      'rtl:&#1605;&amp; مرحبا',
      '  ltr:&#1605;&amp;',
    ]);
  });

  it('treats attribute values, comments and CDATA as content without their delimiters', () => {
    const source = `<a t="عنوان" u='x'><!-- تعليق --><![CDATA[نص <خام>]]></a>`;
    expect(show(source, regionsOf(xml, source))).toEqual([
      'rtl:عنوان',
      'ltr:x',
      'rtl:تعليق',
      'rtl:نص <خام>',
    ]);
  });

  it('joins text with the tags inside its sentence, but not across a comment', () => {
    const source = '<p>مرحبا <b>بكم</b> here<!-- c -->نص</p>';
    expect(show(source, regionsOf(xml, source))).toEqual([
      'rtl:مرحبا <b>بكم</b> here',
      '  ltr:<b>بكم</b>',
      '  rtl:بكم',
      'ltr:c',
      'rtl:نص',
    ]);
  });

  it('leaves indentation outside and gives a multi-line text node one direction', () => {
    const source = '<p>\n  السطر الأول\n  second line\n</p>';
    const regions = regionsOf(xml, source);
    expect(show(source, regions)).toEqual(['rtl:السطر الأول', 'rtl:second line']);
  });
});

describe('YAML', () => {
  it('treats keys, plain and quoted values and comments as content', () => {
    const source = `# تعليق\nالاسم: أحمد\nq: 'قال ''نعم'''\nd: "سطر\\nline"\n`;
    expect(show(source, regionsOf(yaml, source))).toEqual([
      'rtl:تعليق',
      'rtl:الاسم',
      'rtl:أحمد',
      'ltr:q',
      "rtl:قال ''نعم''",
      "  ltr:''",
      "  ltr:''",
      'ltr:d',
      'rtl:سطر\\nline',
      '  ltr:\\nline',
    ]);
  });

  it('gives each line of a block scalar its own region, without the indentation', () => {
    const source = 'text: |\n  السطر الأول\n    Indented more\n  الثالث\n';
    const regions = regionsOf(yaml, source);
    expect(show(source, regions)).toEqual([
      'ltr:text',
      'rtl:السطر الأول',
      'rtl:Indented more',
      'rtl:الثالث',
    ]);
  });

  it('follows the first line that has a direction', () => {
    const source = 'text: >\n  2026-12-01\n  English first\n  ثم العربية\n';
    expect(show(source, regionsOf(yaml, source)).slice(1)).toEqual([
      'ltr:2026-12-01',
      'ltr:English first',
      'ltr:ثم العربية',
    ]);
  });
});

describe('Markdown', () => {
  it('finds paragraphs, headings, list items, cells and quotes, without their markers', () => {
    const source = [
      '# العنوان',
      '',
      '- بند أول',
      '- [ ] مهمة',
      '',
      '> اقتباس',
      '> second line',
      '',
      '| عمود | Col |',
      '| --- | --- |',
      '| قيمة | value |',
      '',
      'Title',
      '=====',
    ].join('\n');
    expect(show(source, regionsOf(markdown, source))).toEqual([
      'rtl:العنوان',
      'rtl:بند أول',
      'rtl:مهمة',
      'rtl:اقتباس',
      'rtl:second line',
      'rtl:عمود',
      'ltr:Col',
      'rtl:قيمة',
      'ltr:value',
      'ltr:Title',
    ]);
  });

  it('keeps URLs, inline code and HTML tags left to right inside the sentence', () => {
    const source = '`npm install` لتثبيت [الحزمة](https://example.com/a?b=1) <br> &amp; تم';
    expect(show(source, regionsOf(markdown, source))).toEqual([
      `rtl:${source}`,
      '  ltr:`npm install`',
      '  ltr:https://example.com/a?b=1',
      '  ltr:<br>',
      '  ltr:&amp;',
    ]);
  });

  it('does not treat code blocks as content', () => {
    const source = '```json\n{ "title": "المملكة" }\n```\n\n    indented كود\n';
    expect(regionsOf(markdown, source)).toEqual([]);
    expect(blocksOf(markdown, source).map((b) => b.direction)).toEqual(['ltr', 'ltr']);
  });

  it('gives each top-level block one direction', () => {
    const source = fixture('markdown/content.md');
    const blocks = blocksOf(markdown, source);
    const starting = (prefix: string) => blocks.find((b) => source.startsWith(prefix, b.from));
    expect(starting('# ')?.direction).toBe('rtl');
    // The whole list is one block, including its nested items.
    const list = starting('- الرياض');
    expect(list?.direction).toBe('rtl');
    expect(source.slice(list?.from, list?.to)).toContain('- هل تم تحديث النظام');
    // The whole table is one block, including the row that starts with English.
    const table = starting('| النتيجة');
    expect(table?.direction).toBe('rtl');
    expect(source.slice(table?.from, table?.to)).toContain('| Project Management System');
    expect(starting('```json')?.direction).toBe('ltr');
    // Blocks cover whole lines and do not overlap.
    blocks.forEach((block, i) => {
      expect(block.from === 0 || source[block.from - 1] === '\n').toBe(true);
      expect(block.to === source.length || source[block.to] === '\n').toBe(true);
      if (i > 0) expect(block.from).toBeGreaterThan((blocks[i - 1] as typeof block).to);
    });
  });

  it('takes the block direction from the first content that has one', () => {
    expect(blocksOf(markdown, '1. 2026\n2. `code` عربي\n3. English')[0]?.direction).toBe('rtl');
    expect(blocksOf(markdown, '- English\n- عربي')[0]?.direction).toBe('ltr');
    expect(blocksOf(markdown, '| 1 | 2 |\n| - | - |\n| 3 | 4 |')[0]?.direction).toBe('ltr');
  });

  it('finds only the blocks that touch a window', () => {
    const source = fixture('markdown/content.md');
    const all = blocksOf(markdown, source);
    const third = all[2] as (typeof all)[number];
    expect(blocksOf(markdown, source, third.from, third.to)).toEqual([third]);
  });
});

describe('plain text', () => {
  it('gives every line its own order, and the side that goes with it', () => {
    const source = 'مرحبا\nHello\n\n123 عربي\n';
    expect(
      blocksOf(plainText, source).map((b) => [source.slice(b.from, b.to), b.direction, b.side]),
    ).toEqual([
      ['مرحبا', 'rtl', 'right'],
      ['Hello', 'ltr', 'left'],
      ['', 'ltr', 'left'],
      ['123 عربي', 'rtl', 'right'],
      ['', 'ltr', 'left'],
    ]);
    expect(blocksOf(plainText, source, 7, 9)).toEqual([
      { from: 6, to: 11, direction: 'ltr', side: 'left' },
    ]);
  });

  it('an Arabic sentence that starts with a Latin word reads right to left', () => {
    const order = (line: string) => blocksOf(plainText, line)[0]?.direction;
    expect(order('Windows هو النظام الأكثر استخداماً.')).toBe('rtl');
    expect(order('PDF و Word و Excel كلها مدعومة.')).toBe('rtl');
    expect(order('{{count}} عناصر في السلة.')).toBe('rtl');
    expect(order('The word مرحبا means hello.')).toBe('ltr');
    // Names joined by an Arabic "and": an Arabic list (decision D-061).
    expect(order('C++ و C# و F# و .NET و Node.js')).toBe('rtl');
    expect(order('iPhone 17 Pro الجديد')).toBe('rtl');
    // The first letter is kept the other way round.
    expect(order('نفّذ npm install --save')).toBe('rtl');
    expect(order('مرحبا is the first word of this English sentence.')).toBe('rtl');
  });

  it('has no blocks for formats whose lines are always left to right', () => {
    expect(blocksOf(json, '{"a": "مرحبا"}')).toEqual([]);
  });
});

describe('text sources and limits', () => {
  it('reads text through slice only, so it need not be a string', () => {
    const source = fixture('json/content.json');
    const calls: number[] = [];
    const like: TextLike = {
      length: source.length,
      slice: (from, to) => {
        calls.push(to - from);
        return source.slice(from, to);
      },
    };
    const tree = json.parser?.parse(source);
    if (!tree) throw new Error('no tree');
    expect(findRegions(json, tree, like)).toEqual(findRegions(json, tree, source));
    expect(Math.max(...calls)).toBeLessThan(source.length);
  });

  it('stops looking for a direction after the scan limit', () => {
    const digits = '1 '.repeat(DIRECTION_SCAN_LIMIT / 2 + 10);
    expect(regionsOf(json, `["${digits}عربي"]`)[0]?.direction).toBe('ltr');
    const shorter = '1 '.repeat(2000);
    expect(regionsOf(json, `["${shorter}عربي"]`)[0]?.direction).toBe('rtl');
  });

  // The work grows with the length of a line, not with its square: each of
  // these took seconds, on every redraw.
  const quickly = <T>(work: () => T): T => {
    const start = performance.now();
    const result = work();
    expect(performance.now() - start).toBeLessThan(2000);
    return result;
  };

  it.each(['.', '!', ')'])('a word followed by a very long row of %s', (ch) => {
    const body = `كلمة ${ch.repeat(200_000)}`;
    const content = { kind: 'content', direction: 'rtl' };
    expect(quickly(() => findRegions(plainText, undefined, body))).toEqual([
      { from: 0, to: body.length, ...content },
    ]);
    expect(quickly(() => regionsOf(json, `["${body}"]`))).toEqual([
      { from: 2, to: 2 + body.length, ...content },
    ]);
    expect(quickly(() => regionsOf(markdown, body))).toEqual([
      { from: 0, to: body.length, ...content },
    ]);
  });

  it('thousands of escapes on one line', () => {
    const count = 20_000;
    const source = `["كلمة ${'ab\\n'.repeat(count)}"]`;
    const regions = quickly(() => regionsOf(json, source));
    expect(regions.filter((r) => r.kind === 'unit')).toHaveLength(1);
    expect(regions.filter((r) => r.kind === 'part')).toHaveLength(count);
  });

  it('a sentence with thousands of tags on one line', () => {
    const count = 20_000;
    const source = `<r>${'نص &amp;<br/> '.repeat(count)}</r>`;
    const tree = xml.parser?.parse(source);
    const regions = quickly(() => findRegions(xml, tree, source));
    expect(regions.filter((r) => r.kind === 'content').length).toBeGreaterThan(0);
    // Each tag is a unit of its own in the sentence.
    const tags = regions.filter((r) => r.kind === 'unit' && r.direction === 'ltr');
    expect(tags).toHaveLength(count);
    expect(new Set(tags.map((r) => source.slice(r.from, r.to)))).toEqual(new Set(['<br/>']));
  });

  // Minified XML: thousands of elements on one line with no text between
  // them. No sentence is among them, and that is found without reading the
  // neighbours of each one again.
  it.each(['<i>نص</i>', '<i>نص</i> ', '<row a="1" b="نص"/>'])(
    'a line of thousands of %s: each text by itself',
    (element) => {
      const count = 40_000;
      const source = `<r>${element.repeat(count)}</r>`;
      const tree = xml.parser?.parse(source);
      // The text knows its lines, as in the editor.
      const line: TextLike = {
        length: source.length,
        slice: (from, to) => source.slice(from, to),
        lineAt: () => ({ from: 0, to: source.length }),
      };
      const regions = quickly(() => findRegions(xml, tree, line));
      expect(findRegions(xml, tree, source)).toEqual(regions);
      const content = regions.filter((r) => r.kind === 'content' && r.direction === 'rtl');
      expect(content).toHaveLength(count);
      expect(new Set(content.map((r) => source.slice(r.from, r.to)))).toEqual(new Set(['نص']));
      // A part of the line, as the editor asks for what is on screen.
      const middle = Math.floor(source.length / 2);
      const part = quickly(() => findRegions(xml, tree, source, middle, middle + 20_000));
      expect(part).toEqual(regions.filter((r) => r.to >= middle && r.from <= middle + 20_000));
    },
  );

  // Issue #32: a sentence with hundreds of tags on one line stays one
  // sentence, however long, and reads the same whatever part of it is on screen.
  it.each([
    ['tags', (i: number) => `نص ${String(i)} <b>كلمة</b> `],
    // English first and Arabic later: the whole sentence reads as its start does.
    [
      'an English start',
      (i: number) => (i < 300 ? `Text <i>${String(i)}</i> ` : `نص <i>${String(i)}</i> `),
    ],
  ])('a sentence with hundreds of %s on one line is one sentence', (_, piece) => {
    const count = 600;
    const body = Array.from({ length: count }, (_, i) => piece(i)).join('');
    const source = `<r>${body}</r>`;
    const tree = xml.parser?.parse(source);
    const all = quickly(() => findRegions(xml, tree, source));
    const content = all.filter((r) => r.kind === 'content');
    expect(content).toHaveLength(1);
    expect(content[0]).toMatchObject({ from: 3, to: 3 + body.length });
    const direction = body.startsWith('Text') ? 'ltr' : 'rtl';
    expect(content[0]?.direction).toBe(direction);
    // Any part of the line, as the editor asks for what is on screen.
    for (const at of [0.3, 0.5, 0.9]) {
      const from = Math.floor(source.length * at);
      const to = from + 300;
      const part = quickly(() => findRegions(xml, tree, source, from, to));
      const inPart = part.filter((r) => r.kind === 'content');
      expect(inPart).toHaveLength(1);
      expect(inPart[0]?.direction).toBe(direction);
      // Units start and end at the same places as in the whole line (away
      // from the two ends of the part, where an element is cut in two).
      const units = (rs: readonly Region[]) =>
        rs.filter((r) => r.kind === 'unit' && r.from >= from + 40 && r.to <= to - 40);
      expect(units(part)).toEqual(units(all));
    }
  });

  it('a row of elements is a sentence only when text is within reach of them', () => {
    const row = (elements: number) => `<r>${'<br/>'.repeat(elements)}نص</r>`;
    const sentence = (source: string, from?: number, to?: number) =>
      regionsOf(xml, source, from, to)
        .filter((r) => r.kind === 'content')
        .map((r) => source.slice(r.from, r.to));
    expect(sentence(row(3))).toEqual(['<br/><br/><br/>نص']);
    // The text is far from the first elements: they are in no sentence, and
    // the sentence still ends with the text.
    const long = row(1000);
    expect(sentence(long)).toHaveLength(1);
    expect(sentence(long)[0]?.endsWith('<br/>نص')).toBe(true);
    expect(regionsOf(xml, long, 0, 3 + 700 * 5)).toEqual([]);
    expect(sentence(long, 3 + 950 * 5)).toEqual([`${'<br/>'.repeat(50)}نص`]);
  });
});

describe('format registry', () => {
  it('finds a format by file name', () => {
    expect(formatForFileName('config.JSON').id).toBe('json');
    expect(formatForFileName('a.b.xml').id).toBe('xml');
    expect(formatForFileName('x.yml').id).toBe('yaml');
    expect(formatForFileName('x.yaml').id).toBe('yaml');
    expect(formatForFileName('README.md').id).toBe('markdown');
    expect(formatForFileName('notes.txt').id).toBe('text');
    expect(formatForFileName('unknown').id).toBe('text');
  });

  it('gives every format with structure a parser and a table', () => {
    for (const format of formats) {
      if (format.id === 'text') continue;
      expect(format.parser, format.id).toBeDefined();
      expect(Object.keys(format.nodes).length, format.id).toBeGreaterThan(0);
      // Every name in the table is a node the parser can produce. A name that
      // stands for another format inside this one (YAML front matter in
      // Markdown) is a node of that format's parser.
      const namesOf = (parser: unknown) =>
        new Set(
          (parser as { nodeSet: { types: { name: string }[] } }).nodeSet.types.map((t) => t.name),
        );
      const names = namesOf(format.parser);
      for (const [name, rule] of Object.entries(format.nodes)) {
        const owner = rule.kind === 'embedded' ? namesOf(rule.format.parser) : names;
        expect(owner, `${format.id}: ${name}`).toContain(name);
      }
    }
  });
});
