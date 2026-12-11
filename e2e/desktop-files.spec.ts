// Files and storage as the desktop app offers them (decision
// D-024), driven through a fake desktop host (fake-desktop-host.ts): the
// settings file, recent files, the same file opened twice, read-only files,
// Save all, new files of a format, reopening a closed tab, files opened from
// outside, outside changes with Compare, recovery after a crash, the close
// question, the keyboard's language and the maximise button.
// Chromium only (decision D-028).

import { expect, test, type Page } from '@playwright/test';
import { installFakeHost, openWithFakeHost } from './fake-desktop-host.ts';
import { openPage, tabNames } from './support.ts';

const dialog = (page: Page) => page.locator('#dialog');
const unsaved = (page: Page) => page.evaluate(() => window.rasf.editor.status.unsaved);
const text = (page: Page) => page.evaluate(() => window.rasf.editor.text);

async function openCommand(page: Page, title: string): Promise<void> {
  await page.keyboard.press('Control+Shift+P');
  await page.keyboard.type(title);
  await page.keyboard.press('Enter');
}

test.describe('settings file (D-024)', () => {
  test('settings are kept by the host and come back after a restart', async ({ page }) => {
    await installFakeHost(page);
    await openWithFakeHost(page);
    // The first thing kept is the answer to the question of the first start (D-074).
    expect(await page.evaluate(() => window.fake.settingsText())).toContain('"language": "en"');
    expect(await page.evaluate(() => window.fake.settingsText())).toContain(
      '"showInvisibles": false',
    );
    await page.evaluate(() => window.rasf.app.settings.set({ showInvisibles: true }));
    await expect
      .poll(() => page.evaluate(() => window.fake.settingsText()))
      .toContain('"showInvisibles": true');
    await page.reload();
    await page.evaluate(() => window.rasf.ready);
    expect(await page.evaluate(() => window.rasf.app.settings.value['showInvisibles'])).toBe(true);
  });
});

test.describe('opening files', () => {
  test('the empty window lists the recent files; one click opens one', async ({ page }) => {
    await installFakeHost(page, {
      files: [
        { name: 'notes.md', text: '# ملاحظات\n' },
        { name: 'data.json', text: '{"a": 1}\n' },
        { name: 'gone.yaml', text: 'a: 1\n' },
      ],
      recent: ['data.json', 'notes.md', 'missing.txt'],
    });
    await openWithFakeHost(page);
    const items = page.locator('#empty-recent .recent-name');
    await expect(items).toHaveText(['data.json', 'notes.md']);
    await page.locator('#empty-recent .recent-file').first().click();
    expect(await tabNames(page)).toEqual(['data.json']);
    expect(await text(page)).toBe('{"a": 1}\n');
    // The command box offers them too.
    await openCommand(page, 'Open recent: notes');
    expect(await tabNames(page)).toEqual(['data.json', 'notes.md']);
  });

  test('the same file opened twice shows its tab', async ({ page }) => {
    await installFakeHost(page, {
      files: [{ name: 'a.json', text: '{}' }],
      picks: ['a.json', 'a.json'],
    });
    await openWithFakeHost(page);
    await page.keyboard.press('Control+o');
    await expect.poll(() => tabNames(page)).toEqual(['a.json']);
    await page.keyboard.press('Control+n');
    await page.keyboard.press('Control+o');
    await expect.poll(() => tabNames(page)).toEqual(['a.json', 'Untitled']);
    await expect(page.locator('#tabs .tab[aria-selected="true"] .tab-name')).toHaveText('a.json');
  });

  test('files opened from outside the window open in tabs', async ({ page }) => {
    await installFakeHost(page, {
      files: [
        { name: 'one.json', text: '{"n": 1}' },
        { name: 'two.xml', text: '<a>نص</a>' },
      ],
    });
    await openWithFakeHost(page);
    await page.evaluate(() => window.fake.openFromOutside(['one.json', 'two.xml']));
    await expect.poll(() => tabNames(page)).toEqual(['one.json', 'two.xml']);
    // Again: the open tab is shown, not a second one.
    await page.evaluate(() => window.fake.openFromOutside(['one.json']));
    await expect.poll(() => tabNames(page)).toEqual(['one.json', 'two.xml']);
  });

  test('a read-only file says so, and saving asks for another place', async ({ page }) => {
    await installFakeHost(page, {
      files: [{ name: 'locked.json', text: '{"a": 1}' }].map((f) => ({ ...f, readOnly: true })),
      picks: ['locked.json'],
      saveAs: ['copy.json'],
    });
    await openWithFakeHost(page);
    await page.keyboard.press('Control+o');
    await expect(page.locator('#notice-text')).toHaveText(
      '“locked.json” is read-only. Saving asks for another place.',
    );
    // The notice offers the way out; put away, the status bar keeps the word.
    await expect(page.locator('#notice-save-as')).toHaveText('Save as…');
    await page.locator('#notice-dismiss').click();
    await expect(page.locator('#notice')).toBeHidden();
    await expect(page.locator('#status-readonly')).toHaveText('Read-only');
    await page.evaluate(() => window.rasf.editor.select(1));
    await page.keyboard.type(' ');
    await page.keyboard.press('Control+s');
    await expect.poll(() => tabNames(page)).toEqual(['copy.json']);
    const disk = await page.evaluate(() => window.fake.disk());
    expect(disk['locked.json']).toBe('{"a": 1}');
    expect(disk['copy.json']).toBe('{ "a": 1}');
    expect(await page.evaluate(() => window.fake.saveAsAsked())).toEqual(['locked.json']);
    // The copy can be written: the word is gone.
    await expect(page.locator('#status-readonly')).toBeHidden();
  });
});

