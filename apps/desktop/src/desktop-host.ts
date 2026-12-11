// The desktop implementation of the page's host, talking to the Rust side of
// the Tauri app (src-tauri/src/lib.rs).
//
// The Rust side owns the native dialogs and the file system. It only reads and
// writes files the user chose (in its dialogs, by dropping them on the window,
// by opening them with Rasf from the system, or from the recent files); the
// page refers to them by an opaque number, never by path (decision D-020).
//
// On top of the editor's Host it offers what the window uses when present
// (PageHost in apps/web/src/app/app.ts): the settings file and portable mode
// (decision D-024), the recent files, copies of unsaved work for recovery
// after a crash, files opened from outside, the keyboard's language, the
// window buttons and the question before closing.

import { invoke, type InvokeArgs, type InvokeOptions } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { getCurrentWindow } from '@tauri-apps/api/window';
import {
  HostFileError,
  Listeners,
  type Host,
  type HostFile,
  type InterfaceLanguage,
  type OutsideChange,
  type OutsideChangeKind,
  type Theme,
  type Unsubscribe,
} from '@rasf/editor/host';

/** The error shape returned by every Rust file command. */
interface FileErrorPayload {
  readonly reason: 'not-found' | 'denied' | 'failed';
  readonly message: string;
}

interface FileChangedPayload {
  readonly id: string;
  readonly kind: OutsideChangeKind;
}

interface RecentFile {
  readonly index: number;
  readonly name: string;
  readonly folder: string;
}

interface RecoveredWork {
  readonly slot: string;
  readonly name: string;
  readonly encoding?: string;
  readonly file?: HostFile;
}

type KeyboardLanguage = 'ar' | 'en';

/** Where the page's settings text was kept before the settings file existed. */
const OLD_SETTINGS_KEY = 'rasf.settings';

/**
 * Runs writes of one file one after another. The Rust side writes away from
 * the window's thread, where two writes could otherwise finish in the wrong
 * order and leave the older text in the file.
 */
function inTurn(): (write: () => Promise<unknown>) => Promise<void> {
  let last: Promise<unknown> = Promise.resolve();
  return (write) => {
    const next = last.then(write, write);
    last = next.catch(() => undefined);
    return next.then(() => undefined);
  };
}

export class DesktopHost implements Host {
  readonly #files = new Map<string, HostFile>();
  readonly #settingsInTurn = inTurn();
  readonly #sessionInTurn = inTurn();
  readonly #watched = new Map<string, number>();
  readonly #outside = new Listeners<OutsideChange>();
  readonly #themeListeners = new Listeners<Theme>();
  readonly #languageListeners = new Listeners<InterfaceLanguage>();
  readonly #darkQuery: MediaQueryList;
  #themeOverride: Theme | undefined;
  #language: InterfaceLanguage;
  #unsaved = false;
  #listening = false;
  #closeHandler: (() => Promise<boolean>) | undefined;

