// What the window does with files beyond one tab: recent files,
// reopening a closed tab, Save all, files opened from outside (dropped on
// the window, opened with Rasf from the system, handed over by a second
// start), copies of unsaved work for recovery after a crash, the one
// question before the window closes, and the files of the last session,
// reopened at the next start (decision D-066).
//
// Each part is used only when the host offers it (PageHost in app.ts): the
// desktop app offers all of them; the browser page keeps none and opens
// dropped files itself.

import { decodeFile, diffLines, ENCODINGS, EncodeError, type HostFile } from '@rasf/editor';
import type { App, RecentFile, SessionFile } from './app.ts';
import type { Doc } from './doc.ts';
import { fill } from './dom.ts';

/** How many closed tabs can be reopened. */
const CLOSED_LIMIT = 20;
/** How long after a change the list of open files is written down. */
const SESSION_PAUSE = 1200;

/** What is kept for a file of a session, beside the file itself. */
interface FileState {
  readonly mode?: unknown;
  readonly head?: unknown;
}

/** What the compare page shows (compare.ts). */
export interface Comparison {
  readonly doc: Doc;
  readonly mine: readonly string[];
  readonly disk: readonly string[];
  readonly changes: ReturnType<typeof diffLines>;
}

export class Session {
  /** The recent files, as last read from the host. */
  recent: readonly RecentFile[] = [];
  readonly #app: App;
  readonly #closed: HostFile[] = [];
  /** True once the window is closing: no more recovery copies. */
  #closing = false;
  /**
   * True once the last session was looked at. Until then nothing is written
   * down: the window starts with no file, and that must not replace the
   * list it is about to read.
   */
  #sessionRead = false;
  #sessionTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(app: App) {
    this.#app = app;
  }

  /** Called once the window has started. */
  async start(): Promise<void> {
    const host = this.#app.host;
    // The files the app was started with are known first: the one in front
    // is then shown at once, and no other is shown on the way (D-096).
    const started = host.takeOpenedFiles
      ? await host.takeOpenedFiles().catch(() => [] as const)
      : [];
    await this.#reopenLast(started);
    host.onFilesOpened?.((files) => {
      for (const file of files) this.#app.run(() => this.#app.openHostFile(file));
    });
    if (!host.onFilesOpened) this.#acceptDrops();
    host.keyboardLanguage?.onChange((language) => this.#app.setKeyboard(language, true));
    host.onCloseRequest?.(() => this.confirmClose());
    await this.refreshRecent();
    await this.#offerRecovery();
  }

  // --- The last session ------------------------------------------------------------

  /**
   * Reopens the files that were open when the window was last closed, in
   * the order of their tabs, each in its direction mode and with its caret
   * where it was (D-066, D-096). All the tabs are there at once, but only the file
   * in front is read and shown first: the one the app was started with, else
   * the one that was in front. The others are read after it, behind it, so
   * the window never runs through them. A file that cannot be read keeps
   * its tab, struck through: its drive may only be out of reach for now.
   */
  async #reopenLast(started: readonly HostFile[]): Promise<void> {
    const app = this.#app;
    const store = app.host.lastSession;
    const placed: Doc[] = [];
    try {
      // A visit leaves the last session alone: not read, so never written either.
      if (store && !app.visit && app.settings.value.restoreSession) {
        const last = await store.load().catch(() => undefined);
        for (const entry of last?.files ?? []) placed.push(app.placeWaiting(entry));
        if (last && started.length === 0) {
          const front = placed[last.active ?? placed.length - 1];
          if (front) {
            app.activate(front);
            await this.load(front);
          }
        }
      }
      for (const file of started) {
        try {
          await app.openHostFile(file);
        } catch (error) {
          app.run(() => Promise.reject(error));
        }
      }
    } finally {
      if (!app.visit) this.#sessionRead = true;
      this.changed();
    }
    // The others, one after another, without changing what is shown.
    void (async () => {
      for (const doc of placed) {
        if (doc.waiting && !doc.waiting.missing && app.docs.includes(doc)) await this.load(doc);
      }
    })();
  }

  /**
   * Reads a file of the last session into its tab. Never twice at once; a
   * file that cannot be read is marked as not found, and its tab says so.
   */
  load(doc: Doc): Promise<void> {
    const waiting = doc.waiting;
    if (!waiting) return Promise.resolve();
    waiting.reading ??= (async () => {
      try {
        await doc.editor.openFile(waiting.file);
        if (doc.waiting !== waiting) return;
        doc.waiting = undefined;
        if (waiting.file.readOnly) doc.notice = { kind: 'read-only' };
        this.#putBack(doc, waiting.state);
      } catch (error) {
        waiting.missing = true;
        waiting.error = error;
      } finally {
        waiting.reading = undefined;
        this.#app.restored(doc);
      }
    })();
    return waiting.reading;
  }

  /** Gives a reopened file its direction mode and its caret back. */
  #putBack(doc: Doc, state: string): void {
    let kept: FileState;
    try {
      kept = JSON.parse(state) as FileState;
    } catch {
      return;
    }
    if (typeof kept !== 'object' || kept === null) return;
    const editor = doc.editor;
    if (kept.mode === 'auto' || kept.mode === 'left' || kept.mode === 'right') {
      editor.setDirectionMode(kept.mode);
    }
    // The file may be shorter now: another program can have changed it.
    if (typeof kept.head === 'number' && Number.isFinite(kept.head) && kept.head > 0) {
      editor.select(Math.min(editor.length, Math.floor(kept.head)));
    }
  }

  /** Something about the open files changed: it is written down after a pause. */
  changed(): void {
    if (!this.#app.host.lastSession || !this.#sessionRead || this.#closing) return;
    clearTimeout(this.#sessionTimer);
    this.#sessionTimer = setTimeout(() => void this.#keepSession(), SESSION_PAUSE);
  }

  /** Hands the host the list of open files. A new file that was never saved has no place and is not in it. */
  async #keepSession(): Promise<void> {
    clearTimeout(this.#sessionTimer);
    const app = this.#app;
    const store = app.host.lastSession;
    if (!store || !this.#sessionRead) return;
    const files: SessionFile[] = [];
    let active: number | undefined;
    for (const doc of app.docs) {
      // A file not read yet, or not found, keeps what was kept for it.
      const waiting = doc.waiting;
      const file = waiting?.file ?? doc.editor.file;
      if (!file) continue;
      if (doc === app.active) active = files.length;
      const state = { mode: doc.editor.directionMode, head: doc.editor.selection.head };
      files.push({ file, state: waiting ? waiting.state : JSON.stringify(state) });
    }
    // A convenience: a failure here must not disturb the work.
    await store.save(files, active).catch(() => undefined);
  }

  // --- Recent files ---------------------------------------------------------------

  async refreshRecent(): Promise<void> {
    const recent = this.#app.host.recentFiles;
    if (!recent) return;
    try {
      this.recent = await recent.list();
    } catch {
      this.recent = [];
    }
    this.#app.refreshEmpty();
  }

  async openRecent(entry: RecentFile): Promise<void> {
    const recent = this.#app.host.recentFiles;
    if (!recent) return;
    try {
      const file = await recent.open(entry);
      await this.#app.openHostFile(file);
    } finally {
      await this.refreshRecent();
    }
  }

  async clearRecent(): Promise<void> {
    await this.#app.host.recentFiles?.clear();
    await this.refreshRecent();
  }

  // --- Closed tabs, Save all --------------------------------------------------------

  /** A tab is closing: remember its file, and drop its recovery copy. */
  closed(doc: Doc): void {
    clearTimeout(doc.recoveryTimer);
    void this.#clearCopy(doc);
    const file = doc.editor.file ?? doc.waiting?.file;
    if (!file) return;
    const index = this.#closed.findIndex((other) => other.id === file.id);
    if (index >= 0) this.#closed.splice(index, 1);
    this.#closed.push(file);
    if (this.#closed.length > CLOSED_LIMIT) this.#closed.shift();
  }

  get canReopenClosed(): boolean {
    return this.#closed.length > 0;
  }

  /** Opens the file of the tab closed last (one that is not open again already). */
  async reopenClosed(): Promise<void> {
    for (let file = this.#closed.pop(); file; file = this.#closed.pop()) {
      const id = file.id;
      if (this.#app.docs.some((doc) => doc.fileId === id)) continue;
      await this.#app.openHostFile(file);
      return;
    }
  }

  /** Saves every file with unsaved changes. False if one of them was not saved. */
  async saveAll(): Promise<boolean> {
    for (const doc of [...this.#app.docs]) {
      if (!doc.editor.status.unsaved) continue;
      if (!(await this.#app.save(false, doc))) return false;
    }
    return true;
  }

  /** The question before the window closes: one for all files. True when it may close. */
  async confirmClose(): Promise<boolean> {
    const app = this.#app;
    const m = app.messages;
    const unsaved = app.docs.filter((doc) => doc.editor.status.unsaved);
    if (unsaved.length > 0) {
      const answer = await app.askUser(
        m.closeAppTitle,
        fill(m.closeAppText, { count: unsaved.length }),
        [
          { label: m.saveAll, value: 'save', main: true },
          { label: m.dontSave, value: 'discard' },
          { label: m.cancel, value: 'cancel' },
        ],
        unsaved.map((doc) => app.askedFile(app.nameOf(doc), doc.editor.file)),
      );
      if (answer === undefined || answer === 'cancel') return false;
      if (answer === 'save' && !(await this.saveAll())) return false;
    }
    // What is open now is what the next start opens.
    await this.#keepSession();
    // A normal close: nothing is left to recover.
    this.#closing = true;
    await Promise.all(app.docs.map((doc) => this.#clearCopy(doc)));
    return true;
  }

  /**
   * The window did not close after all (an update that failed after
   * confirmClose): copies of unsaved work are kept again.
   */
  resume(): void {
    this.#closing = false;
  }

  // --- Recovery after a crash -----------------------------------------------------------

  /** Keeps a copy of the file's unsaved work while it changes. */
  watch(doc: Doc): void {
    const schedule = (): void => {
      if (!this.#app.host.recovery || this.#closing) return;
      clearTimeout(doc.recoveryTimer);
      // A pause first; a longer one for a large file (0.2 s per megabyte, at most 5 s more).
      const delay = 1500 + Math.min(5000, Math.floor(doc.editor.length / 5_000));
      doc.recoveryTimer = setTimeout(() => void this.#keepCopy(doc), delay);
    };
    doc.editor.onTextChange(schedule);
    doc.editor.onStatusChange(schedule);
    // For the next start: the file's name, its direction mode, its caret.
    doc.editor.onStatusChange(() => this.changed());
    doc.editor.onCaretChange(() => this.changed());
  }

  async #keepCopy(doc: Doc): Promise<void> {
    const store = this.#app.host.recovery;
    if (!store || this.#closing || !this.#app.docs.includes(doc)) return;
    const editor = doc.editor;
    if (!editor.status.unsaved) {
      await this.#clearCopy(doc);
      return;
    }
    let bytes: Uint8Array;
    let encoding: string = editor.profile.encoding;
    try {
      bytes = editor.toBytes();
    } catch (error) {
      // A character the file's encoding cannot hold: keep the work as UTF-8.
      if (!(error instanceof EncodeError)) throw error;
      bytes = new TextEncoder().encode(editor.text);
      encoding = 'utf-8';
    }
    try {
      await store.save(doc.slot, this.#app.nameOf(doc), editor.file, encoding, bytes);
      doc.recoverySaved = true;
    } catch {
      // Recovery is a safety net; a failure here must not disturb the work.
    }
  }

  async #clearCopy(doc: Doc): Promise<void> {
    clearTimeout(doc.recoveryTimer);
    if (!doc.recoverySaved) return;
    doc.recoverySaved = false;
    await this.#app.host.recovery?.clear(doc.slot).catch(() => undefined);
  }

  /** After a crash: asks whether to restore the work that was kept. */
  async #offerRecovery(): Promise<void> {
    const store = this.#app.host.recovery;
    if (!store) return;
    const items = await store.list().catch(() => []);
    if (items.length === 0) return;
    const app = this.#app;
    const m = app.messages;
    const answer = await app.askUser(
      m.restoreTitle,
      m.restoreText,
      [
        { label: m.restore, value: 'restore', main: true },
        { label: m.dontRestore, value: 'discard' },
      ],
      items.map((item) => app.askedFile(item.name, item.file)),
    );
    for (const item of items) {
      if (answer === 'restore') {
        try {
          const bytes = await store.read(item.slot);
          let doc: Doc | undefined;
          if (item.file) doc = await app.openHostFile(item.file).catch(() => undefined);
          doc ??= app.newFile();
          const encoding = ENCODINGS.find((known) => known === item.encoding);
          doc.editor.replaceContent(bytes, encoding ? { encoding } : {});
        } catch (error) {
          app.run(() => Promise.reject(error));
        }
      }
      await store.clear(item.slot).catch(() => undefined);
    }
  }

  // --- Compare with the file on disk ----------------------------------------------------

  /** Reads the file again and compares it with the text in the tab, line by line. */
  async compare(doc: Doc): Promise<Comparison | undefined> {
    const file = doc.editor.file;
    if (!file) return undefined;
    const bytes = await this.#app.host.readFile(file);
    const disk = decodeFile(bytes).text.split('\n');
    const mine = doc.editor.text.split('\n');
    return { doc, mine, disk, changes: diffLines(mine, disk) };
  }

  // --- Files dropped on the window (the browser page) -------------------------------------

  /** In a browser the page reads dropped files itself; they cannot be saved back in place. */
  #acceptDrops(): void {
    const hasFiles = (event: DragEvent): boolean =>
      [...(event.dataTransfer?.types ?? [])].includes('Files');
    window.addEventListener('dragover', (event) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
    });
    window.addEventListener('drop', (event) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      for (const file of event.dataTransfer?.files ?? []) {
        this.#app.run(async () => {
          this.#app.openBytes(new Uint8Array(await file.arrayBuffer()), file.name);
        });
      }
    });
  }
}