test.describe('tabs and saving', () => {
  test('Save all writes every changed file; a new one asks for a place', async ({ page }) => {
    await installFakeHost(page, {
      files: [
        { name: 'a.json', text: '{}' },
        { name: 'b.md', text: 'نص' },
      ],
      picks: ['a.json', 'b.md'],
      saveAs: ['new.txt'],
    });
    await openWithFakeHost(page);
    for (let i = 0; i < 2; i++) {
      await page.keyboard.press('Control+o');
      await expect.poll(() => tabNames(page)).toHaveLength(i + 1);
      await page.evaluate(() => window.rasf.editor.select(window.rasf.editor.length));
      await page.keyboard.type('!');
    }
    await page.keyboard.press('Control+n');
    await page.keyboard.type('جديد');
    await page.keyboard.press('Control+Alt+s');
    await expect
      .poll(() => page.evaluate(() => window.fake.writes()))
      .toEqual(['a.json', 'b.md', 'new.txt']);
    const disk = await page.evaluate(() => window.fake.disk());
    expect(disk).toMatchObject({ 'a.json': '{}!', 'b.md': 'نص!', 'new.txt': 'جديد' });
    expect(
      await page.evaluate(() => window.rasf.app.docs.some((d) => d.editor.status.unsaved)),
    ).toBe(false);
  });

  test('a new file of a chosen format suggests its ending when saved', async ({ page }) => {
    await installFakeHost(page, { saveAs: ['items.json'] });
    await openWithFakeHost(page);
    await openCommand(page, 'New JSON file');
    await expect(page.locator('#status-format')).toHaveText('JSON');
    await page.keyboard.type('[1]');
    await page.keyboard.press('Control+s');
    expect(await page.evaluate(() => window.fake.saveAsAsked())).toEqual(['untitled.json']);
    await expect.poll(() => tabNames(page)).toEqual(['items.json']);
  });

  test('a closed tab can be opened again', async ({ page }) => {
    await installFakeHost(page, {
      files: [{ name: 'a.json', text: '{"x": 1}' }],
      picks: ['a.json'],
    });
    await openWithFakeHost(page);
    await page.keyboard.press('Control+o');
    await expect.poll(() => tabNames(page)).toEqual(['a.json']);
    await page.keyboard.press('Control+w');
    await expect(page.locator('#empty')).toBeVisible();
    await page.keyboard.press('Control+Shift+t');
    await expect.poll(() => tabNames(page)).toEqual(['a.json']);
    expect(await text(page)).toBe('{"x": 1}');
  });
});