  constructor() {
    // Nothing here may call into Tauri: this runs before the page has loaded.
    this.#darkQuery = window.matchMedia('(prefers-color-scheme: dark)');
    this.#darkQuery.addEventListener('change', () => {
      if (this.#themeOverride === undefined) this.#themeListeners.emit(this.getTheme());
    });
    this.#language = navigator.language.toLowerCase().startsWith('ar') ? 'ar' : 'en';
  }

  /**
   * On Windows the window has no system frame: the page's strip is the title
   * bar and draws these three buttons. Closing goes through the
   * same question about unsaved changes as any other way of closing.
   */
  /**
   * Linux: WebKitGTK draws the interface's Naskh face with its dots out of
   * place at small sizes, so the interface takes IBM Plex Sans Arabic (D-088).
   */
  readonly sansInterfaceArabic = /Linux/.test(navigator.userAgent);

  /** macOS: the system's three buttons sit over the strip's left end (D-087). */
  readonly systemButtonsOnStrip = /Mac/.test(navigator.platform);

  readonly windowControls = /Windows/.test(navigator.userAgent)
    ? {
        minimize: (): void => void getCurrentWindow().minimize(),
        toggleMaximize: (): void => void getCurrentWindow().toggleMaximize(),
        close: (): void => void getCurrentWindow().close(),
        isMaximized: (): Promise<boolean> => getCurrentWindow().isMaximized(),
        onMaximizedChange: (listener: (maximized: boolean) => void): Unsubscribe => {
          let last: boolean | undefined;
          let active = true;
          const stop = getCurrentWindow().onResized(() => {
            void getCurrentWindow()
              .isMaximized()
              .then((maximized) => {
                if (!active || maximized === last) return;
                last = maximized;
                listener(maximized);
              });
          });
          return () => {
            active = false;
            void stop.then((unlisten) => unlisten());
          };
        },
      }
    : undefined;

  /** True while any open file has unsaved changes. */
  get unsaved(): boolean {
    return this.#unsaved;
  }

  // --- Files ---------------------------------------------------------------

  async pickFile(): Promise<HostFile | undefined> {
    const file = await call<HostFile | null>(undefined, 'pick_file');
    return file ? this.#remember(file) : undefined;
  }

  async readFile(file: HostFile): Promise<Uint8Array> {
    // Whether it can be written may have changed since it was chosen.
    this.#remember(await call<HostFile>(file, 'file_info', { id: file.id }));
    const buffer = await call<ArrayBuffer>(file, 'read_file', { id: file.id });
    return new Uint8Array(buffer);
  }

  async writeFile(file: HostFile, bytes: Uint8Array): Promise<void> {
    // Raw bytes travel as the request body; the file number goes in a header.
    await call<null>(file, 'write_file', bytes, { headers: { 'x-file-id': file.id } });
  }

  async saveFileAs(suggestedName: string, bytes: Uint8Array): Promise<HostFile | undefined> {
    const file = await call<HostFile | null>(undefined, 'choose_save_path', { suggestedName });
    if (!file) return undefined;
    await this.writeFile(file, bytes);
    return this.#remember({ ...file, readOnly: false });
  }

  /** A read-only file is saved elsewhere ("Save as"). */
  canWrite(file: HostFile): boolean {
    return !(this.#files.get(file.id) ?? file).readOnly;
  }

  // --- Unsaved state -------------------------------------------------------

  setUnsaved(unsaved: boolean): void {
    this.#unsaved = unsaved;
  }

  // --- Outside changes -----------------------------------------------------

  watchFile(file: HostFile): Unsubscribe {
    if (!this.#listening) {
      this.#listening = true;
      void listen<FileChangedPayload>('file-changed', (event) => {
        const { id, kind } = event.payload;
        if (!this.#watched.has(id)) return;
        const known = this.#files.get(id);
        this.#outside.emit({ file: known ?? { id, name: '' }, kind });
      });
    }
    const count = this.#watched.get(file.id) ?? 0;
    this.#watched.set(file.id, count + 1);
    if (count === 0) void call(file, 'watch_file', { id: file.id }).catch(() => undefined);

    let active = true;
    return () => {
      if (!active) return;
      active = false;
      const left = (this.#watched.get(file.id) ?? 1) - 1;
      if (left > 0) {
        this.#watched.set(file.id, left);
        return;
      }
      this.#watched.delete(file.id);
      void call(file, 'unwatch_file', { id: file.id }).catch(() => undefined);
    };
  }

  onOutsideChange(listener: (change: OutsideChange) => void): Unsubscribe {
    return this.#outside.add(listener);
  }

  // --- Files opened from outside the page ------------------------------------

  /**
   * Files dropped on the window, opened with Rasf from the system, or handed
   * over by a second start. Calls the listener at once with any that are
   * waiting (the files the app was started with).
   */
  onFilesOpened(listener: (files: readonly HostFile[]) => void): Unsubscribe {
    let active = true;
    const take = async (): Promise<void> => {
      const files = await call<HostFile[]>(undefined, 'take_opened_files');
      if (active && files.length > 0) listener(files.map((file) => this.#remember(file)));
    };
    const stop = listen('files-opened', () => void take());
    void take();
    return () => {
      active = false;
      void stop.then((unlisten) => unlisten());
    };
  }

  /** The files the app was started with, taken before the last session is shown. */
  async takeOpenedFiles(): Promise<readonly HostFile[]> {
    const files = await call<HostFile[]>(undefined, 'take_opened_files');
    return files.map((file) => this.#remember(file));
  }

  // --- Settings, recent files, recovery (decision D-024) ----------------------

  /** One JSON file in the per-user folder, or beside the program in portable mode. */
  readonly settingsBackend = {
    load: async (): Promise<string | undefined> => {
      const text = await invoke<string | null>('load_settings');
      if (text !== null) return text;
      // Before version 1 the settings were kept in the web engine's storage.
      return window.localStorage.getItem(OLD_SETTINGS_KEY) ?? undefined;
    },
    save: async (text: string): Promise<void> => {
      await this.#settingsInTurn(() => invoke('save_settings', { text }));
    },
  };

  readonly recentFiles = {
    list: (): Promise<RecentFile[]> => invoke<RecentFile[]>('recent_files'),
    open: async (entry: RecentFile): Promise<HostFile> =>
      this.#remember(
        await call<HostFile>(undefined, 'open_recent', { index: entry.index, name: entry.name }),
      ),
    clear: async (): Promise<void> => {
      await invoke('clear_recent');
    },
  };

  /** Copies of unsaved work, beside the settings, never in the user's file. */
  readonly recovery = {
    save: async (
      slot: string,
      name: string,
      file: HostFile | undefined,
      encoding: string,
      bytes: Uint8Array,
    ): Promise<void> => {
      const headers: Record<string, string> = {
        'x-slot': slot,
        'x-name': encodeURIComponent(name),
        'x-encoding': encoding,
      };
      if (file) headers['x-file-id'] = file.id;
      await call<null>(file, 'save_recovery', bytes, { headers });
    },
    clear: async (slot: string): Promise<void> => {
      await invoke('clear_recovery', { slot });
    },
    list: async (): Promise<RecoveredWork[]> => {
      const items = await invoke<(RecoveredWork & { file: HostFile | null })[]>('list_recovery');
      return items.map(({ file, ...item }) => ({
        ...item,
        ...(file ? { file: this.#remember(file) } : {}),
      }));
    },
    read: async (slot: string): Promise<Uint8Array> =>
      new Uint8Array(await invoke<ArrayBuffer>('read_recovery', { slot })),
  };

  // --- The last session ---------------------------------------------------------

  /**
   * Which files are open, for the next start (decision D-066). The Rust side
   * keeps their paths; here they are numbers, as everywhere.
   */
  readonly lastSession = {
    save: async (
      files: readonly { file: HostFile; state: string }[],
      active: number | undefined,
    ): Promise<void> => {
      const entries = files.map((entry) => ({ id: entry.file.id, state: entry.state }));
      await this.#sessionInTurn(() => invoke('save_session', { entries, active: active ?? null }));
    },
    load: async (): Promise<{
      files: { file: HostFile; state: string; folder: string }[];
      active?: number;
    }> => {
      const last = await invoke<{
        files: { file: HostFile; state: string; folder: string }[];
        active: number | null;
      }>('load_session');
      const files = last.files.map((entry) => ({
        file: this.#remember(entry.file),
        state: entry.state,
        folder: entry.folder,
      }));
      return last.active === null ? { files } : { files, active: last.active };
    },
  };

  // --- New versions ---------------------------------------------------

  /**
   * The Rust side looks and installs (src-tauri/src/updates.rs); a build
   * without the release key cannot look, and a portable copy never installs.
   */
  readonly updates = {
    support: async (): Promise<{ check: boolean; install: boolean }> => {
      const info = await invoke<{ portable: boolean; updates: boolean }>('storage_info');
      return { check: info.updates, install: info.updates && !info.portable };
    },
    check: async (): Promise<{ version: string; notes?: string } | undefined> => {
      const found = await invoke<{ version: string; notes: string | null } | null>('update_check');
      return found
        ? { version: found.version, ...(found.notes ? { notes: found.notes } : {}) }
        : undefined;
    },
    install: async (): Promise<void> => {
      await invoke('update_install');
    },
    releasesPage: 'https://github.com/qunaieer/rasf/releases/latest',
  };

  // --- The Markdown preview -----------------------------------------------------

  /** A link of the preview: the system's browser or mail program opens it. */
  openLink(address: string): void {
    void invoke('open_link', { address }).catch(() => undefined);
  }

  /**
   * A picture stored beside an open file, by its address as written in that
   * file, as an address an image can show. Undefined when there is none.
   * The Rust side looks from the folder of the file and reads pictures only.
   */
  async readPicture(file: HostFile, path: string): Promise<string | undefined> {
    let buffer: ArrayBuffer;
    try {
      buffer = await invoke<ArrayBuffer>('read_picture', { id: file.id, path });
    } catch {
      return undefined;
    }
    // The first byte is the length of the name of the kind; the picture follows.
    const bytes = new Uint8Array(buffer);
    const length = bytes[0] ?? 0;
    const kind = new TextDecoder().decode(bytes.subarray(1, 1 + length));
    const picture = bytes.subarray(1 + length);
    let binary = '';
    const step = 0x8000;
    for (let at = 0; at < picture.length; at += step) {
      binary += String.fromCharCode(...picture.subarray(at, at + step));
    }
    return `data:${kind};base64,${btoa(binary)}`;
  }

  // --- The fonts of the system (D-094) ------------------------------------------

  /** Read by the Rust side from the system's font folders, once per run. */
  systemFonts(): Promise<readonly { readonly family: string; readonly arabic: boolean }[]> {
    return invoke<{ family: string; arabic: boolean }[]>('system_fonts');
  }

  // --- The keyboard's language --------------------------------------------------

  /** Read from the system while the window has the focus, before any key is typed. */
  readonly keyboardLanguage = {
    onChange: (listener: (language: KeyboardLanguage) => void): Unsubscribe => {
      let last: KeyboardLanguage | undefined;
      const check = (): void => {
        if (!document.hasFocus()) return;
        void invoke<KeyboardLanguage | null>('keyboard_language')
          .then((language) => {
            if (!language || language === last) return;
            last = language;
            listener(language);
          })
          .catch(() => undefined);
      };
      // Windows says nothing when the language changes: it is asked often,
      // and at once when the keys that change it (Alt+Shift, Win+Space,
      // Ctrl+Shift) are let go, then once more a moment later, since Windows
      // may switch only after the keys are up.
      const timer = setInterval(check, 300);
      const soon: ReturnType<typeof setTimeout>[] = [];
      const released = (event: KeyboardEvent): void => {
        if (!['Alt', 'Shift', 'Meta', 'Control', ' '].includes(event.key)) return;
        check();
        soon.push(setTimeout(check, 80), setTimeout(check, 250));
        if (soon.length > 8) clearTimeout(soon.shift());
      };
      window.addEventListener('focus', check);
      window.addEventListener('keyup', released, true);
      check();
      return () => {
        clearInterval(timer);
        for (const pending of soon) clearTimeout(pending);
        window.removeEventListener('focus', check);
        window.removeEventListener('keyup', released, true);
      };
    },
  };

  // --- Closing the window ---------------------------------------------------------

  /**
   * The page asks about unsaved files itself (one question for all of them)
   * and resolves to true when the window may close. inject.ts calls it.
   */
  onCloseRequest(handler: () => Promise<boolean>): void {
    this.#closeHandler = handler;
  }

  get closeHandler(): (() => Promise<boolean>) | undefined {
    return this.#closeHandler;
  }

  // --- Appearance ----------------------------------------------------------

  getTheme(): Theme {
    return this.#themeOverride ?? (this.#darkQuery.matches ? 'dark' : 'light');
  }

  /** The user's choice in the window; undefined follows the system again. */
  setTheme(theme: Theme | undefined): void {
    const before = this.getTheme();
    this.#themeOverride = theme;
    if (this.getTheme() !== before) this.#themeListeners.emit(this.getTheme());
  }

  onThemeChange(listener: (theme: Theme) => void): Unsubscribe {
    return this.#themeListeners.add(listener);
  }

  getLanguage(): InterfaceLanguage {
    return this.#language;
  }

  setLanguage(language: InterfaceLanguage): void {
    if (language === this.#language) return;
    this.#language = language;
    this.#languageListeners.emit(language);
  }

  onLanguageChange(listener: (language: InterfaceLanguage) => void): Unsubscribe {
    return this.#languageListeners.add(listener);
  }

  // --- Internals -----------------------------------------------------------

  #remember(file: HostFile): HostFile {
    const kept: HostFile = { id: file.id, name: file.name, readOnly: file.readOnly === true };
    this.#files.set(file.id, kept);
    return kept;
  }
}

/** Calls a Rust command and turns its error into a HostFileError. */
async function call<T>(
  file: HostFile | undefined,
  command: string,
  args?: InvokeArgs,
  options?: InvokeOptions,
): Promise<T> {
  try {
    return await invoke<T>(command, args, options);
  } catch (error) {
    const payload = error as Partial<FileErrorPayload> | string;
    if (typeof payload === 'object' && payload !== null && payload.reason && payload.message) {
      throw new HostFileError(file, payload.reason, payload.message);
    }
    throw new HostFileError(file, 'failed', String(error));
  }
}
