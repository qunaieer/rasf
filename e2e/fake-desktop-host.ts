// A stand-in for the desktop app's host (apps/desktop/src/desktop-host.ts),
// installed before the page loads, so the browser tests can drive what only
// the desktop app offers (decision D-024): the settings file,
// recent files, read-only files, files opened from outside, recovery after a
// crash, the close question, the keyboard's language, the window buttons,
// the links and the pictures of the Markdown preview, the files
// of the last session.
//
// Its "disk" lives in the page's localStorage, so it survives a reload: a
// reload without closing is how a test plays a crash.
//
// Tests talk to it through window.fake (see FakeControls).

import type { Page } from '@playwright/test';

export interface FakeFile {
  readonly name: string;
  readonly text: string;
  readonly readOnly?: boolean;
}

export interface FakeSetup {
  /** Files on the fake disk, by name. Their id is their name. */
  readonly files?: readonly FakeFile[];
  /** What the file dialog returns, in order (names on the disk). */
  readonly picks?: readonly string[];
  /** What "Save as" returns, in order (new names). */
  readonly saveAs?: readonly string[];
  /** Names in the recent files, newest first. */
  readonly recent?: readonly string[];
  /** Pictures stored beside the files, by their address as a file writes it. */
  readonly pictures?: readonly string[];
  /** The fonts of the system (D-094); without this the host cannot list them. */
  readonly systemFonts?: readonly { readonly family: string; readonly arabic: boolean }[];
  /**
   * New versions: without this the fake host cannot look for
   * them, like a build without the release key. `version` is what a look
   * finds (none when absent).
   */
  readonly updates?: {
    readonly version?: string;
    readonly portable?: boolean;
    readonly failCheck?: boolean;
    readonly failInstall?: boolean;
    /** The release notes the look finds; a word that is not notes when absent. */
    readonly notes?: string;
  };
}

/** What a test can ask of the fake host inside the page. */
export interface FakeControls {
  disk(): Record<string, string>;
  writes(): string[];
  saveAsAsked(): string[];
  settingsText(): string | null;
  recovery(): string[];
  changeOnDisk(name: string, text: string): void;
  openFromOutside(names: string[]): void;
  setKeyboard(language: 'ar' | 'en'): void;
  setMaximized(maximized: boolean): void;
  requestClose(): Promise<boolean>;
  /** The addresses the window asked the system to open. */
  links(): string[];
  /** The pictures the window asked to read, as "file name: address". */
  picturesAsked(): string[];
  /** What the window last gave to keep for the next start: the names in order, and the one in front. */
  session(): { files: { name: string; state: string }[]; active: number | null };
  /** Takes a file off the fake disk, as another program would. */
  removeFromDisk(name: string): void;
  /** The files the next start is given, as when a file is opened with Rasf from the system. */
  startWith(names: string[]): void;
  /** What the window asked about new versions, in order: "check" and "install". */
  updateCalls(): string[];
}

declare global {
  interface Window {
    fake: FakeControls;
  }
}