test.describe('outside changes', () => {
  test('reload, keep mine, or compare side by side', async ({ page }) => {
    await installFakeHost(page, {
      files: [{ name: 'a.json', text: '{\n  "الاسم": "أحمد",\n  "n": 1\n}\n' }],
      picks: ['a.json'],
    });
    await openWithFakeHost(page);
    await page.keyboard.press('Control+o');
    await expect.poll(() => tabNames(page)).toEqual(['a.json']);
    await page.evaluate(() =>
      window.fake.changeOnDisk('a.json', '{\n  "الاسم": "سارة",\n  "n": 1\n}\n'),
    );
    await expect(page.locator('#notice-text')).toHaveText(
      'This file was changed by another program.',
    );
    await expect(page.locator('#notice-reload')).toBeVisible();
    await expect(page.locator('#notice-dismiss')).toHaveText('Keep mine');

    await page.locator('#notice-compare').click();
    await expect(page.locator('#compare-page')).toBeVisible();
    // The line that was replaced stands beside the line that replaced it.
    const changed = page.locator('#compare-table tr[data-change="changed"]');
    await expect(changed).toHaveCount(1);
    await expect(changed.locator('.cmp-text.removed')).toHaveText('  "الاسم": "أحمد",');
    await expect(changed.locator('.cmp-text.added')).toHaveText('  "الاسم": "سارة",');
    // The words that differ are marked, and each side has its sign.
    await expect(changed.locator('.cmp-text.removed .cmp-part')).toHaveText('أحمد');
    await expect(changed.locator('.cmp-text.added .cmp-part')).toHaveText('سارة');
    await expect(changed.locator('.cmp-sign')).toHaveText(['−', '+']);
    await expect(page.locator('#compare-summary')).toHaveText(
      'Lines only in your version: 1. Lines only on disk: 1.',
    );
    // Arabic reads as in the file: the key is to the left of its value.
    const key = await changed.locator('.cmp-text.removed bdi').first().boundingBox();
    const value = await changed.locator('.cmp-text.removed bdi').nth(1).boundingBox();
    expect(key && value && key.x + key.width <= value.x + 1).toBe(true);
    // Keep mine: the text stays, the notice goes.
    await page.locator('#compare-keep').click();
    await expect(page.locator('#compare-page')).toBeHidden();
    await expect(page.locator('#notice')).toBeHidden();
    expect(await text(page)).toContain('أحمد');

    // Changed again; this time reload.
    await page.evaluate(() => window.fake.changeOnDisk('a.json', '{"x": "جديد"}\n'));
    await page.locator('#notice-compare').click();
    await page.locator('#compare-reload').click();
    await expect.poll(() => text(page)).toBe('{"x": "جديد"}\n');
    expect(await unsaved(page)).toBe(false);
  });
});

