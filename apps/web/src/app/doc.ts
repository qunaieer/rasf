// One open file: its editor, the element that holds it, and what the window
// shows about it (a notice, its flags, the caret's place).

import {
  RasfEditor,
  type DecodeFallback,
  type EditorOptions,
  type Encoding,
  type Flag,
  type Host,
  type HostFile,
  type InvisibleSummary,
  type TextPosition,
} from '@rasf/editor';
import { h } from './dom.ts';
import type { Preview } from './preview.ts';

/** What the notice row says about a file, if anything. */
export type Notice =
  | { readonly kind: 'modified' | 'deleted' | 'read-only' }
  /** In the Fields view something was typed outside every box, and was not written. */
  | { readonly kind: 'fields' }
  | { readonly kind: 'error'; readonly error: unknown }
  | { readonly kind: 'fallback'; readonly fallback: DecodeFallback }
  /** After "write the direction into the file": the mark, and whether it was written now. */
  | { readonly kind: 'direction'; readonly mark?: 'RLM' | 'LRM'; readonly written: boolean }
  /** After "copy with direction": how many marks the copy carries, or that it could not be made. */
  | { readonly kind: 'copied'; readonly marks: number; readonly done: boolean }
  /** "Paste" from the menu of the text, and the window may not read the clipboard. */
  | { readonly kind: 'paste-refused' }
  | { readonly kind: 'not-valid'; readonly encoding: Encoding; readonly byte: number | undefined }
  | {
      readonly kind: 'unencodable';
      readonly encoding: Encoding;
      readonly positions: readonly number[];
      readonly saving: boolean;
    };

/**
 * A file of the last session whose tab is there but which is not read yet
 * (D-096): the one in front is read first, the others after it.
 */
export interface Waiting {
  readonly file: HostFile;
  /** What the session kept for it (its direction mode, its caret). */
  readonly state: string;
  /** Its folder, shown when it is not found. */
  readonly folder?: string;
  /** It could not be read: its tab is struck through until it is read or closed. */
  missing: boolean;
  /** Why it could not be read. */
  error?: unknown;
  /** The reading under way, so that it is never started twice. */
  reading?: Promise<void> | undefined;
}

let count = 0;

/** Letters and digits only: the host uses it as a file name in its recovery folder. */
function randomSlot(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

export class Doc {
  readonly id = ++count;
  /** The panel that holds the editor; only the active file's panel is shown. */
  readonly element: HTMLElement;
  readonly editor: RasfEditor;
  /** The host's name for the file, to notice a file that is opened twice. */
  fileId: string | undefined;
  notice: Notice | undefined;
  lastFallback: DecodeFallback | undefined;
  flags: readonly Flag[] = [];
  /** The invisible characters in the file (hidden unless the user asks to see them). */
  invisible: InvisibleSummary = { total: 0, counts: [], misleading: [] };
  position: TextPosition = { line: 1, column: 1 };
  marksTimer: ReturnType<typeof setTimeout> | undefined;
  /** This file's name for its copy of unsaved work (recovery after a crash). */
  readonly slot = randomSlot();
  recoveryTimer: ReturnType<typeof setTimeout> | undefined;
  /** A copy of unsaved work is kept for this file now. */
  recoverySaved = false;
  /** The Markdown preview beside the source, while it is shown. */
  preview: Preview | undefined;
  /** A file of the last session not read yet, or not found: the editor is not shown. */
  waiting: Waiting | undefined;

  constructor(
    parent: HTMLElement,
    host: Host,
    options: Omit<EditorOptions, 'parent' | 'host'>,
    onUnsaved: () => void,
  ) {
    this.element = h('div', {
      class: 'doc',
      id: `doc-${this.id}`,
      role: 'tabpanel',
      'aria-labelledby': `tab-${this.id}`,
      hidden: true,
    });
    parent.append(this.element);
    this.editor = new RasfEditor({
      ...options,
      parent: this.element,
      host: this.#hostFor(host, onUnsaved),
    });
  }

  /** A new document nobody has typed in: the next file opened may take its place. */
  get blank(): boolean {
    const status = this.editor.status;
    return (
      this.waiting === undefined &&
      status.fileName === undefined &&
      !status.unsaved &&
      this.editor.length === 0
    );
  }

  destroy(): void {
    clearTimeout(this.marksTimer);
    clearTimeout(this.recoveryTimer);
    this.preview?.destroy();
    this.editor.destroy();
    this.element.remove();
  }

  /**
   * The host as this file's editor sees it. Every editor reports its own
   * unsaved state; the window tells the real host about all files together.
   * A "save as" gives the file a new name at the host, which we note.
   */
  #hostFor(host: Host, onUnsaved: () => void): Host {
    return {
      pickFile: () => host.pickFile(),
      readFile: (file) => host.readFile(file),
      writeFile: (file, bytes) => host.writeFile(file, bytes),
      saveFileAs: async (name, bytes): Promise<HostFile | undefined> => {
        const file = await host.saveFileAs(name, bytes);
        if (file) this.fileId = file.id;
        return file;
      },
      canWrite: (file) => host.canWrite(file),
      setUnsaved: () => onUnsaved(),
      watchFile: (file) => host.watchFile(file),
      onOutsideChange: (listener) => host.onOutsideChange(listener),
      getTheme: () => host.getTheme(),
      onThemeChange: (listener) => host.onThemeChange(listener),
      getLanguage: () => host.getLanguage(),
      onLanguageChange: (listener) => host.onLanguageChange(listener),
    };
  }
}