/** Installs the fake host for every page load of this test. The setup applies once. */
export async function installFakeHost(page: Page, setup: FakeSetup = {}): Promise<void> {
  await page.addInitScript((setupText: string) => {
    const store = window.localStorage;
    const read = <T>(key: string, fallback: T): T => {
      const text = store.getItem(`fake.${key}`);
      return text === null ? fallback : (JSON.parse(text) as T);
    };
    const write = (key: string, value: unknown): void =>
      store.setItem(`fake.${key}`, JSON.stringify(value));
    if (store.getItem('fake.installed') === null) {
      const given = JSON.parse(setupText) as FakeSetup;
      const disk: Record<string, string> = {};
      const readOnly: string[] = [];
      for (const file of given.files ?? []) {
        disk[file.name] = file.text;
        if (file.readOnly) readOnly.push(file.name);
      }
      write('disk', disk);
      write('readOnly', readOnly);
      write('picks', given.picks ?? []);
      write('saveAs', given.saveAs ?? []);
      write('recent', given.recent ?? []);
      write('writes', []);
      write('saveAsAsked', []);
      write('recovery', {});
      write('pictures', given.pictures ?? []);
      write('links', []);
      write('picturesAsked', []);
      write('updateSetup', given.updates ?? null);
      write('systemFonts', given.systemFonts ?? null);
      write('updateCalls', []);
      store.setItem('fake.installed', '1');
    }

    type File = { id: string; name: string; readOnly?: boolean };
    const fileFor = (name: string): File => ({
      id: name,
      name,
      readOnly: read<string[]>('readOnly', []).includes(name),
    });
    const encoder = new TextEncoder();
    const decoder = new TextDecoder();
    const listeners = <T>() => {
      const set = new Set<(value: T) => void>();
      return {
        add(listener: (value: T) => void) {
          set.add(listener);
          return () => void set.delete(listener);
        },
        emit(value: T) {
          for (const listener of [...set]) listener(value);
        },
      };
    };
    const outside = listeners<{ file: File; kind: 'modified' | 'deleted' }>();
    const opened = listeners<File[]>();
    const keyboard = listeners<'ar' | 'en'>();
    const maximized = listeners<boolean>();
    const languageChange = listeners<'ar' | 'en'>();
    let language: 'ar' | 'en' = 'en';
    let isMaximized = false;
    let closeHandler: (() => Promise<boolean>) | undefined;
    const remember = (name: string): void => {
      write('recent', [name, ...read<string[]>('recent', []).filter((n) => n !== name)]);
    };
    const failure = (file: File | undefined, reason: string, message: string) =>
      Object.assign(new Error(message), { name: 'HostFileError', file, reason });

    const host = {
      pickFile: () => {
        const picks = read<string[]>('picks', []);
        const name = picks.shift();
        write('picks', picks);
        if (name) remember(name);
        return Promise.resolve(name ? fileFor(name) : undefined);
      },
      readFile: (file: File) => {
        const text = read<Record<string, string>>('disk', {})[file.id];
        if (text === undefined) return Promise.reject(failure(file, 'not-found', 'gone'));
        return Promise.resolve(encoder.encode(text));
      },
      writeFile: (file: File, bytes: Uint8Array) => {
        if (read<string[]>('readOnly', []).includes(file.id)) {
          return Promise.reject(failure(file, 'denied', 'read-only'));
        }
        const disk = read<Record<string, string>>('disk', {});
        disk[file.id] = decoder.decode(bytes);
        write('disk', disk);
        write('writes', [...read<string[]>('writes', []), file.id]);
        return Promise.resolve();
      },
      saveFileAs: async (suggested: string, bytes: Uint8Array) => {
        write('saveAsAsked', [...read<string[]>('saveAsAsked', []), suggested]);
        const names = read<string[]>('saveAs', []);
        const name = names.shift();
        write('saveAs', names);
        if (!name) return undefined;
        const file = { id: name, name, readOnly: false };
        await host.writeFile(file, bytes);
        remember(name);
        return file;
      },
      canWrite: (file: File) => !read<string[]>('readOnly', []).includes(file.id),
      setUnsaved: () => undefined,
      watchFile: () => () => undefined,
      onOutsideChange: outside.add,
      getTheme: () => 'light' as const,
      onThemeChange: () => () => undefined,
      setTheme: () => undefined,
      // The language follows the one the window sets, as in the desktop app.
      getLanguage: () => language,
      onLanguageChange: (listener: (value: 'ar' | 'en') => void) => languageChange.add(listener),
      setLanguage: (value: 'ar' | 'en') => {
        if (value === language) return;
        language = value;
        languageChange.emit(value);
      },
      windowControls: {
        minimize: () => undefined,
        toggleMaximize: () => undefined,
        close: () => undefined,
        isMaximized: () => Promise.resolve(isMaximized),
        onMaximizedChange: maximized.add,
      },
      settingsBackend: {
        load: () => Promise.resolve(store.getItem('fake.settingsText') ?? undefined),
        save: (text: string) => {
          store.setItem('fake.settingsText', text);
          return Promise.resolve();
        },
      },
      recentFiles: {
        list: () => {
          const disk = read<Record<string, string>>('disk', {});
          return Promise.resolve(
            read<string[]>('recent', [])
              .map((name, index) => ({ index, name, folder: 'C:\\Fake\\Folder' }))
              .filter((entry) => entry.name in disk),
          );
        },
        open: (entry: { name: string }) => {
          remember(entry.name);
          return Promise.resolve(fileFor(entry.name));
        },
        clear: () => {
          write('recent', []);
          return Promise.resolve();
        },
      },
      recovery: {
        save: (
          slot: string,
          name: string,
          file: File | undefined,
          encoding: string,
          bytes: Uint8Array,
        ) => {
          const all = read<Record<string, unknown>>('recovery', {});
          all[slot] = { name, file: file?.id, encoding, bytes: Array.from(bytes) };
          write('recovery', all);
          return Promise.resolve();
        },
        clear: (slot: string) => {
          const all = read<Record<string, unknown>>('recovery', {});
          write(
            'recovery',
            Object.fromEntries(Object.entries(all).filter(([key]) => key !== slot)),
          );
          return Promise.resolve();
        },
        list: () => {
          const all = read<Record<string, { name: string; file?: string; encoding: string }>>(
            'recovery',
            {},
          );
          return Promise.resolve(
            Object.entries(all).map(([slot, item]) => ({
              slot,
              name: item.name,
              encoding: item.encoding,
              ...(item.file ? { file: fileFor(item.file) } : {}),
            })),
          );
        },
        read: (slot: string) => {
          const all = read<Record<string, { bytes: number[] }>>('recovery', {});
          return Promise.resolve(new Uint8Array(all[slot]?.bytes ?? []));
        },
      },
      onFilesOpened: opened.add,
      takeOpenedFiles: () => {
        const names = read<string[]>('startWith', []);
        write('startWith', []);
        return Promise.resolve(names.map(fileFor));
      },
      keyboardLanguage: { onChange: keyboard.add },
      lastSession: {
        save: (files: { file: File; state: string }[], active: number | undefined) => {
          write('session', {
            files: files.map((entry) => ({ name: entry.file.id, state: entry.state })),
            active: active ?? null,
          });
          return Promise.resolve();
        },
        load: () => {
          const kept = read<{ files: { name: string; state: string }[]; active: number | null }>(
            'session',
            { files: [], active: null },
          );
          // As in the desktop app, a file that is gone is kept in its place.
          const files = kept.files.map((entry) => ({
            file: fileFor(entry.name),
            state: entry.state,
          }));
          const active = kept.active ?? undefined;
          return Promise.resolve(active === undefined ? { files } : { files, active });
        },
      },
      openLink: (address: string) => {
        write('links', [...read<string[]>('links', []), address]);
      },
      // A picture beside a file: one grey dot, for the names on the fake disk.
      readPicture: (file: File, path: string) => {
        write('picturesAsked', [...read<string[]>('picturesAsked', []), `${file.name}: ${path}`]);
        const dot =
          'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
        return Promise.resolve(read<string[]>('pictures', []).includes(path) ? dot : undefined);
      },
      onCloseRequest: (handler: () => Promise<boolean>) => {
        closeHandler = handler;
      },
    };
    type UpdateSetup = NonNullable<FakeSetup['updates']>;
    const systemFonts = read<FakeSetup['systemFonts'] | null>('systemFonts', null);
    if (systemFonts) Object.assign(host, { systemFonts: () => Promise.resolve(systemFonts) });
    const updateSetup = read<UpdateSetup | null>('updateSetup', null);
    const called = (what: string): void =>
      write('updateCalls', [...read<string[]>('updateCalls', []), what]);
    if (updateSetup) {
      Object.assign(host, {
        updates: {
          support: () => Promise.resolve({ check: true, install: updateSetup.portable !== true }),
          check: () => {
            called('check');
            if (updateSetup.failCheck) return Promise.reject(new Error('offline'));
            return Promise.resolve(
              updateSetup.version
                ? { version: updateSetup.version, notes: updateSetup.notes ?? 'Notes' }
                : undefined,
            );
          },
          install: () => {
            called('install');
            return updateSetup.failInstall
              ? Promise.reject(new Error('bad signature'))
              : new Promise<void>(() => undefined);
          },
          releasesPage: 'https://github.com/qunaieer/rasf/releases/latest',
        },
      });
    }
    (window as unknown as { rasfHost: unknown }).rasfHost = host;

    const controls: FakeControls = {
      disk: () => read('disk', {}),
      writes: () => read('writes', []),
      saveAsAsked: () => read('saveAsAsked', []),
      settingsText: () => store.getItem('fake.settingsText'),
      recovery: () => Object.keys(read('recovery', {})),
      changeOnDisk: (name, text) => {
        const disk = read<Record<string, string>>('disk', {});
        disk[name] = text;
        write('disk', disk);
        outside.emit({ file: fileFor(name), kind: 'modified' });
      },
      openFromOutside: (names) => opened.emit(names.map(fileFor)),
      setKeyboard: (language) => keyboard.emit(language),
      setMaximized: (value) => {
        isMaximized = value;
        maximized.emit(value);
      },
      requestClose: () => (closeHandler ? closeHandler() : Promise.resolve(true)),
      links: () => read('links', []),
      session: () => read('session', { files: [], active: null }),
      removeFromDisk: (name) => {
        const disk = read<Record<string, string>>('disk', {});
        write('disk', Object.fromEntries(Object.entries(disk).filter(([key]) => key !== name)));
      },
      picturesAsked: () => read('picturesAsked', []),
      updateCalls: () => read('updateCalls', []),
      startWith: (names) => write('startWith', names),
    };
    window.fake = controls;
  }, JSON.stringify(setup));
}

/** Opens the window with the fake host, without address parameters (so settings are stored). */
export async function openWithFakeHost(page: Page): Promise<void> {
  for (let attempt = 0; ; attempt++) {
    try {
      await page.goto('/', { timeout: 8000 });
      await page.waitForFunction(() => 'rasf' in window, undefined, { timeout: 8000 });
      break;
    } catch (error) {
      if (attempt >= 2) throw error;
    }
  }
  await page.evaluate(() => window.rasf.ready);
  // The first start of an app with nothing stored asks for the language of
  // the window (decision D-074). These tests are about files: answer it.
  const question = page.locator('#first-run .first-run-choice[data-language="en"]');
  if ((await question.count()) > 0) await question.click();
}