test.describe('recovery after a crash', () => {
  test('unsaved work comes back after a crash, as unsaved changes of its file', async ({
    page,
  }) => {
    await installFakeHost(page, {
      files: [{ name: 'a.json', text: '{"a": 1}' }],
      picks: ['a.json'],
    });
    await openWithFakeHost(page);
    await page.keyboard.press('Control+o');
    await expect.poll(() => tabNames(page)).toEqual(['a.json']);
    await page.evaluate(() => window.rasf.editor.select(7));
    await page.keyboard.type(', "ب": 2');
    await page.keyboard.press('Control+n');
    await page.keyboard.type('مسودة');
    // A copy is kept a moment after typing stops; never in the file itself.
    await expect.poll(() => page.evaluate(() => window.fake.recovery().length)).toBe(2);
    expect((await page.evaluate(() => window.fake.disk()))['a.json']).toBe('{"a": 1}');

    // A crash: the page goes away without closing.
    await page.reload();
    await page.evaluate(() => window.rasf.ready);
    await expect(dialog(page).locator('h2')).toHaveText('Restore unsaved changes?');
    // The question lists the files, one per row; one of them was never saved.
    await expect(dialog(page).locator('.dialog-files .dialog-file-name')).toHaveText([
      'a.json',
      'Untitled',
    ]);
    await expect(dialog(page).locator('.dialog-files li').nth(1)).toContainText('never saved');
    await dialog(page).getByRole('button', { name: 'Restore', exact: true }).click();
    await expect.poll(() => tabNames(page)).toEqual(['a.json', 'Untitled']);
    await page.locator('#tabs .tab').first().click();
    expect(await text(page)).toBe('{"a": 1, "ب": 2}');
    expect(await unsaved(page)).toBe(true);
    // The disk version is one undo away.
    await page.keyboard.press('Control+z');
    expect(await text(page)).toBe('{"a": 1}');
    await page.locator('#tabs .tab').nth(1).click();
    expect(await text(page)).toBe('مسودة');
  });

  test('"Don’t restore" drops the copies; a normal close leaves none', async ({ page }) => {
    await installFakeHost(page, { saveAs: [] });
    await openWithFakeHost(page);
    await page.keyboard.press('Control+n');
    await page.keyboard.type('x');
    await expect.poll(() => page.evaluate(() => window.fake.recovery().length)).toBe(1);
    await page.reload();
    await page.evaluate(() => window.rasf.ready);
    await dialog(page).getByRole('button', { name: 'Don’t restore' }).click();
    await expect.poll(() => page.evaluate(() => window.fake.recovery().length)).toBe(0);
    expect(await tabNames(page)).toEqual([]);

    // Work, then close the window choosing "Don't save": nothing is left.
    await page.keyboard.press('Control+n');
    await page.keyboard.type('y');
    await expect.poll(() => page.evaluate(() => window.fake.recovery().length)).toBe(1);
    const closing = page.evaluate(() => window.fake.requestClose());
    await dialog(page).getByRole('button', { name: 'Don’t save' }).click();
    expect(await closing).toBe(true);
    expect(await page.evaluate(() => window.fake.recovery())).toEqual([]);
  });
});

test.describe('closing the window', () => {
  test('one question for all unsaved files: save all, don’t save, or cancel', async ({ page }) => {
    await installFakeHost(page, {
      files: [{ name: 'a.json', text: '{}' }],
      picks: ['a.json'],
    });
    await openWithFakeHost(page);
    // Nothing unsaved: it closes without asking.
    expect(await page.evaluate(() => window.fake.requestClose())).toBe(true);

    await page.keyboard.press('Control+o');
    await expect.poll(() => tabNames(page)).toEqual(['a.json']);
    await page.keyboard.type('1');
    await page.keyboard.press('Control+n');
    await page.keyboard.type('2');

    let closing = page.evaluate(() => window.fake.requestClose());
    await expect(dialog(page).locator('h2')).toHaveText('Close the window?');
    await expect(dialog(page).locator('.dialog-files .dialog-file-name')).toHaveText([
      'a.json',
      'Untitled',
    ]);
    await expect(dialog(page).locator('p')).toHaveText(
      'Files with unsaved changes: 2. Save them before closing?',
    );
    await dialog(page).getByRole('button', { name: 'Cancel' }).click();
    expect(await closing).toBe(false);

    // Save all: the new file has no place and the user cancels "Save as": stay open.
    closing = page.evaluate(() => window.fake.requestClose());
    await dialog(page).getByRole('button', { name: 'Save all' }).click();
    expect(await closing).toBe(false);
    expect((await page.evaluate(() => window.fake.disk()))['a.json']).toBe('1{}');
  });
});

test.describe('the window', () => {
  test('the sign shows the language typing gives: the word at the caret, else the system (D-098)', async ({
    page,
  }) => {
    await installFakeHost(page);
    await openWithFakeHost(page);
    await page.keyboard.press('Control+n');
    const sign = page.locator('#status-keyboard');
    // Where the caret touches no word, the keyboard of the system, before any key.
    await page.evaluate(() => window.fake.setKeyboard('ar'));
    await expect(sign).toHaveText('ع');
    // In an English word, English is typed, whatever the system's keyboard is.
    await page.keyboard.insertText('word');
    await expect(sign).toHaveText('EN');
    await expect(sign).toHaveAttribute('aria-label', 'Typing gives English');
    await page.keyboard.press('Enter');
    await expect(sign).toHaveText('ع');
    // In an Arabic word, Arabic, also when the system's keyboard goes to English.
    await page.keyboard.insertText('كلمة');
    // (Moved there, not just typed: a change of the keyboard right after
    // typing is the writer's own choice and wins, D-060.)
    await page.evaluate(() => window.rasf.editor.select(window.rasf.editor.text.length - 1));
    await page.evaluate(() => window.fake.setKeyboard('en'));
    await expect(sign).toHaveText('ع');
    // The caret back in the English word.
    await page.evaluate(() => window.rasf.editor.select(2));
    await expect(sign).toHaveText('EN');
    await page.keyboard.press('Control+End');
    await page.keyboard.press('Enter');
    await expect(sign).toHaveText('EN');
    // The switch on Arabic: Arabic everywhere.
    await page.evaluate(() => window.rasf.app.settings.set({ typingLanguage: 'arabic' }));
    await expect(sign).toHaveText('ع');
  });

  test('the maximise button says Restore while the window is maximised', async ({ page }) => {
    await installFakeHost(page);
    await openWithFakeHost(page);
    const middle = page.locator('.winctl .win-button').nth(1);
    await expect(middle).toHaveAttribute('aria-label', 'Maximise');
    await page.evaluate(() => window.fake.setMaximized(true));
    await expect(middle).toHaveAttribute('aria-label', 'Restore down');
    await page.evaluate(() => window.fake.setMaximized(false));
    await expect(middle).toHaveAttribute('aria-label', 'Maximise');
  });
});

test.describe('the browser page', () => {
  test('a file dropped on the window opens in a tab', async ({ page }) => {
    await openPage(page);
    await page.evaluate(() => {
      const transfer = new DataTransfer();
      transfer.items.add(
        new File(['{"مدينة": "الرياض"}'], 'city.json', { type: 'application/json' }),
      );
      window.dispatchEvent(new DragEvent('drop', { dataTransfer: transfer, cancelable: true }));
    });
    await expect.poll(() => tabNames(page)).toEqual(['city.json']);
    expect(await text(page)).toBe('{"مدينة": "الرياض"}');
    await expect(page.locator('#status-format')).toHaveText('JSON');
  });
});

test.describe('the Markdown preview on the desktop', () => {
  test('a picture stored beside the file is shown at once; a link is opened by the system', async ({
    page,
  }) => {
    const source = [
      '![شعار](images/logo.png)',
      '',
      '![gone](missing.png)',
      '',
      'اقرأ [الدليل](https://example.org/guide).',
      '',
    ].join('\n');
    await installFakeHost(page, {
      files: [{ name: 'guide.md', text: source }],
      picks: ['guide.md'],
      pictures: ['images/logo.png'],
    });
    await openWithFakeHost(page);
    await page.keyboard.press('Control+o');
    await expect.poll(() => tabNames(page)).toEqual(['guide.md']);
    await page.evaluate(() => window.rasf.app.settings.set({ showPreview: true }));
    const sheet = page.locator('.doc:not([hidden]) .preview-page');

    // The picture beside the file: no button, nothing to ask for.
    const picture = sheet.locator('.preview-picture').first();
    await expect(picture.locator('img')).toHaveAttribute('alt', 'شعار');
    await expect(picture).toHaveAttribute('data-state', 'shown');
    await expect(sheet.locator('.preview-picture-show')).toHaveCount(0);
    // The host was asked for it by the file it is written in, never by a whole path.
    expect(await page.evaluate(() => window.fake.picturesAsked())).toContain(
      'guide.md: images/logo.png',
    );
    // One that is not there says so.
    await expect(sheet.locator('.preview-picture').nth(1)).toContainText('not found');
    await expect(sheet.locator('.preview-picture').nth(1).locator('img')).toHaveCount(0);

    // Typing in the file does not read the picture again.
    const asked = (await page.evaluate(() => window.fake.picturesAsked())).length;
    await page.evaluate(() => {
      window.rasf.editor.focus();
      window.rasf.editor.select(window.rasf.editor.length);
    });
    await page.keyboard.insertText('نص');
    await expect(sheet).toContainText('نص');
    await expect(picture.locator('img')).toHaveCount(1);
    expect((await page.evaluate(() => window.fake.picturesAsked())).length).toBe(asked);

    // The link: the system is asked to open it; the window goes nowhere.
    await sheet.locator('a').click();
    expect(await page.evaluate(() => window.fake.links())).toEqual(['https://example.org/guide']);
    expect(page.url()).toContain('localhost');
  });
});

test.describe('the files of the last session (decision D-066)', () => {
  const FILES = [
    { name: 'notes.md', text: '# ملاحظات\n\nسطر أول\nسطر ثان\n' },
    { name: 'data.json', text: '{"اسم": "قيمة"}\n' },
    { name: 'page.xml', text: '<a>نص</a>\n' },
  ];
  const restart = async (page: Page): Promise<void> => {
    await page.reload();
    await page.evaluate(() => window.rasf.ready);
  };
  /** Opens the three files, in this order. */
  async function openAll(page: Page): Promise<void> {
    await installFakeHost(page, { files: FILES, picks: FILES.map((file) => file.name) });
    await openWithFakeHost(page);
    for (const [index, file] of FILES.entries()) {
      await page.keyboard.press('Control+o');
      await expect.poll(() => tabNames(page)).toHaveLength(index + 1);
      expect((await tabNames(page))[index]).toBe(file.name);
    }
  }
  const kept = (page: Page) => page.evaluate(() => window.fake.session());

  test('the tabs come back in their order, with the one in front, each in its mode and with its caret', async ({
    page,
  }) => {
    await openAll(page);
    // The second file in front, in Right mode, its caret after the key.
    await page.locator('#tabs .tab').nth(1).click();
    await page.evaluate(() => {
      window.rasf.editor.setDirectionMode('right');
      window.rasf.editor.select(6);
    });
    await expect
      .poll(async () => (await kept(page)).files.map((file) => file.name))
      .toEqual(['notes.md', 'data.json', 'page.xml']);
    await expect.poll(async () => (await kept(page)).active).toBe(1);
    await expect
      .poll(async () => (await kept(page)).files[1]?.state)
      .toBe('{"mode":"right","head":6}');

    // The file is changed by another program while the app is closed.
    await page.evaluate(() => window.fake.changeOnDisk('notes.md', '# ملاحظات جديدة\n'));
    await restart(page);
    await expect.poll(() => tabNames(page)).toEqual(['notes.md', 'data.json', 'page.xml']);
    await expect(page.locator('#tabs .tab[aria-selected="true"]')).toContainText('data.json');
    expect(await text(page)).toBe('{"اسم": "قيمة"}\n');
    expect(await page.evaluate(() => window.rasf.editor.directionMode)).toBe('right');
    expect(await page.evaluate(() => window.rasf.editor.selection.head)).toBe(6);
    // Nothing is unsaved, and nothing was written: the files were only read.
    expect(await unsaved(page)).toBe(false);
    expect(await page.evaluate(() => window.fake.writes())).toEqual([]);
    // The other files kept their own mode, and are read as they are on the disk now.
    await page.locator('#tabs .tab').first().click();
    await expect.poll(() => text(page)).toBe('# ملاحظات جديدة\n');
    expect(await page.evaluate(() => window.rasf.editor.directionMode)).toBe('auto');
  });

  test('the window goes straight to the tab in front, or to the file it was started with, never through the others', async ({
    page,
  }) => {
    await openAll(page);
    await page.locator('#tabs .tab').nth(1).click();
    await expect.poll(async () => (await kept(page)).active).toBe(1);
    // Every tab that is ever in front during the start, in order.
    await page.addInitScript(() => {
      const fronts: string[] = [];
      (window as unknown as { fronts: string[] }).fronts = fronts;
      const look = (): void => {
        const name = document.querySelector('#tabs .tab[aria-selected="true"] .tab-name');
        const shown = name?.textContent ?? '';
        if (shown && fronts[fronts.length - 1] !== shown) fronts.push(shown);
      };
      new MutationObserver(look).observe(document, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: ['aria-selected'],
      });
    });
    const fronts = () => page.evaluate(() => (window as unknown as { fronts: string[] }).fronts);

    await restart(page);
    await expect.poll(() => tabNames(page)).toEqual(['notes.md', 'data.json', 'page.xml']);
    expect(await text(page)).toBe('{"اسم": "قيمة"}\n');
    expect(await fronts()).toEqual(['data.json']);
    // The others were read behind it.
    await page.locator('#tabs .tab').nth(2).click();
    await expect.poll(() => text(page)).toBe('<a>نص</a>\n');

    // Started with a file, as from the system's "Open with": that file is in
    // front at once, behind it the tabs of the last session.
    await page.evaluate(() => window.fake.startWith(['notes.md']));
    await restart(page);
    await expect.poll(() => tabNames(page)).toEqual(['notes.md', 'data.json', 'page.xml']);
    await expect.poll(() => text(page)).toBe('# ملاحظات\n\nسطر أول\nسطر ثان\n');
    expect(await fronts()).toEqual(['notes.md']);
  });

  test('a closed tab does not come back; a file that is gone keeps a struck-through tab; a new file that was never saved is not kept', async ({
    page,
  }) => {
    await openAll(page);
    // Close the last tab; open a new file and type in it; save nothing.
    await page.locator('#tabs .tab').nth(2).click();
    await page.keyboard.press('Control+w');
    await expect.poll(() => tabNames(page)).toEqual(['notes.md', 'data.json']);
    await page.keyboard.press('Control+n');
    await expect
      .poll(async () => (await kept(page)).files.map((file) => file.name))
      .toEqual(['notes.md', 'data.json']);
    // The new file is in front: none of the kept files is.
    await expect.poll(async () => (await kept(page)).active).toBeNull();

    // The first file is deleted while the app is closed: its tab stays, struck
    // through, and says why when it is in front. Nothing is asked.
    await page.evaluate(() => window.fake.removeFromDisk('notes.md'));
    await restart(page);
    await expect.poll(() => tabNames(page)).toEqual(['notes.md', 'data.json']);
    await expect(dialog(page)).toBeHidden();
    const gone = page.locator('#tabs .tab').first();
    await expect(gone).toHaveClass(/missing/);
    await expect(gone).toContainText('(not found)');
    await gone.click();
    const missing = page.locator('.doc:not([hidden]) .doc-missing');
    await expect(missing.locator('h2')).toHaveText('This file is not in its place');
    await expect(page.locator('.doc:not([hidden]) .cm-editor')).toBeHidden();
    // Save does nothing for it; it stays in the session.
    await page.keyboard.press('Control+s');
    expect(await page.evaluate(() => window.fake.saveAsAsked())).toEqual([]);
    await expect
      .poll(async () => (await kept(page)).files.map((file) => file.name))
      .toEqual(['notes.md', 'data.json']);

    // The file is back (a drive connected again): Try again reads it.
    await page.evaluate(() => window.fake.changeOnDisk('notes.md', '# عادت\n'));
    await missing.getByRole('button', { name: 'Try again' }).click();
    await expect.poll(() => text(page)).toBe('# عادت\n');
    await expect(gone).not.toHaveClass(/missing/);

    // Gone again at the next start: Close tab takes it out of the session.
    await page.evaluate(() => window.fake.removeFromDisk('notes.md'));
    await restart(page);
    await page.locator('#tabs .tab').first().click();
    await missing.getByRole('button', { name: 'Close tab' }).click();
    await expect.poll(() => tabNames(page)).toEqual(['data.json']);
    await expect
      .poll(async () => (await kept(page)).files.map((file) => file.name))
      .toEqual(['data.json']);
  });

  test('a file opened from outside at the same start ends in front of them', async ({ page }) => {
    await openAll(page);
    await expect.poll(async () => (await kept(page)).files.length).toBe(3);
    await restart(page);
    await expect.poll(() => tabNames(page)).toHaveLength(3);
    // As a second start with a file would hand it over.
    await page.evaluate(() => window.fake.openFromOutside(['data.json']));
    await expect(page.locator('#tabs .tab[aria-selected="true"]')).toContainText('data.json');
    expect(await tabNames(page)).toEqual(['notes.md', 'data.json', 'page.xml']);
  });

  test('after a crash the unsaved work goes back into the reopened tab', async ({ page }) => {
    await openAll(page);
    await page.locator('#tabs .tab').nth(1).click();
    await page.evaluate(() => window.rasf.editor.select(15));
    await page.keyboard.insertText(' ');
    await expect.poll(() => page.evaluate(() => window.fake.recovery().length)).toBe(1);
    await expect.poll(async () => (await kept(page)).files.length).toBe(3);
    await restart(page);
    await expect(dialog(page).locator('h2')).toHaveText('Restore unsaved changes?');
    await dialog(page).getByRole('button', { name: 'Restore', exact: true }).click();
    // Three tabs, not four: the work went into the tab of its file.
    await expect.poll(() => tabNames(page)).toEqual(['notes.md', 'data.json', 'page.xml']);
    await page.locator('#tabs .tab').nth(1).click();
    expect(await text(page)).toBe('{"اسم": "قيمة"} \n');
    expect(await unsaved(page)).toBe(true);
  });

  test('a setting turns it off, and it is offered only where the host keeps the session', async ({
    page,
  }) => {
    await openAll(page);
    await expect.poll(async () => (await kept(page)).files.length).toBe(3);
    await page.keyboard.press('Control+Comma');
    await page.locator('#set-section-editing').click();
    const toggle = page.locator('#set-restoreSession');
    await expect(toggle).toHaveAttribute('aria-checked', 'true');
    await toggle.click();
    await expect
      .poll(() => page.evaluate(() => window.fake.settingsText()))
      .toContain('"restoreSession": false');
    await restart(page);
    await page.waitForTimeout(600);
    expect(await tabNames(page)).toEqual([]);
    await expect(page.locator('#empty')).toBeVisible();
  });

  test('in a browser tab there is no such setting', async ({ page }) => {
    await openPage(page, 'json/content.json');
    await page.keyboard.press('Control+Comma');
    await page.locator('#set-section-editing').click();
    await expect(page.locator('#set-pasteOffer')).toBeVisible();
    await expect(page.locator('#set-restoreSession')).toHaveCount(0);
  });
});
