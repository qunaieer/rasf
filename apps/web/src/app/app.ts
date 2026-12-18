// The window (design in docs/design.md): one strip with the
// tabs, the direction switch and the tools; the file; a status bar.
//
// The window owns the open files (one editor each), the commands and their
// shortcuts, and everything shown around the text. It never touches a file
// itself: files go through the editors and the host.

import {
  DecodeError,
  EncodeError,
  contrastRatio,
  resolveTheme,
  type DirectionMode,
  type TypedDigits,
  type TypingLanguage,
  type EditorOptions,
  type EditorTheme,
  type ThemeChoice,
  type Encoding,
  type Flag,
  type FormatId,
  type Host,
  type HostFile,
  type InterfaceLanguage,
  type RasfEditor,
  type Theme,
  type Unsubscribe,
} from '@rasf/editor';
import { editorFonts, previewFonts } from '../fonts.ts';
import { directionOf, messagesFor, type Messages } from '../locales/index.ts';
import { ENCODING_NAMES, buildCommands, type Command } from './commands.ts';
import { comparePage } from './compare.ts';
import { Doc, type Notice } from './doc.ts';
import { fill, focusable, h, trapFocus, writeClipboard } from './dom.ts';
import { FindBar } from './findbar.ts';
import { APP_ICON, APP_ICON_GROUND, ICONS, ICON_COLOURS } from './icons.ts';
import { Inspector } from './inspector.ts';
import { matchesShortcut, shortcutLabel } from './keys.ts';
import {
  ask,
  type AskedFile,
  openCommandBox,
  openMenu,
  type BoxItem,
  type Closable,
  type MenuItem,
} from './overlays.ts';
import { shortcutsPage, type PageView } from './pages.ts';
import { PasteOffer } from './paste-offer.ts';
import { Preview } from './preview.ts';
import { Session, type Comparison } from './session.ts';
import { askLanguage, askUpdates } from './first-run.ts';
import { UpdateFlow, type UpdateHost } from './updates.ts';
import { settingsPage, type Section, type SettingsView } from './settings-page.ts';
import {
  DEFAULT_SETTINGS,
  RANGES,
  type Settings,
  type SettingsBackend,
  type SettingsStore,
} from './settings.ts';

/** The buttons of a window that has no frame of its own (the desktop app). */
export interface WindowControls {
  minimize(): void;
  toggleMaximize(): void;
  close(): void;
  /** Whether the window fills the screen, so the middle button can say "Restore". */
  isMaximized?(): Promise<boolean>;
  onMaximizedChange?(listener: (maximized: boolean) => void): Unsubscribe;
}

/** One of the recent files, as the host lists them. */
export interface RecentFile {
  readonly index: number;
  readonly name: string;
  /** The folder, shown to tell two files of the same name apart. */
  readonly folder: string;
}

/** A copy of unsaved work kept for recovery after a crash. */
export interface RecoveredWork {
  readonly slot: string;
  /** The name its tab showed. */
  readonly name: string;
  readonly encoding?: string;
  /** The file it belongs to, when it had one that still exists. */
  readonly file?: HostFile;
}

/** One open file of a session: the host's name for it, and what the page keeps to find it as it was. */
export interface SessionFile {
  readonly file: HostFile;
  /** A short text of the page's own (the file's direction mode, its caret). */
  readonly state: string;
  /** The file's folder, shown only, when the host gives it (where a file that is gone was). */
  readonly folder?: string;
}

/** What the window needs from its host, on top of what an editor needs. */
export interface PageHost extends Host {
  /** A fixed light or dark; undefined follows the system again. */
  setTheme(theme: Theme | undefined): void;
  setLanguage(language: InterfaceLanguage): void;
  /** Present when the page must draw the window buttons itself. */
  readonly windowControls?: WindowControls;
  /**
   * True when the system draws its window buttons over the left end of the
   * strip (macOS, D-087): the strip keeps that corner free.
   */
  readonly systemButtonsOnStrip?: boolean;
  /**
   * True where the web engine draws the interface's Naskh face badly at its
   * small sizes (WebKitGTK on Linux): the interface takes its Arabic from IBM
   * Plex Sans Arabic instead (D-088).
   */
  readonly sansInterfaceArabic?: boolean;
  /**
   * Present when the host keeps the settings text itself (the desktop app: a
   * file in the per-user folder, decision D-024). Without it the page keeps
   * the text in the browser's storage.
   */
  readonly settingsBackend?: SettingsBackend;
  /** The recent files (decision D-024): kept by the host, opened by it. */
  readonly recentFiles?: {
    list(): Promise<readonly RecentFile[]>;
    open(entry: RecentFile): Promise<HostFile>;
    clear(): Promise<void>;
  };
  /** Copies of unsaved work, kept beside the settings, never in the user's file. */
  readonly recovery?: {
    save(
      slot: string,
      name: string,
      file: HostFile | undefined,
      encoding: string,
      bytes: Uint8Array,
    ): Promise<void>;
    clear(slot: string): Promise<void>;
    list(): Promise<readonly RecoveredWork[]>;
    read(slot: string): Promise<Uint8Array>;
  };
  /**
   * The files that were open when the window was last closed (decision
   * D-066): kept by the host under its own names for them, so the page
   * never holds a path. `load` gives them all, those that are gone too: the
   * page finds out when it reads them.
   */
  readonly lastSession?: {
    save(files: readonly SessionFile[], active: number | undefined): Promise<void>;
    load(): Promise<{ readonly files: readonly SessionFile[]; readonly active?: number }>;
  };
  /** Files opened from outside the page: dropped on the window, opened with Rasf, a second start. */
  onFilesOpened?(listener: (files: readonly HostFile[]) => void): Unsubscribe;
  /**
   * The files the app was started with (opened with Rasf from the system),
   * taken before the last session is shown: they are read before its files,
   * and the last of them is in front.
   */
  takeOpenedFiles?(): Promise<readonly HostFile[]>;
  /** The keyboard's language, read from the system before any key is typed. */
  readonly keyboardLanguage?: {
    onChange(listener: (language: 'ar' | 'en') => void): Unsubscribe;
  };
  /** The window asks before it closes; the handler resolves to true when it may. */
  onCloseRequest?(handler: () => Promise<boolean>): void;
  /**
   * Opens a web or e-mail address outside the app, in the system's browser
   * or mail program (a link of the Markdown preview, decision D-065).
   */
  openLink?(address: string): void;
  /**
   * A picture stored beside a file, by its address as written in that file
   * (`images/logo.png`): as an address an image can show, or undefined when
   * there is no such picture. Present where the host can read beside a file
   * (the desktop app).
   */
  readPicture?(file: HostFile, path: string): Promise<string | undefined>;
  /** New versions: present where the host can look for them (the desktop app). */
  readonly updates?: UpdateHost;
  /**
   * The fonts installed on the system, each family once, with whether it has
   * Arabic letters (D-094). Present where the host can read them (the desktop app).
   */
  systemFonts?(): Promise<readonly { readonly family: string; readonly arabic: boolean }[]>;
}

export interface Sample {
  readonly path: string;
  readonly category: string;
}

export interface AppOptions {
  /** Where the sample files are served from, ending in "/". */
  readonly samplesUrl: string;
  /**
   * This is the first start of the app on this computer: ask for the language
   * of the window, once (decision D-074).
   */
  readonly askLanguage?: boolean;
  /**
   * A visit with an address that says what to show (tests, the screenshots
   * of each system): the files of the last session are neither opened nor
   * written down, so the user's own list is left alone.
   */
  readonly visit?: boolean;
}

export type Page = 'none' | 'shortcuts' | 'compare';

const MODES: readonly DirectionMode[] = ['left', 'auto', 'right'];
/** The digits switch: Western on the left, the keyboard's own in the middle, Arabic-Indic on the right. */
const DIGITS: readonly TypedDigits[] = ['western', 'keyboard', 'arabic'];
/** The typing-language switch: English on the left, by the caret in the middle, Arabic on the right. */
const LANGUAGES: readonly TypingLanguage[] = ['english', 'caret', 'arabic', 'system'];
/** What the two outer choices show; the middle one reads "Auto" in all three switches. */
const LANGUAGE_FACES: Record<TypingLanguage, string | undefined> = {
  english: 'EN',
  caret: undefined,
  arabic: 'ع',
  system: undefined,
};
const DIGIT_FACES: Record<TypedDigits, string | undefined> = {
  western: '123',
  keyboard: undefined,
  arabic: '١٢٣',
};

/** The three switches of the strip, in the order they fold in when the window is narrow. */
const SWITCHES = ['digits', 'typing', 'direction'] as const;

/** How long the notice of a copy with direction stays, in milliseconds (decision D-100). */
const COPIED_NOTICE_MS = 3000;
type SwitchId = (typeof SWITCHES)[number];

/**
 * One switch of the strip: a sign that says what it is about,
 * three choices, and the one button it folds into in a narrow window.
 */
interface StripSwitch {
  readonly element: HTMLElement;
  /** The sign alone, for its name. */
  readonly sign: HTMLElement;
  readonly fold: HTMLButtonElement;
  /** The choice made now, written on the folded button. */
  readonly now: HTMLElement;
}

const ARABIC_LETTER = /\p{Script=Arabic}/u;
const LATIN_LETTER = /[A-Za-z]/;

export class App {
  readonly host: PageHost;
  readonly settings: SettingsStore;
  /** New versions: the question, the looks, the bar. */
  readonly updates: UpdateFlow;
  messages: Messages;

  /** The open files, in the order of their tabs. */
  docs: Doc[] = [];
  active: Doc | undefined;
  page: Page = 'none';
  samples: readonly Sample[] = [];
  /** The language of the keyboard, once a letter has been typed (or as the host reads it). */
  keyboard: 'ar' | 'en' | undefined;
  /** True when the host reads the keyboard's language itself; typed letters are then not used. */
  keyboardFromHost = false;
  /** Recent files, closed tabs, recovery, the close question. */
  readonly session: Session;
  /** What the compare page shows, while it is open. */
  comparison: Comparison | undefined;
  #maximized = false;

  readonly #options: AppOptions;

  /** True for a visit with an address (AppOptions.visit). */
  get visit(): boolean {
    return this.#options.visit === true;
  }
  /** The language the system asked for, before any choice in Settings. */
  readonly #systemLanguage: InterfaceLanguage;
  /** True while the system asks for more contrast. */
  readonly #systemContrast = window.matchMedia('(prefers-contrast: more)');
  /** An editor made ahead of time, so the first file opens at once. */
  #spare: Doc | undefined;
  #orphanNotice: Notice | undefined;
  #flagsOpen = false;
  #overlayOpen: Closable | undefined;
  #modal = false;
  #tabElements = new Map<Doc, HTMLElement>();

  // The parts of the window.
  readonly #strip: HTMLElement;
  /** The ornament under the strip, for a theme that has one (decision D-045). */
  readonly #band = h('div', { class: 'band', hidden: true, 'aria-hidden': 'true' });
  readonly #brand: HTMLElement;
  /** The two rows on top: the strip, and the row of tabs under it (decision D-054). */
  readonly #top: HTMLElement;
  readonly #tabRow: HTMLElement;
  readonly #tabs: HTMLElement;
  /** The arrows at the two ends of the tabs, shown when the tabs do not fit. */
  readonly #tabBack: HTMLButtonElement;
  readonly #tabOn: HTMLButtonElement;
  readonly #newTab: HTMLButtonElement;
  readonly #direction: HTMLElement;
  /** The switch for the digits that typing gives (decision D-055). */
  readonly #digits: HTMLElement;
  /** The switch for the language that typing gives (decision D-060). */
  readonly #typing: HTMLElement;
  readonly #switches: Record<SwitchId, StripSwitch>;
  readonly #tools: HTMLElement;
  readonly #toolButtons: Record<
    'open' | 'save' | 'find' | 'preview' | 'fields' | 'settings' | 'more',
    HTMLButtonElement
  >;
  /** The fonts of the Markdown preview (their files are declared here). */
  readonly #previewFonts = h('style', { 'data-rasf-preview-fonts': true });
  readonly #winButtons: HTMLButtonElement[] = [];
  readonly #notice: HTMLElement;
  readonly #noticeText: HTMLElement;
  readonly #noticeAction: HTMLButtonElement;
  readonly #noticeReload: HTMLButtonElement;
  readonly #noticeDismiss: HTMLButtonElement;
  readonly #noticeCompare: HTMLButtonElement;
  readonly #noticeSaveAs: HTMLButtonElement;
  readonly #statusReadOnly: HTMLElement;
  readonly #find: FindBar;
  readonly #body: HTMLElement;
  readonly #editors: HTMLElement;
  readonly #pageElement: HTMLElement;
  #pageView: PageView | undefined;
  /** Settings is a window in the middle of the app (decision D-073). */
  settingsOpen = false;
  #sheetView: SettingsView | undefined;
  /** What is behind the settings window: a press on it closes the window. */
  readonly #sheet = h('div', { class: 'sheet', id: 'sheet', hidden: true });
  /** The section of Settings shown last, to come back to it. */
  settingsSection: Section = 'look';
  readonly #empty: HTMLElement;
  readonly #flags: HTMLElement;
  readonly #inspector: Inspector;
  readonly #pasteOffer: PasteOffer;
  readonly #flagsTitle: HTMLElement;
  readonly #flagsClose: HTMLButtonElement;
  readonly #flagsList: HTMLElement;
  readonly #status: HTMLElement;
  readonly #statusFormat: HTMLElement;
  readonly #statusEncoding: HTMLButtonElement;
  readonly #statusEndings: HTMLButtonElement;
  readonly #statusMarks: HTMLButtonElement;
  readonly #statusFlags: HTMLButtonElement;
  readonly #statusSaved: HTMLElement;
  readonly #statusMode: HTMLElement;
  readonly #statusKeyboard: HTMLElement;
  readonly #statusPosition: HTMLElement;
  readonly #overlay: HTMLElement;

  constructor(root: HTMLElement, host: PageHost, settings: SettingsStore, options: AppOptions) {
    if (host.sansInterfaceArabic) document.documentElement.classList.add('sans-interface-arabic');
    this.host = host;
    this.settings = settings;
    this.#options = options;
    this.#systemLanguage = host.getLanguage();
    this.#applyLanguageSetting();
    this.messages = messagesFor(host.getLanguage());

    // --- The strip ---
    this.#brand = h('div', { class: 'brand', html: APP_ICON, 'data-tauri-drag-region': true });
    // tabindex -1: Firefox puts a box that scrolls into the Tab order; the
    // tabs themselves are the stops.
    this.#tabs = h('div', { class: 'tabs', id: 'tabs', role: 'tablist', tabindex: '-1' });
    this.#newTab = h('button', {
      type: 'button',
      class: 'tab-new',
      id: 'new-tab',
      html: ICONS.plus,
      onclick: () => this.newFile(),
    });
    this.#direction = h(
      'div',
      { class: 'seg-items', id: 'direction', role: 'radiogroup', dir: 'ltr' },
      ...MODES.map((mode) =>
        h('button', {
          type: 'button',
          role: 'radio',
          'data-mode': mode,
          onclick: () => this.setDirection(mode),
        }),
      ),
    );
    this.#direction.addEventListener('keydown', (event) => this.#directionKeys(event));
    this.#digits = h(
      'div',
      { class: 'seg-items', id: 'digits', role: 'radiogroup', dir: 'ltr' },
      ...DIGITS.map((digits) =>
        h('button', {
          type: 'button',
          role: 'radio',
          'data-digits': digits,
          onclick: () => this.setTypedDigits(digits),
        }),
      ),
    );
    this.#typing = h(
      'div',
      { class: 'seg-items', id: 'typing', role: 'radiogroup', dir: 'ltr' },
      ...LANGUAGES.map((language) =>
        h('button', {
          type: 'button',
          role: 'radio',
          'data-typing': language,
          onclick: () => this.setTypingLanguage(language),
        }),
      ),
    );
    this.#typing.addEventListener('keydown', (event) => {
      const index = LANGUAGES.indexOf(this.settings.value.typingLanguage);
      const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
      const next = LANGUAGES[index + step];
      if (step === 0 || !next) return;
      event.preventDefault();
      this.settings.set({ typingLanguage: next });
      this.#typing.querySelector<HTMLElement>(`[data-typing="${next}"]`)?.focus();
    });
    this.#digits.addEventListener('keydown', (event) => {
      const index = DIGITS.indexOf(this.settings.value.typedDigits);
      const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
      const next = DIGITS[index + step];
      if (step === 0 || !next) return;
      event.preventDefault();
      this.settings.set({ typedDigits: next });
      this.#digits.querySelector<HTMLElement>(`[data-digits="${next}"]`)?.focus();
    });
    // Each switch with its sign, and the button it folds into.
    const strip = (id: SwitchId, icon: string, items: HTMLElement): StripSwitch => {
      const sign = h('span', { class: 'seg-sign', html: icon });
      const now = h('span', { class: 'seg-now' });
      const fold = h(
        'button',
        {
          type: 'button',
          class: 'seg-fold',
          id: `${id}-fold`,
          'aria-haspopup': 'menu',
          'aria-expanded': 'false',
          onclick: () => this.#openSwitch(id),
        },
        h('span', { class: 'seg-sign', html: icon, 'aria-hidden': 'true' }),
        now,
        h('span', { class: 'seg-down', html: ICONS.down, 'aria-hidden': 'true' }),
      );
      return {
        element: h('div', { class: 'seg', 'data-switch': id }, sign, items, fold),
        sign,
        fold,
        now,
      };
    };
    this.#switches = {
      direction: strip('direction', ICONS.side, this.#direction),
      typing: strip('typing', ICONS.keyboard, this.#typing),
      digits: strip('digits', ICONS.digits, this.#digits),
    };
    const tool = (id: string, icon: string, run: () => void): HTMLButtonElement =>
      h('button', { type: 'button', class: 'tool', id, html: icon, onclick: run });
    this.#toolButtons = {
      open: tool('open', ICONS.open, () => this.run(() => this.openFile())),
      save: tool('save', ICONS.save, () => this.run(() => this.save())),
      find: tool('find', ICONS.find, () => this.toggleFind()),
      // Shown only while a Markdown file is in front.
      preview: tool('preview-tool', ICONS.preview, () => this.togglePreview()),
      // Shown only while a JSON, YAML or XML file is in front.
      fields: tool('fields-tool', ICONS.fields, () => this.toggleFields()),
      settings: tool('settings', ICONS.settings, () => this.toggleSettings()),
      more: tool('more', ICONS.more, () => this.#openMenu()),
    };
    this.#toolButtons.more.setAttribute('aria-haspopup', 'menu');
    this.#toolButtons.more.setAttribute('aria-expanded', 'false');
    this.#tools = h(
      'div',
      { class: 'tools', id: 'tools', role: 'toolbar' },
      ...Object.values(this.#toolButtons),
    );
    const controls = host.windowControls;
    if (controls) {
      const windowButton = (icon: string, run: () => void): HTMLButtonElement =>
        h('button', {
          type: 'button',
          class: 'win-button',
          html: icon,
          tabindex: '-1',
          onclick: run,
        });
      this.#winButtons.push(
        windowButton(ICONS.minimize, () => controls.minimize()),
        windowButton(ICONS.maximize, () => controls.toggleMaximize()),
        windowButton(ICONS.close, () => controls.close()),
      );
      this.#winButtons[2]?.classList.add('win-close');
      const onMaximized = (maximized: boolean): void => {
        this.#maximized = maximized;
        this.#renderMaximize();
      };
      controls.onMaximizedChange?.(onMaximized);
      void controls.isMaximized?.().then(onMaximized);
    }
    // First row: the icon and the tools on one side, the switches and the
    // window buttons on the other. The window is dragged by what is between.
    this.#strip = h(
      'header',
      {
        class: host.systemButtonsOnStrip ? 'strip system-buttons' : 'strip',
        id: 'strip',
        'data-tauri-drag-region': true,
      },
      this.#brand,
      this.#tools,
      h('div', { class: 'grow', 'data-tauri-drag-region': true }),
      h(
        'div',
        { class: 'switches', id: 'switches' },
        this.#switches.direction.element,
        this.#switches.typing.element,
        this.#switches.digits.element,
      ),
      controls ? h('div', { class: 'winctl' }, ...this.#winButtons) : undefined,
    );
    // A narrow window: the switches fold into buttons, one after the other.
    new ResizeObserver(() => this.#fitStrip()).observe(this.#strip);
    // Second row: the tabs alone. They keep their width; when they do not
    // fit, an arrow at each end moves through them.
    const tabArrow = (id: string, icon: string, by: 1 | -1): HTMLButtonElement =>
      h('button', {
        type: 'button',
        class: 'tab-scroll',
        id,
        html: icon,
        tabindex: '-1',
        hidden: true,
        onclick: () => this.#scrollTabs(by),
      });
    this.#tabBack = tabArrow('tabs-back', ICONS.back, -1);
    this.#tabOn = tabArrow('tabs-on', ICONS.on, 1);
    this.#tabRow = h(
      'div',
      { class: 'tabrow', id: 'tabrow' },
      this.#tabBack,
      this.#tabs,
      this.#tabOn,
      this.#newTab,
    );
    this.#top = h('div', { class: 'top', id: 'top' }, this.#strip, this.#tabRow);
    // The settings window: a press beside it closes it, and Tab stays inside it.
    this.#sheet.addEventListener('pointerdown', (event) => {
      if (event.target === this.#sheet) this.toggleSettings(false);
    });
    this.#sheet.addEventListener('keydown', (event) => {
      if (this.#sheetView) trapFocus(this.#sheetView.element, event);
    });
    this.#tabs.addEventListener('keydown', (event) => this.#tabKeys(event));
    this.#tabs.addEventListener('scroll', () => this.#showTabArrows(), { passive: true });
    // The wheel moves along the row.
    this.#tabs.addEventListener(
      'wheel',
      (event) => {
        if (event.deltaY === 0 || event.deltaX !== 0) return;
        this.#tabs.scrollBy({ left: event.deltaY * this.#tabsForward() });
        event.preventDefault();
      },
      { passive: false },
    );
    new ResizeObserver(() => this.#showTabArrows()).observe(this.#tabs);

    // --- The notice row ---
    this.#noticeText = h('span', { id: 'notice-text' });
    this.#noticeAction = h('button', {
      type: 'button',
      class: 'button',
      id: 'notice-action',
      hidden: true,
      onclick: () => this.#saveAsUtf8(),
    });
    this.#noticeReload = h('button', {
      type: 'button',
      class: 'button',
      id: 'notice-reload',
      onclick: () => {
        const doc = this.active;
        this.#setNotice(doc, undefined);
        if (doc) this.run(() => doc.editor.reload());
      },
    });
    this.#noticeCompare = h('button', {
      type: 'button',
      class: 'button',
      id: 'notice-compare',
      hidden: true,
      onclick: () => {
        const doc = this.active;
        if (doc) this.run(() => this.showComparison(doc));
      },
    });
    this.#noticeSaveAs = h('button', {
      type: 'button',
      class: 'button',
      id: 'notice-save-as',
      hidden: true,
      onclick: () => this.run(() => this.save(true)),
    });
    this.#noticeDismiss = h('button', {
      type: 'button',
      class: 'button',
      id: 'notice-dismiss',
      onclick: () => {
        this.#setNotice(this.active, undefined);
        this.focusBody();
      },
    });
    this.#notice = h(
      'div',
      { class: 'notice', id: 'notice', role: 'status', hidden: true },
      this.#noticeText,
      this.#noticeAction,
      this.#noticeReload,
      this.#noticeCompare,
      this.#noticeSaveAs,
      this.#noticeDismiss,
    );

    // --- The file, the pages, the empty window ---
    this.#find = new FindBar(
      this.messages,
      () => this.active?.editor,
      () => this.#renderTools(),
    );
    this.#editors = h('div', { class: 'editors', id: 'editor' });
    this.#pageElement = h('div', { class: 'page', id: 'page', hidden: true });
    this.#empty = h('div', { class: 'empty', id: 'empty', hidden: true });
    // The file (or the page or the empty window in its place), and beside it
    // the sheet of Settings when it is open.
    this.#body = h(
      'main',
      { class: 'body', id: 'body' },
      this.#find.element,
      h(
        'div',
        { class: 'body-row' },
        h('div', { class: 'body-main' }, this.#editors, this.#pageElement, this.#empty),
        this.#sheet,
      ),
    );
    this.#body.addEventListener('contextmenu', (event) => this.#openTextMenu(event));

    // --- The flags list and the status bar ---
    this.#flagsTitle = h('h2', { id: 'flags-title' });
    this.#flagsList = h('ol', { id: 'flags-list', class: 'panel-list' });
    this.#flagsClose = h('button', {
      type: 'button',
      class: 'icon-button',
      id: 'flags-close',
      html: ICONS.close,
      onclick: () => {
        this.#flagsOpen = false;
        this.#renderFlags();
        this.focusBody();
      },
    });
    this.#flags = h(
      'section',
      { class: 'panel flags', id: 'flags', hidden: true, 'aria-labelledby': 'flags-title' },
      h(
        'header',
        { class: 'panel-head' },
        this.#flagsTitle,
        h('span', { class: 'grow' }),
        this.#flagsClose,
      ),
      this.#flagsList,
    );
    const statusButton = (id: string, run: () => void): HTMLButtonElement =>
      h('button', { type: 'button', class: 'status-button', id, onclick: run });
    this.#statusFormat = h('span', { id: 'status-format' });
    this.#statusEncoding = statusButton('status-encoding', () => this.openCommands('encoding'));
    this.#statusEndings = statusButton('status-endings', () => this.openCommands('endings'));
    this.#statusReadOnly = h('span', { id: 'status-readonly', class: 'status-word', hidden: true });
    this.#statusMarks = statusButton('status-marks', () => this.toggleInspector());
    this.#statusMarks.classList.add('note');
    this.#statusFlags = statusButton('status-flags', () => {
      this.#flagsOpen = !this.#flagsOpen;
      // One list at a time above the status bar.
      if (this.#flagsOpen) this.#inspector.close();
      this.#renderFlags();
    });
    this.#statusSaved = h('span', { id: 'status-saved', 'data-unsaved': 'false' });
    this.#statusMode = h('span', { id: 'status-mode' });
    this.#statusKeyboard = h('span', {
      id: 'status-keyboard',
      class: 'keyboard',
      role: 'img',
      hidden: true,
    });
    this.#statusPosition = h('span', { id: 'status-position' });
    this.#status = h(
      'footer',
      { class: 'status', id: 'status' },
      this.#statusFormat,
      this.#statusEncoding,
      this.#statusEndings,
      this.#statusReadOnly,
      this.#statusMarks,
      this.#statusFlags,
      h('span', { class: 'grow' }),
      this.#statusSaved,
      this.#statusMode,
      this.#statusKeyboard,
      this.#statusPosition,
    );

    this.#overlay = h('div', { class: 'overlay', id: 'overlay' });
    this.updates = new UpdateFlow(this);
    this.#pasteOffer = new PasteOffer(this.messages);
    this.#inspector = new Inspector(this, this.#overlay);
    root.replaceChildren(
      this.#top,
      this.#band,
      this.updates.element,
      this.#notice,
      this.#body,
      this.#pasteOffer.element,
      this.#flags,
      this.#inspector.element,
      this.#status,
      this.#overlay,
    );

    window.addEventListener('keydown', (event) => this.#keydown(event));
    // Escape puts the card about an invisible character away, wherever the
    // keyboard is; the key then goes on to do whatever else it does.
    window.addEventListener(
      'keydown',
      (event) => {
        if (event.key === 'Escape') this.#inspector.hideCard();
      },
      true,
    );
    // The language of the keyboard shows in the letters it types.
    window.addEventListener(
      'keydown',
      (event) => {
        if (!event.ctrlKey && !event.metaKey && !event.altKey && event.key.length === 1) {
          this.#noteKeyboard(event.key);
        }
      },
      true,
    );
    // Text that arrives without a key of its own (an input method, a paste is not typing).
    window.addEventListener(
      'beforeinput',
      (event) => {
        if (event.inputType.startsWith('insert') && !event.inputType.includes('Paste')) {
          this.#noteKeyboard(event.data ?? '');
        }
      },
      true,
    );
    host.onThemeChange(() => this.#renderTheme());
    this.#systemContrast.addEventListener('change', () => {
      for (const doc of this.#spare ? [...this.docs, this.#spare] : this.docs) {
        this.configure(doc.editor, this.settings.value);
      }
      this.#renderTheme();
    });
    host.onLanguageChange(() => this.#relabel());
    settings.onChange((next, before) => this.#applySettings(next, before));

    document.head.append(this.#previewFonts);
    this.#renderPreviewFonts();
    this.session = new Session(this);
    this.#spare = this.#makeDoc();
    this.#relabel();
    this.#renderTheme();
    // The first start: the language of the window is asked for once; then,
    // where the app can look for new versions, whether it may.
    void this.#firstQuestions(options.askLanguage === true);
  }

  async #firstQuestions(language: boolean): Promise<void> {
    const chosen = language ? await this.#askLanguage() : this.host.getLanguage();
    if (this.settings.value.checkUpdates === 'ask' && (await this.updates.supported())) {
      this.#modal = true;
      try {
        const yes = await askUpdates(this.#overlay, chosen);
        this.settings.set({ checkUpdates: yes ? 'yes' : 'no' });
      } finally {
        this.#modal = false;
      }
      this.focusBody();
    }
    await this.updates.start();
  }

  // --- Files -----------------------------------------------------------------

  /** A new, empty file in a tab of its own. */
  newFile(): Doc {
    const doc = this.#takeDoc();
    this.activate(doc);
    return doc;
  }

  /** Lets the user pick a file and shows it in a tab. */
  async openFile(): Promise<void> {
    const file = await this.host.pickFile();
    if (!file) {
      this.focusBody();
      return;
    }
    await this.openHostFile(file);
  }

  /**
   * Shows a file the host has given us (picked, dropped, recent, opened from
   * outside). A file that is open already shows its tab.
   */
  async openHostFile(file: HostFile): Promise<Doc> {
    const already = this.docs.find((doc) => doc.fileId === file.id);
    if (already) {
      const waiting = already.waiting;
      // A file of the last session not read yet, or not found then: asked
      // for again, it is read now, and its text is there when this resolves.
      if (waiting) waiting.missing = false;
      this.activate(already);
      if (waiting) {
        await this.session.load(already);
        if (already.waiting) throw already.waiting.error;
      }
      return already;
    }
    const reused = this.active?.blank ? this.active : undefined;
    const doc = reused ?? this.#takeDoc();
    try {
      await doc.editor.openFile(file);
    } catch (error) {
      if (!reused) this.#remove(doc);
      throw error;
    }
    doc.fileId = file.id;
    if (file.readOnly) doc.notice = { kind: 'read-only' };
    this.activate(doc);
    void this.session.refreshRecent();
    return doc;
  }

  /**
   * Gives a file of the last session its tab without reading it or showing
   * it (D-096): the window is drawn once the one in front is chosen.
   */
  placeWaiting(entry: SessionFile): Doc {
    const doc = this.#takeDoc();
    doc.fileId = entry.file.id;
    doc.waiting = {
      file: entry.file,
      state: entry.state,
      ...(entry.folder ? { folder: entry.folder } : {}),
      missing: false,
    };
    return doc;
  }

  /** A file of the last session was read, or was not found: its tab and, in front, its page are drawn again. */
  restored(doc: Doc): void {
    if (!this.docs.includes(doc)) return;
    if (doc !== this.active) {
      this.#renderTabs();
      return;
    }
    // The keyboard goes to the text unless the user went somewhere else meanwhile.
    const focused = document.activeElement;
    const free = !focused || focused === document.body || doc.element.contains(focused);
    this.#renderAll();
    if (free && this.page === 'none' && !doc.waiting) doc.editor.focus();
  }

  /** Shows bytes the page read itself (a file dropped on the browser page) in a tab. */
  openBytes(bytes: Uint8Array, name: string): Doc {
    const doc = this.active?.blank ? this.active : this.#takeDoc();
    doc.fileId = undefined;
    doc.editor.load(bytes, name);
    this.activate(doc);
    return doc;
  }

  /** A new, empty file of a chosen format; saving suggests a name with its ending. */
  newFileOf(format: FormatId): Doc {
    const doc = this.newFile();
    doc.editor.setFormat(format);
    return doc;
  }

  /** Opens the compare page for a file and the version on the disk. */
  async showComparison(doc: Doc): Promise<void> {
    const comparison = await this.session.compare(doc);
    if (!comparison) return;
    this.activate(doc);
    this.comparison = comparison;
    if (this.page === 'compare') this.#renderBody(true);
    else this.showPage('compare');
  }

  /** "Keep mine": the text in the tab stays; the notice goes. */
  keepMine(doc: Doc): void {
    this.#setNotice(doc, undefined);
    this.showPage('none');
  }

  /** "Reload": the file as it is on the disk replaces the text in the tab. */
  reloadFromDisk(doc: Doc): void {
    this.#setNotice(doc, undefined);
    this.showPage('none');
    this.run(() => doc.editor.reload());
  }

  /** The keyboard's language, from a typed letter or from the host. */
  setKeyboard(language: 'ar' | 'en', fromHost = false): void {
    if (fromHost) this.keyboardFromHost = true;
    if (language === this.keyboard) return;
    this.keyboard = language;
    // The editors show it on the caret, where the caret touches no word.
    for (const doc of this.docs) doc.editor.setKeyboardLanguage(language);
    this.#renderKeyboard();
  }

  /** Asks a question in the window, as closing a file does. */
  askUser<T>(
    title: string,
    text: string,
    choices: readonly { label: string; value: T; main?: boolean }[],
    files: readonly AskedFile[] = [],
  ): Promise<T | undefined> {
    return this.#ask(title, text, choices, files);
  }

  /** A file as a question lists it: its name, and its folder or that it was never saved. */
  askedFile(name: string, file: HostFile | undefined): AskedFile {
    if (!file) return { name, note: this.messages.neverSaved };
    // Where the host names a file by its path, the folder is the rest of that path.
    const id = file.id;
    const folder =
      id.length > file.name.length + 1 && id.endsWith(file.name)
        ? id.slice(0, -file.name.length - 1)
        : '';
    return folder ? { name, note: folder } : { name };
  }

  /** Draws the empty window again (its recent files changed). */
  refreshEmpty(): void {
    this.#renderEmpty();
  }

  /** Shows a sample file. In the active tab, or a new one when `inNewTab` and that tab has content. */
  async loadSample(path: string, inNewTab = false): Promise<void> {
    const response = await fetch(`${this.#options.samplesUrl}${path}`);
    if (!response.ok) throw new Error(`${path}: ${response.status}`);
    const bytes = new Uint8Array(await response.arrayBuffer());
    const doc = this.active && (!inNewTab || this.active.blank) ? this.active : this.#takeDoc();
    doc.fileId = undefined;
    doc.editor.load(bytes, path.slice(path.lastIndexOf('/') + 1));
    this.activate(doc);
  }

  /** Saves the active file; `elsewhere` asks for a new place ("Save as"). */
  async save(elsewhere = false, doc = this.active): Promise<boolean> {
    // A file not read yet has no text of its own to write.
    if (!doc || doc.waiting) return false;
    try {
      const saved = elsewhere ? await doc.editor.saveAs() : await doc.editor.save();
      if (saved && doc.notice?.kind === 'unencodable') this.#setNotice(doc, undefined);
      return saved;
    } catch (error) {
      // A character the encoding cannot hold stops the save with a message.
      if (!(error instanceof EncodeError)) throw error;
      this.activate(doc);
      this.#showUnencodable(doc, error.encoding, true);
      return false;
    }
  }

  /** Closes a tab, asking first when the file has unsaved changes. Resolves to false if the user backs out. */
  async closeDoc(doc = this.active): Promise<boolean> {
    if (!doc) return false;
    if (doc.editor.status.unsaved) {
      this.activate(doc);
      const m = this.messages;
      const answer = await this.#ask(
        fill(m.closeUnsavedTitle, { name: this.nameOf(doc) }),
        m.closeUnsavedText,
        [
          { label: m.saveAndClose, value: 'save', main: true },
          { label: m.dontSave, value: 'discard' },
          { label: m.cancel, value: 'cancel' },
        ],
      );
      if (answer === undefined || answer === 'cancel') return false;
      if (answer === 'save' && !(await this.save(false, doc))) return false;
    }
    const index = this.docs.indexOf(doc);
    this.session.closed(doc);
    this.#remove(doc);
    if (this.page === 'compare' && this.comparison?.doc === doc) this.showPage('none');
    if (this.active === doc) {
      this.active = undefined;
      const next = this.docs[Math.min(index, this.docs.length - 1)];
      if (next) this.activate(next);
      else this.#renderAll();
    } else {
      this.#renderAll();
    }
    this.#reportUnsaved();
    return true;
  }

  activate(doc: Doc): void {
    if (!this.docs.includes(doc)) this.docs.push(doc);
    const changed = this.active !== doc;
    if (changed) this.#pasteOffer.hide();
    this.active = doc;
    this.page = 'none';
    this.#renderAll();
    if (changed) this.#find.refresh();
    this.#tabElements.get(doc)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    // A file of the last session is read as soon as it is in front.
    if (doc.waiting && !doc.waiting.missing) void this.session.load(doc);
    // Its page has no text to type in: the keyboard goes there once it is read.
    if (doc.waiting) (document.activeElement as HTMLElement | null)?.blur();
    else doc.editor.focus();
  }

  /** Moves to the tab after (1) or before (-1) the active one, round and round. */
  stepTab(by: 1 | -1): void {
    if (!this.active || this.docs.length < 2) return;
    const index = (this.docs.indexOf(this.active) + by + this.docs.length) % this.docs.length;
    const next = this.docs[index];
    if (next) this.activate(next);
  }

  /** Puts a tab at another place in the row. */
  moveDoc(doc: Doc, to: number): void {
    const from = this.docs.indexOf(doc);
    if (from < 0 || to < 0 || to >= this.docs.length || from === to) return;
    this.docs.splice(from, 1);
    this.docs.splice(to, 0, doc);
    this.#renderTabs();
  }

  nameOf(doc: Doc): string {
    return doc.editor.status.fileName ?? doc.waiting?.file.name ?? this.messages.newDocument;
  }

  /** The format of a file, in the interface language ("Plain text", "نص عادي"). */
  formatName(doc: Doc): string {
    const format = doc.editor.status.format;
    const names: Record<string, string> = this.messages.formats;
    return names[format.id] ?? format.name;
  }

  /**
   * What went wrong, in the interface language. A host says why a file
   * could not be read or written with one of three reasons; anything else is
   * a fault of ours and is shown as it is, never hidden.
   */
  #errorText(error: unknown): string {
    const m = this.messages;
    const failure = error as { name?: string; reason?: string; file?: { name?: string } } | null;
    const name = failure?.file?.name;
    if (failure?.name === 'HostFileError' && name) {
      const template =
        failure.reason === 'not-found'
          ? m.fileNotFound
          : failure.reason === 'denied'
            ? m.fileDenied
            : m.fileFailed;
      return fill(template, { name });
    }
    return `${m.failed} ${error instanceof Error ? error.message : String(error)}`;
  }

  /** For the tests: the active file's editor, opening an empty file when there is none. */
  editorForTests(): RasfEditor {
    return (this.active ?? this.newFile()).editor;
  }

  /** Resolves when the first editor's fonts are loaded and measured. */
  get ready(): Promise<void> {
    return (this.active ?? this.#spare)?.editor.fontsReady ?? Promise.resolve();
  }

  // --- What the window shows ---------------------------------------------------

  setDirection(mode: DirectionMode): void {
    this.active?.editor.setDirectionMode(mode);
    this.focusBody();
  }

  /**
   * Writes the reading order of the text the caret is in into the file, as a
   * direction mark, for programs that go by the first letter (decision D-056).
   * Only on the user's word: this is the one way Rasf adds such a character.
   */
  writeDirection(order?: 'ltr' | 'rtl'): void {
    const doc = this.active;
    if (!doc) return;
    const done = doc.editor.writeDirection(order);
    this.#setNotice(doc, { kind: 'direction', ...(done ?? { written: false }) });
    this.recountInvisible();
    this.focusBody();
  }

  /**
   * Copies the selection for a program that goes by the first letter of each
   * line: the same text, with a direction mark before each line that needs
   * one (decision D-100). The file is not changed, and plain copy stays as it
   * is (decision D-030).
   */
  async copyWithDirection(): Promise<void> {
    const doc = this.active;
    if (!doc) return;
    const copy = doc.editor.copyWithDirection();
    const done = copy.text !== '' && (await writeClipboard(copy.text));
    const notice: Notice = { kind: 'copied', marks: copy.marks, done };
    this.#setNotice(doc, notice);
    // It says that the copy was made and asks for nothing, so it leaves by
    // itself. A copy that failed stays until it is dismissed.
    if (done) {
      setTimeout(() => {
        if (doc.notice === notice) this.#setNotice(doc, undefined);
      }, COPIED_NOTICE_MS);
    }
    this.focusBody();
  }

  /**
   * Cuts or copies from the menu of the text, as the keys do (decision D-101).
   * A browser that refuses is said in the notice row.
   */
  clip(action: 'cut' | 'copy'): void {
    const doc = this.active;
    if (!doc) return;
    const done = action === 'cut' ? doc.editor.cut() : doc.editor.copy();
    if (!done) this.#setNotice(doc, { kind: 'copied', marks: 0, done: false });
  }

  /**
   * Pastes from the menu of the text. The clipboard has to be read, which a
   * browser may refuse or ask about; then the notice row says to use the keys.
   */
  async pasteFromMenu(): Promise<void> {
    const doc = this.active;
    if (!doc) return;
    let text: string;
    try {
      text = await navigator.clipboard.readText();
    } catch {
      this.#setNotice(doc, { kind: 'paste-refused' });
      this.focusBody();
      return;
    }
    if (text !== '') doc.editor.paste(text);
    else doc.editor.focus();
  }

  /** Which language typing gives from now on, in every file (decision D-060). */
  setTypingLanguage(language: TypingLanguage): void {
    this.settings.set({ typingLanguage: language });
    this.focusBody();
  }

  /** Which digits typing gives from now on, in every file (decision D-055). */
  setTypedDigits(digits: TypedDigits): void {
    this.settings.set({ typedDigits: digits });
    this.focusBody();
  }

  /** The one switch for the markers of invisible characters. On screen only. */
  toggleMarks(): void {
    this.settings.set({ showInvisibles: !this.settings.value.showInvisibles });
  }

  /** Opens or closes the list of invisible characters; `open` forces it open. */
  toggleInspector(open?: boolean): void {
    if (open ?? !this.#inspector.isOpen) {
      this.#flagsOpen = false;
      this.#renderFlags();
      this.showPage('none');
      this.#inspector.open();
    } else {
      this.#inspector.close();
      this.focusBody();
    }
    this.#renderStatus();
  }

  /** Counts the invisible characters of the file in front again, now. */
  recountInvisible(doc = this.active): void {
    if (!doc) return;
    clearTimeout(doc.marksTimer);
    doc.invisible = doc.editor.invisibleSummary();
    if (doc !== this.active) return;
    this.#renderStatus();
    this.#inspector.render();
  }

  /**
   * JSON, YAML, XML: shows the values as boxes, or the file as it is (decision
   * D-069). Remembered, and the same for every such file.
   */
  toggleFields(): void {
    const doc = this.active;
    if (!doc?.editor.hasFields) return;
    this.showPage('none');
    this.settings.set({ showFields: !this.settings.value.showFields });
    // The notice about typing outside a box belongs to the view.
    for (const open of this.docs) {
      if (open.notice?.kind === 'fields') this.#setNotice(open, undefined);
    }
    doc.editor.focus();
  }

  /** Markdown: shows or hides the preview beside the source. Remembered. */
  togglePreview(): void {
    if (this.active?.editor.status.format.id !== 'markdown') return;
    this.showPage('none');
    this.settings.set({ showPreview: !this.settings.value.showPreview });
  }

  toggleFind(): void {
    if (this.#find.isOpen) this.#find.close();
    else if (this.active) {
      this.showPage('none');
      this.#find.open();
    }
    this.#renderTools();
  }

  /**
   * Opens or closes Settings: a sheet beside the file, so every change shows
   * in the file at once. `open` forces it open or closed.
   */
  toggleSettings(open = !this.settingsOpen): void {
    if (open === this.settingsOpen) return;
    this.settingsOpen = open;
    this.#renderSheet();
    this.#renderTools();
    if (!open) this.updates.settingsClosed();
    if (open) this.#sheetView?.element.focus();
    else this.focusBody();
  }

  /** Opens the settings window at one of its sections: Help and About are two of them. */
  showSettings(section: Section): void {
    this.settingsSection = section;
    if (this.settingsOpen) this.#sheetView?.show(section);
    else this.toggleSettings(true);
  }

  /** The first start: asks for the language of the window, keeps the answer, and gives it. */
  async #askLanguage(): Promise<InterfaceLanguage> {
    this.#modal = true;
    let language: InterfaceLanguage;
    try {
      language = await askLanguage(this.#overlay, this.host.getLanguage());
      // Kept even when it is the one the system gave: the question is asked once.
      this.settings.set({ language });
    } finally {
      this.#modal = false;
    }
    this.focusBody();
    return language;
  }

  showPage(page: Page | 'settings'): void {
    // Settings was a page once; it is asked for by that name in a few places still.
    if (page === 'settings') {
      this.toggleSettings(true);
      return;
    }
    if (page === this.page) return;
    this.page = page;
    if (page !== 'none') this.#find.close();
    this.#renderBody();
    this.#renderTools();
    this.focusBody();
  }

  /** Puts the keyboard in the main part of the window: the page, the file, or the empty window. */
  focusBody(): void {
    if (this.page !== 'none') (focusable(this.#pageElement)[0] ?? this.#pageElement).focus();
    else if (this.active) this.active.editor.focus();
    else focusable(this.#empty)[0]?.focus();
  }

  /** Makes the text of every file larger or smaller by one step; 0 goes back to the normal size. */
  resize(by: 1 | -1 | 0): void {
    const now = this.settings.value;
    if (by === 0) {
      this.settings.set({
        arabicSize: DEFAULT_SETTINGS.arabicSize,
        latinSize: DEFAULT_SETTINGS.latinSize,
      });
      return;
    }
    const arabicSize = now.arabicSize + by;
    const latinSize = now.latinSize + by;
    // Both or neither, so the two fonts keep their proportion.
    if (
      arabicSize < RANGES.arabicSize.min ||
      arabicSize > RANGES.arabicSize.max ||
      latinSize < RANGES.latinSize.min ||
      latinSize > RANGES.latinSize.max
    ) {
      return;
    }
    this.settings.set({ arabicSize, latinSize });
  }

  // --- Commands ----------------------------------------------------------------

  /** Every action of the window, with its name in the interface language and its shortcut. */
  commands(messages: Messages = this.messages, withSamples = true): Command[] {
    return buildCommands(this, messages, withSamples);
  }

  /** How a command's shortcut reads, if it has one. */
  keysOf(command: Command): string | undefined {
    const first = command.keys?.[0];
    return command.keyLabel ?? (first ? shortcutLabel(first) : undefined);
  }

  /**
   * Opens the command box: every action, or only the ones about the file's
   * encoding or its line endings (from the status bar and the small menu).
   */
  openCommands(only?: 'encoding' | 'reopen' | 'convert' | 'endings'): void {
    this.#closeOverlay();
    const other = messagesFor(this.host.getLanguage() === 'ar' ? 'en' : 'ar');
    const otherTitles = new Map(this.commands(other).map((command) => [command.id, command.title]));
    const wanted = (id: string): boolean =>
      only === undefined
        ? true
        : only === 'encoding'
          ? id.startsWith('reopen.') || id.startsWith('convert.')
          : id.startsWith(`${only}.`);
    const items: BoxItem[] = this.commands()
      .filter((command) => command.enabled && wanted(command.id))
      .map((command) => ({
        id: command.id,
        title: command.title,
        group: this.messages.groups[command.group],
        search: `${command.title} ${otherTitles.get(command.id) ?? ''}`,
        keys: this.keysOf(command),
        run: command.run,
      }));
    this.#modal = true;
    this.#overlayOpen = openCommandBox(
      this.#overlay,
      items,
      {
        label: this.messages.commandBox,
        placeholder: this.messages.commandPlaceholder,
        none: this.messages.commandNone,
      },
      () => {
        this.#overlayOpen = undefined;
        this.#modal = false;
      },
    );
  }

  // --- Internals: files ----------------------------------------------------------

  /**
   * The theme the settings ask for. More contrast is on when the setting
   * says so, and also whenever the system asks for it.
   */
  themeChoice(s: Settings = this.settings.value): ThemeChoice {
    return {
      family: s.themeFamily,
      scheme: s.themeScheme,
      moreContrast: s.moreContrast || this.#systemContrast.matches,
      colours: s.tokenColours,
    };
  }

  /** What a new editor starts with: everything the settings say. */
  editorOptions(): Omit<EditorOptions, 'parent' | 'host'> {
    const s = this.settings.value;
    return {
      directionMode: s.directionMode,
      theme: this.themeChoice(s),
      fonts: editorFonts(s),
      showInvisibles: s.showInvisibles,
      invisibleStyle: s.invisibleStyle,
      sideRule: s.autoSide,
      lineHeight: s.lineHeight,
      wrapLines: s.wrapLines,
      pairBrackets: s.pairBrackets,
      typedDigits: s.typedDigits,
      typingLanguage: s.typingLanguage,
      caretFlag: s.caretFlag,
      fieldsView: s.showFields,
      label: this.messages.editorLabel,
    };
  }

  /** Makes an editor look and behave as the settings say. Changes only what differs. */
  configure(editor: RasfEditor, s: Settings): void {
    editor.setTheme(this.themeChoice(s));
    const { arabic, latin } = editor.fonts;
    if (
      arabic.family !== s.arabicFont ||
      arabic.size !== s.arabicSize ||
      latin.family !== s.latinFont ||
      latin.size !== s.latinSize
    ) {
      editor.setFonts(editorFonts(s));
    }
    editor.setShowInvisibles(s.showInvisibles);
    editor.setInvisibleStyle(s.invisibleStyle);
    editor.setSideRule(s.autoSide);
    editor.setLineHeight(s.lineHeight);
    editor.setWrapLines(s.wrapLines);
    editor.setPairBrackets(s.pairBrackets);
    editor.setTypedDigits(s.typedDigits);
    editor.setTypingLanguage(s.typingLanguage);
    editor.setCaretFlag(s.caretFlag);
    editor.setFieldsView(s.showFields);
  }

  #makeDoc(): Doc {
    const doc = new Doc(this.#editors, this.host, this.editorOptions(), () =>
      this.#reportUnsaved(),
    );
    const editor = doc.editor;
    editor.onStatusChange((status) => {
      // A file that was not valid UTF-8 is announced once, when it is opened.
      if (status.decodeFallback !== doc.lastFallback) {
        doc.lastFallback = status.decodeFallback;
        if (doc.lastFallback) doc.notice = { kind: 'fallback', fallback: doc.lastFallback };
        else if (doc.notice?.kind === 'fallback') doc.notice = undefined;
      }
      if (!this.docs.includes(doc)) return;
      this.#renderTabs();
      if (doc === this.active) {
        this.#renderPreview();
        this.#renderTools();
        this.#renderStatus();
        this.#renderDirection();
        this.#renderNotice();
        this.#renderTitle();
      }
    });
    this.#setFlagNote(doc);
    editor.onOutsideChange((change) => this.#setNotice(doc, { kind: change.kind }));
    // Typed outside every box of the Fields view: said once, until the notice is closed.
    editor.onFieldsRefused(() => {
      if (doc.notice === undefined) this.#setNotice(doc, { kind: 'fields' });
    });
    this.session.watch(doc);
    editor.onPaste((paste) => {
      if (doc === this.active && this.settings.value.pasteOffer)
        this.#pasteOffer.show(editor, paste);
    });
    editor.onTextChange(() => this.#pasteOffer.textChanged(editor));
    editor.onInvisiblePointed((pointed) => {
      if (doc === this.active) this.#inspector.pointed(editor, pointed);
    });
    editor.onFlagsChange((flags) => {
      doc.flags = flags;
      if (doc === this.active) this.#renderFlags();
    });
    editor.onCaretChange((position) => {
      doc.position = position;
      if (doc !== this.active) return;
      this.#renderPosition();
      // The word at the caret decides the language typing gives.
      this.#renderKeyboard();
      this.#inspector.selectionChanged();
    });
    editor.onTextChange(() => {
      if (doc === this.active) {
        this.#find.refresh();
        // A letter deleted ahead of the caret changes the word it touches.
        this.#renderKeyboard();
      }
      // Counting reads the whole text: after a pause, and a longer one for
      // a large file (0.1 s per megabyte, at most 2 s more), as for flags.
      clearTimeout(doc.marksTimer);
      if (doc === this.active) this.#inspector.hideCard();
      doc.marksTimer = setTimeout(
        () => this.recountInvisible(doc),
        150 + Math.min(2000, Math.floor(editor.length / 10_000)),
      );
    });
    return doc;
  }

  /** A document for new content: the one made ahead of time, or a new one. */
  #takeDoc(): Doc {
    const doc = this.#spare ?? this.#makeDoc();
    this.#spare = undefined;
    doc.editor.setDirectionMode(this.settings.value.directionMode);
    this.docs.push(doc);
    return doc;
  }

  #remove(doc: Doc): void {
    this.docs = this.docs.filter((other) => other !== doc);
    this.#tabElements.get(doc)?.remove();
    this.#tabElements.delete(doc);
    doc.destroy();
  }

  /** The host hears about all files together: unsaved if any of them is. */
  #reportUnsaved(): void {
    this.host.setUnsaved(this.docs.some((doc) => doc.editor.status.unsaved));
  }

  /** Runs an action and shows a failure instead of losing it. */
  run(action: () => Promise<unknown>): void {
    const doc = this.active;
    action().catch((error: unknown) => {
      this.#setNotice(this.active ?? doc, { kind: 'error', error });
    });
  }

  reopen(encoding: Encoding): void {
    const doc = this.active;
    if (!doc) return;
    this.run(async () => {
      try {
        await doc.editor.reopenWithEncoding(encoding);
        if (doc.notice?.kind === 'not-valid') this.#setNotice(doc, undefined);
      } catch (error) {
        if (!(error instanceof DecodeError)) throw error;
        this.#setNotice(doc, { kind: 'not-valid', encoding, byte: error.byteOffset });
      }
      doc.editor.focus();
    });
  }

  convert(encoding: Encoding, bom: boolean): void {
    const doc = this.active;
    if (!doc) return;
    try {
      doc.editor.convertEncoding(encoding, bom);
      if (doc.notice?.kind === 'unencodable') this.#setNotice(doc, undefined);
      doc.editor.focus();
    } catch (error) {
      if (!(error instanceof EncodeError)) throw error;
      this.#showUnencodable(doc, encoding, false);
    }
  }

  /** Says which characters the encoding cannot hold, and selects the first. */
  #showUnencodable(doc: Doc, encoding: Encoding, saving: boolean): void {
    const editor = doc.editor;
    const positions = editor.unencodable(encoding, 100);
    this.#setNotice(doc, { kind: 'unencodable', encoding, positions, saving });
    const first = positions[0];
    if (first !== undefined) {
      const point = editor.text.codePointAt(first) ?? 0;
      editor.select(first, first + (point > 0xffff ? 2 : 1));
      editor.focus();
    }
  }

  #saveAsUtf8(): void {
    const doc = this.active;
    if (!doc) return;
    this.#setNotice(doc, undefined);
    this.run(async () => {
      doc.editor.convertEncoding('utf-8', false);
      await this.save(false, doc);
    });
  }

  #ask<T>(
    title: string,
    text: string,
    choices: readonly { label: string; value: T; main?: boolean }[],
    files: readonly AskedFile[] = [],
  ): Promise<T | undefined> {
    this.#closeOverlay();
    this.#modal = true;
    return ask(this.#overlay, title, text, choices, files).finally(() => {
      this.#modal = false;
    });
  }

  // --- Internals: keys -------------------------------------------------------------

  #keydown(event: KeyboardEvent): void {
    // A key the editor or an open menu has used is not ours.
    if (event.defaultPrevented || event.isComposing) return;
    if (event.key === 'Escape' && !this.#modal) {
      if (this.#inspector.isOpen && this.#inspector.element.contains(document.activeElement)) {
        this.toggleInspector(false);
      } else if (this.#find.isOpen && this.page === 'none') this.#find.close();
      else if (this.settingsOpen && this.#sheet.contains(document.activeElement)) {
        this.toggleSettings(false);
      } else if (this.page !== 'none') this.showPage('none');
      else return;
      event.preventDefault();
      this.#renderTools();
      return;
    }
    const plainKey = !event.ctrlKey && !event.metaKey && !/^F\d+$/.test(event.code);
    if (plainKey) return;
    for (const command of this.commands(this.messages, false)) {
      if (!command.keys?.some((keys) => matchesShortcut(event, keys))) continue;
      // The key is ours even when the action cannot run now: the browser must not act on it.
      event.preventDefault();
      if (command.enabled && !this.#modal) {
        this.#closeOverlay();
        command.run();
      }
      return;
    }
  }

  /** Learns the keyboard's language from the last letter of what was typed. */
  #noteKeyboard(typed: string): void {
    if (this.keyboardFromHost) return;
    const last = [...typed].reverse().find((ch) => ARABIC_LETTER.test(ch) || LATIN_LETTER.test(ch));
    const language = last === undefined ? undefined : ARABIC_LETTER.test(last) ? 'ar' : 'en';
    if (language !== undefined) this.setKeyboard(language);
  }

  /** Arrow keys in the row of tabs. */
  #tabKeys(event: KeyboardEvent): void {
    const tab = (event.target as HTMLElement).closest<HTMLElement>('.tab');
    const doc = this.docs.find((other) => this.#tabElements.get(other) === tab);
    if (!doc) return;
    const index = this.docs.indexOf(doc);
    const forward = directionOf(this.host.getLanguage()) === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
    const backward = forward === 'ArrowLeft' ? 'ArrowRight' : 'ArrowLeft';
    const show = (to: number): void => {
      const next = this.docs[(to + this.docs.length) % this.docs.length];
      if (!next) return;
      event.preventDefault();
      this.activate(next);
      this.#tabElements.get(next)?.focus();
    };
    if (event.key === forward) show(index + 1);
    else if (event.key === backward) show(index - 1);
    else if (event.key === 'Home') show(0);
    else if (event.key === 'End') show(this.docs.length - 1);
    else if (event.key === 'Delete') {
      event.preventDefault();
      this.run(async () => {
        await this.closeDoc(doc);
        (this.active ? this.#tabElements.get(this.active) : this.#newTab)?.focus();
      });
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      this.activate(doc);
    }
  }

  /** Arrow keys in the direction switch: Left, Auto, Right, as on screen. */
  #directionKeys(event: KeyboardEvent): void {
    const current = this.active?.editor.directionMode;
    if (!current) return;
    const index = MODES.indexOf(current);
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    const next = MODES[index + step];
    if (step === 0 || !next) return;
    event.preventDefault();
    this.active?.editor.setDirectionMode(next);
    this.#direction.querySelector<HTMLElement>(`[data-mode="${next}"]`)?.focus();
  }

  /** F6: from the strip to the file to the status bar, and round. */
  cycleFocus(by: 1 | -1): void {
    const stripTarget = (): HTMLElement | undefined =>
      (this.active && this.#tabElements.get(this.active)) ?? this.#toolButtons.open;
    const parts: { root: HTMLElement; focus(): void }[] = [
      { root: this.#top, focus: () => stripTarget()?.focus() },
      { root: this.#body, focus: () => this.focusBody() },
      { root: this.#status, focus: () => focusable(this.#status)[0]?.focus() },
    ].filter((part) => part.root !== this.#status || focusable(this.#status).length > 0);
    const preview = this.page === 'none' ? this.active?.preview?.element : undefined;
    if (preview) parts.splice(2, 0, { root: preview, focus: () => preview.focus() });
    const sheet = this.settingsOpen ? this.#sheetView?.element : undefined;
    if (sheet) parts.splice(preview ? 3 : 2, 0, { root: sheet, focus: () => sheet.focus() });
    // The preview is inside the body: the innermost part that holds the keyboard counts.
    const at = parts.findLastIndex(
      (part) =>
        part.root.contains(document.activeElement) &&
        (part.root === preview || !preview?.contains(document.activeElement)) &&
        (part.root === sheet || !sheet?.contains(document.activeElement)),
    );
    const next = parts[((at < 0 ? 0 : at) + by + parts.length) % parts.length];
    next?.focus();
  }

  /** Opens the find row; with `withReplace`, the replace row under it too. */
  openFind(withReplace = false): void {
    if (!this.active) return;
    this.showPage('none');
    this.#find.open(withReplace);
    this.#renderTools();
  }

  stepFind(by: 1 | -1): void {
    if (!this.active) return;
    this.showPage('none');
    this.#find.step(by);
    this.#renderTools();
  }

  #closeOverlay(): void {
    this.#overlayOpen?.close();
    this.#overlayOpen = undefined;
  }

  /**
   * The menu of the text (decision D-101): a right click in the text, or the
   * menu key, opens a small menu of Rasf's own in place of the system's, so
   * that its own actions are there. Elsewhere the system's menu stays.
   */
  #openTextMenu(event: MouseEvent): void {
    const doc = this.active;
    const target = event.target;
    if (!doc || this.page !== 'none') return;
    if (!(target instanceof Element) || !doc.element.contains(target)) return;
    if (!target.closest('.cm-editor')) return;
    event.preventDefault();
    this.#closeOverlay();

    const m = this.messages;
    const editor = doc.editor;
    // From the keyboard there is no pointer: the menu opens at the caret.
    let { clientX: x, clientY: y } = event;
    if (event.button !== 2 && x === 0 && y === 0) {
      const caret = editor.caretRect();
      const box = doc.element.getBoundingClientRect();
      x = caret?.left ?? box.left + 24;
      y = caret?.bottom ?? box.top + 24;
    }
    const copyWith = this.commands(m, false).find((command) => command.id === 'direction.copy');
    const items: MenuItem[] = [
      { label: m.textMenu.cut, keys: shortcutLabel('Mod+KeyX'), run: () => this.clip('cut') },
      { label: m.textMenu.copy, keys: shortcutLabel('Mod+KeyC'), run: () => this.clip('copy') },
      {
        label: m.commands.copyWithDirection,
        keys: copyWith ? this.keysOf(copyWith) : undefined,
        run: () => void this.copyWithDirection(),
      },
      {
        label: m.textMenu.paste,
        keys: shortcutLabel('Mod+KeyV'),
        run: () => void this.pasteFromMenu(),
      },
      {
        label: m.textMenu.selectAll,
        separated: true,
        keys: shortcutLabel('Mod+KeyA'),
        run: () => editor.selectAll(),
      },
    ];
    const point = {
      x,
      y,
      toLeft: document.documentElement.dir === 'rtl',
      focus: () => editor.focus(),
    };
    this.#overlayOpen = openMenu(this.#overlay, point, m.textMenu.title, items, () => {
      this.#overlayOpen = undefined;
    });
  }

  #openMenu(): void {
    if (this.#overlayOpen) {
      this.#closeOverlay();
      return;
    }
    const byId = new Map(
      this.commands(this.messages, false).map((command) => [command.id, command]),
    );
    const item = (id: string, separated = false): MenuItem[] => {
      const command = byId.get(id);
      return command
        ? [
            {
              label: command.title,
              keys: this.keysOf(command),
              disabled: !command.enabled,
              separated,
              run: command.run,
            },
          ]
        : [];
    };
    const has = this.active !== undefined;
    const m = this.messages;
    const items: MenuItem[] = [
      ...item('file.new'),
      ...item('file.saveAs'),
      ...item('file.close'),
      {
        label: `${m.menu.reopen} ›`,
        separated: true,
        disabled: !has || !this.active?.editor.canReopen,
        run: () => this.openCommands('reopen'),
      },
      { label: `${m.menu.convert} ›`, disabled: !has, run: () => this.openCommands('convert') },
      { label: `${m.menu.endings} ›`, disabled: !has, run: () => this.openCommands('endings') },
      ...item('direction.write'),
      ...item('direction.copy'),
      {
        label: m.showMarks,
        separated: true,
        checked: this.settings.value.showInvisibles,
        run: () => this.toggleMarks(),
      },
      ...item('window.shortcuts'),
      ...item('window.help'),
      ...item('window.about'),
      {
        label: m.menu.allActions,
        separated: true,
        keys: shortcutLabel('Mod+Shift+KeyP'),
        run: () => this.openCommands(),
      },
    ];
    this.#overlayOpen = openMenu(this.#overlay, this.#toolButtons.more, m.more, items, () => {
      this.#overlayOpen = undefined;
    });
  }

  // --- Internals: settings, language, theme ---------------------------------------

  #applyLanguageSetting(): void {
    const choice = this.settings.value.language;
    this.host.setLanguage(choice === 'system' ? this.#systemLanguage : choice);
  }

  #applySettings(next: Settings, before: Settings): void {
    for (const doc of this.#spare ? [...this.docs, this.#spare] : this.docs) {
      this.configure(doc.editor, next);
    }
    if (
      next.themeFamily !== before.themeFamily ||
      next.themeScheme !== before.themeScheme ||
      next.moreContrast !== before.moreContrast
    ) {
      this.#renderTheme();
    }
    if (next.language !== before.language) this.#applyLanguageSetting();
    this.#renderPreviewFonts();
    this.#renderPreview();
    this.#renderTools();
    this.#renderStatus();
    this.#renderDirection();
    this.#inspector.render();
    this.#pageView?.update();
    this.#sheetView?.update();
  }

  /** The colours of the window come from the theme of the editor, so the two always match. */
  #renderTheme(): void {
    const theme: EditorTheme = resolveTheme(this.themeChoice(), this.host.getTheme());
    const style = document.documentElement.style;
    style.setProperty('--chrome', theme.window.background);
    style.setProperty('--chrome-fg', theme.window.text);
    style.setProperty('--chrome-muted', theme.window.muted);
    style.setProperty('--chrome-line', theme.window.line);
    style.setProperty('--chrome-hover', theme.window.hover);
    style.setProperty('--chrome-accent', theme.window.accent);
    style.setProperty('--chrome-soft', theme.window.soft);
    // The icon's arrows stand alone where the frame lets both colours be seen.
    const clear = ICON_COLOURS.every(
      (colour) => contrastRatio(colour, theme.window.background) >= 3,
    );
    document.documentElement.dataset['icon'] = clear ? 'symbol' : 'ground';
    style.setProperty('--surface', theme.editor.background);
    style.setProperty('--fg', theme.editor.text);
    style.setProperty('--muted', theme.editor.muted);
    style.setProperty('--faint', theme.editor.faint);
    style.setProperty('--line', theme.editor.line);
    style.setProperty('--accent', theme.editor.accent);
    style.setProperty('--on-accent', theme.editor.onAccent);
    style.setProperty('--match', theme.editor.match);
    style.setProperty('--danger', theme.syntax.invalid);
    style.setProperty('--mark', theme.syntax.number);
    // For the Markdown preview in the looks that take the theme's colours.
    style.setProperty('--syn-heading', theme.syntax.heading);
    style.setProperty('--syn-link', theme.syntax.link);
    style.setProperty('--syn-code', theme.syntax.code);
    style.setProperty('--syn-key', theme.syntax.key);
    style.setProperty('--syn-number', theme.syntax.number);
    style.setProperty('--added', theme.editor.added);
    const band = theme.window.band;
    this.#band.hidden = band === undefined;
    if (band) {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${String(band.width)}" height="${String(band.height)}" viewBox="0 0 ${String(band.width)} ${String(band.height)}">${band.svg}</svg>`;
      this.#band.style.height = `${String(band.height)}px`;
      this.#band.style.backgroundImage = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
    }
    document.documentElement.dataset['theme'] = theme.scheme;
    // The texture of the frame, for a theme that has one (decision D-070).
    const texture = theme.window.texture;
    style.setProperty(
      '--chrome-texture',
      texture
        ? `url("data:image/svg+xml,${encodeURIComponent(
            `<svg xmlns="http://www.w3.org/2000/svg" width="${String(texture.width)}" height="${String(texture.height)}" viewBox="0 0 ${String(texture.width)} ${String(texture.height)}">${texture.svg}</svg>`,
          )}")`
        : 'none',
    );
    document.documentElement.dataset['family'] = theme.family;
    document.documentElement.dataset['contrast'] = this.themeChoice().moreContrast
      ? 'more'
      : 'normal';
    this.#pageView?.update();
    this.#sheetView?.update();
  }

  /** Writes every fixed text of the window in the interface language. */
  #relabel(): void {
    const language = this.host.getLanguage();
    const m = (this.messages = messagesFor(language));
    document.documentElement.lang = language;
    document.documentElement.dir = directionOf(language);
    this.updates.render();

    const name = (element: HTMLElement, label: string, keys?: string): void => {
      element.title = keys ? `${label} (${shortcutLabel(keys)})` : label;
      element.setAttribute('aria-label', label);
    };
    this.#tabs.setAttribute('aria-label', m.tabs);
    name(this.#tabBack, m.tabsBack);
    name(this.#tabOn, m.tabsOn);
    name(this.#newTab, m.newTab, 'Mod+KeyN');
    this.#direction.setAttribute('aria-label', m.direction);
    for (const button of this.#direction.querySelectorAll('button')) {
      const mode = button.dataset['mode'] as DirectionMode;
      button.textContent = m[mode];
      button.title = `${m[`${mode}Hint`]}. ${m.onScreenOnly}`;
    }
    this.#typing.setAttribute('aria-label', m.typing);
    for (const button of this.#typing.querySelectorAll('button')) {
      const language = button.dataset['typing'] as TypingLanguage;
      button.textContent =
        LANGUAGE_FACES[language] ?? (language === 'system' ? m.typingSystem : m.auto);
      button.title = m.typingHint[language];
      button.setAttribute('aria-label', m.typingHint[language]);
    }
    this.#digits.setAttribute('aria-label', m.digits);
    for (const button of this.#digits.querySelectorAll('button')) {
      const digits = button.dataset['digits'] as TypedDigits;
      button.textContent = DIGIT_FACES[digits] ?? m.auto;
      button.title = `${m.digitsHint[digits]}. ${m.digitsNote}`;
      button.setAttribute('aria-label', m.digitsHint[digits]);
    }
    const switchNames: Record<SwitchId, string> = {
      direction: m.direction,
      typing: m.typing,
      digits: m.digits,
    };
    for (const id of SWITCHES) this.#switches[id].sign.title = switchNames[id];
    this.#tools.setAttribute('aria-label', m.tools);
    name(this.#toolButtons.open, m.open, 'Mod+KeyO');
    name(this.#toolButtons.save, m.save, 'Mod+KeyS');
    name(this.#toolButtons.find, m.find, 'Mod+KeyF');
    name(this.#toolButtons.preview, m.markdownPreview.tool, 'Mod+Shift+KeyM');
    name(this.#toolButtons.fields, m.fieldsTool, 'Mod+Shift+KeyL');
    name(this.#toolButtons.settings, m.settings, 'Mod+Comma');
    name(this.#toolButtons.more, m.more);
    const [minimize, maximize, close] = this.#winButtons;
    if (minimize) name(minimize, m.minimize);
    if (maximize) this.#renderMaximize();
    if (close) name(close, m.closeWindow);
    this.#status.setAttribute('aria-label', m.statusBar);
    name(this.#flagsClose, m.close);
    this.#noticeReload.textContent = m.reload;
    this.#noticeAction.textContent = m.saveAsUtf8;
    this.#noticeDismiss.textContent = m.dismiss;
    this.#noticeCompare.textContent = m.compare;
    this.#noticeSaveAs.textContent = m.commands.saveAs;
    this.#statusReadOnly.textContent = m.readOnly;
    this.#statusReadOnly.title = m.readOnlyHint;
    this.#find.setMessages(m);
    this.#pasteOffer.setMessages(m);
    for (const doc of this.#spare ? [...this.docs, this.#spare] : this.docs) {
      doc.editor.setLabel(m.editorLabel);
      // The words beside a flagged line are written again in the new language.
      this.#setFlagNote(doc);
      doc.preview?.setMessages(m);
    }
    this.#closeOverlay();
    this.#renderEmpty();
    // The page is drawn again in the new language; the keyboard stays on the same control.
    const focused = document.activeElement;
    const group =
      this.#pageElement.contains(focused) || this.#sheet.contains(focused)
        ? focused?.closest('[id]')?.id
        : undefined;
    this.#renderAll(true);
    if (group) {
      const again = document.getElementById(group);
      (again?.querySelector<HTMLElement>('[tabindex="0"]') ?? again)?.focus();
    }
  }

  // --- Internals: drawing ------------------------------------------------------------

  #renderAll(rebuildPage = false): void {
    this.#renderTabs();
    this.#renderBody(rebuildPage);
    this.#renderSheet(rebuildPage);
    this.#renderTools();
    this.#renderDirection();
    this.#renderStatus();
    this.#renderNotice();
    this.#renderFlags();
    this.#inspector.hideCard();
    this.#inspector.render();
    this.#renderTitle();
  }

  /** The middle window button: Maximise, or Restore while the window fills the screen. */
  #renderMaximize(): void {
    const button = this.#winButtons[1];
    if (!button) return;
    const label = this.#maximized ? this.messages.restoreWindow : this.messages.maximize;
    button.innerHTML = this.#maximized ? ICONS.restore : ICONS.maximize;
    button.title = label;
    button.setAttribute('aria-label', label);
  }

  #renderTitle(): void {
    const doc = this.active;
    const app = this.messages.appName;
    document.title = doc
      ? `${doc.editor.status.unsaved ? '● ' : ''}${this.nameOf(doc)} · ${app}`
      : app;
  }

  #renderTabs(): void {
    const m = this.messages;
    // Which files are open, their order and the one in front: for the next start.
    // (The first drawing happens before the session exists.)
    (this.session as Session | undefined)?.changed();
    for (const doc of this.docs) {
      let tab = this.#tabElements.get(doc);
      if (!tab) {
        tab = this.#makeTab(doc);
        this.#tabElements.set(doc, tab);
      }
      const status = doc.editor.status;
      const active = doc === this.active;
      const name = this.nameOf(doc);
      const [nameElement, detail, close] = [...tab.children] as [
        HTMLElement,
        HTMLElement,
        HTMLElement,
      ];
      const missing = doc.waiting?.missing === true;
      nameElement.textContent = name;
      // The format and the unsaved state, for people who do not see the dot
      // (a file that is not found says so instead: its name is struck through).
      detail.textContent = missing
        ? m.tabMissing
        : fill(status.unsaved ? m.tabUnsaved : m.tabSaved, { format: this.formatName(doc) });
      tab.title = missing ? `${name} · ${m.missingTitle}` : `${name} · ${this.formatName(doc)}`;
      tab.classList.toggle('active', active);
      tab.classList.toggle('unsaved', status.unsaved);
      tab.classList.toggle('missing', missing);
      this.#renderWaiting(doc);
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
      const closeLabel = fill(m.closeTab, { name });
      close.title = `${closeLabel} (${shortcutLabel('Mod+KeyW')})`;
      close.setAttribute('aria-label', closeLabel);
      doc.element.hidden = !active || this.page !== 'none';
    }
    // The order of the row follows the order of the files.
    this.docs.forEach((doc, index) => {
      const tab = this.#tabElements.get(doc);
      if (tab && this.#tabs.children[index] !== tab) {
        this.#tabs.insertBefore(tab, this.#tabs.children[index] ?? null);
        this.#showTabArrows();
      }
    });
  }

  /**
   * In place of the editor of a file of the last session. Nothing while it
   * is read; where it is not found, why, where it was, and what can be done.
   */
  #renderWaiting(doc: Doc): void {
    const waiting = doc.waiting;
    const element = doc.element;
    element.classList.toggle('waiting', waiting !== undefined);
    if (!waiting) {
      if (element.dataset['waiting'] === undefined) return;
      delete element.dataset['waiting'];
      element.querySelector(':scope > .doc-waiting')?.remove();
      return;
    }
    // Drawn again only when it changes (or the language does).
    const key = `${waiting.missing ? 'missing' : 'reading'}:${document.documentElement.lang}`;
    if (element.dataset['waiting'] === key) return;
    element.dataset['waiting'] = key;
    element.querySelector(':scope > .doc-waiting')?.remove();
    const m = this.messages;
    const error = waiting.error as { reason?: string } | undefined;
    const notFound = error === undefined || error.reason === 'not-found';
    const panel = h(
      'div',
      { class: 'doc-waiting' },
      waiting.missing &&
        h(
          'div',
          { class: 'doc-missing', role: 'status' },
          h('h2', {}, notFound ? m.missingTitle : m.unreadableTitle),
          h('p', { class: 'doc-missing-name' }, h('bdi', {}, waiting.file.name)),
          waiting.folder && h('p', { class: 'doc-missing-folder', dir: 'ltr' }, waiting.folder),
          notFound && h('p', { class: 'doc-missing-text' }, m.missingText),
          h(
            'div',
            { class: 'doc-missing-actions' },
            h(
              'button',
              {
                type: 'button',
                class: 'button main',
                onclick: () => {
                  waiting.missing = false;
                  this.#renderTabs();
                  void this.session.load(doc);
                },
              },
              m.tryAgain,
            ),
            h(
              'button',
              {
                type: 'button',
                class: 'button',
                onclick: () => this.run(() => this.closeDoc(doc)),
              },
              m.commands.closeTab,
            ),
          ),
        ),
    );
    element.append(panel);
  }

  /** +1 when the row of tabs runs to the right (a left-to-right window), -1 when to the left. */
  #tabsForward(): 1 | -1 {
    return getComputedStyle(this.#tabs).direction === 'rtl' ? -1 : 1;
  }

  /** Moves the row of tabs by most of its width, towards its end (1) or its start (-1). */
  #scrollTabs(by: 1 | -1): void {
    const step = Math.max(120, this.#tabs.clientWidth * 0.7);
    this.#tabs.scrollBy({ left: by * step * this.#tabsForward(), behavior: 'smooth' });
  }

  /** Shows the two arrows when the tabs do not fit, each one while there is something that way. */
  #showTabArrows(): void {
    const hidden = this.#tabs.scrollWidth - this.#tabs.clientWidth;
    const crowded = hidden > 1;
    const at = Math.abs(this.#tabs.scrollLeft);
    this.#tabBack.hidden = !crowded;
    this.#tabOn.hidden = !crowded;
    this.#tabBack.disabled = at <= 1;
    this.#tabOn.disabled = at >= hidden - 1;
  }

  #makeTab(doc: Doc): HTMLElement {
    const close = h('button', {
      type: 'button',
      class: 'tab-close',
      tabindex: '-1',
      'aria-hidden': 'true',
      html: ICONS.close,
      onclick: (event: MouseEvent) => {
        event.stopPropagation();
        this.run(() => this.closeDoc(doc));
      },
    });
    const tab = h(
      'div',
      { class: 'tab', role: 'tab', id: `tab-${doc.id}`, 'aria-controls': `doc-${doc.id}` },
      h('bdi', { class: 'tab-name' }),
      h('span', { class: 'visually-hidden' }),
      close,
    );
    tab.addEventListener('pointerdown', (event) => this.#dragTab(doc, event));
    // The middle button closes a tab, as in browsers. (Stopping the press
    // keeps the browser from starting its own scrolling with that button.)
    tab.addEventListener('mousedown', (event) => {
      if (event.button === 1) event.preventDefault();
    });
    tab.addEventListener('mouseup', (event) => {
      if (event.button !== 1) return;
      event.preventDefault();
      this.run(() => this.closeDoc(doc));
    });
    return tab;
  }

  /** A press on a tab shows its file; dragging it sideways moves it along the row. */
  #dragTab(doc: Doc, event: PointerEvent): void {
    if (event.button !== 0 || (event.target as Element).closest('.tab-close')) return;
    event.preventDefault();
    this.activate(doc);
    const startX = event.clientX;
    let moving = false;
    const move = (at: PointerEvent): void => {
      if (!moving && Math.abs(at.clientX - startX) < 8) return;
      moving = true;
      this.#strip.classList.add('dragging');
      const row = this.#tabs.getBoundingClientRect();
      const under = document
        .elementFromPoint(at.clientX, row.top + row.height / 2)
        ?.closest<HTMLElement>('.tab');
      const over = this.docs.find((other) => this.#tabElements.get(other) === under);
      if (!under || !over || over === doc) return;
      const box = under.getBoundingClientRect();
      const middle = box.left + box.width / 2;
      const to = this.docs.indexOf(over);
      // Move only once the pointer is past the middle of the other tab, so
      // two tabs of different widths do not swap back and forth.
      const towardsRight = to > this.docs.indexOf(doc) !== (document.documentElement.dir === 'rtl');
      if (towardsRight ? at.clientX > middle : at.clientX < middle) this.moveDoc(doc, to);
    };
    const end = (): void => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      this.#strip.classList.remove('dragging');
      doc.editor.focus();
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  }

  #renderBody(rebuildPage = false): void {
    const page = this.page;
    this.#pageElement.hidden = page === 'none';
    if (page === 'none' || rebuildPage || this.#pageElement.dataset['page'] !== page) {
      this.#pageView?.destroy();
      this.#pageView = undefined;
      this.#pageElement.replaceChildren();
      delete this.#pageElement.dataset['page'];
    }
    if (page !== 'none' && !this.#pageView) {
      this.#pageView =
        page === 'compare' && this.comparison
          ? comparePage(this, this.comparison)
          : shortcutsPage(this);
      this.#pageElement.dataset['page'] = page;
      this.#pageElement.replaceChildren(this.#pageView.element);
    }
    this.#empty.hidden = page !== 'none' || this.active !== undefined;
    this.#editors.hidden = page !== 'none' || this.active === undefined;
    for (const doc of this.docs) doc.element.hidden = doc !== this.active || page !== 'none';
    this.#renderPreview();
  }

  /** The sheet of Settings beside the file. `rebuild` draws it again (another language). */
  #renderSheet(rebuild = false): void {
    if (rebuild || !this.settingsOpen) {
      this.#sheetView?.destroy();
      this.#sheetView = undefined;
      this.#sheet.replaceChildren();
    }
    this.#sheet.hidden = !this.settingsOpen;
    if (!this.settingsOpen) return;
    if (!this.#sheetView) {
      this.#sheetView = settingsPage(this);
      this.#sheet.replaceChildren(this.#sheetView.element);
    }
    this.#sheetView.update();
  }

  /** The preview beside a Markdown file: there while the setting says so. */
  #renderPreview(): void {
    const wanted = this.settings.value.showPreview;
    for (const doc of this.docs) {
      const has = wanted && doc.editor.status.format.id === 'markdown';
      if (has && !doc.preview && doc === this.active) {
        const host = this.host;
        doc.preview = new Preview(
          doc.element,
          doc.editor,
          this.messages,
          `preview-${String(doc.id)}`,
          {
            ...(host.openLink ? { openLink: (address: string) => host.openLink?.(address) } : {}),
            ...(host.readPicture
              ? {
                  // A file that was never saved has no place: nothing is beside it.
                  readPicture: (path: string) =>
                    doc.fileId !== undefined && host.readPicture
                      ? host.readPicture(
                          { id: doc.fileId, name: doc.editor.status.fileName ?? '' },
                          path,
                        )
                      : Promise.resolve(undefined),
                }
              : {}),
          },
        );
      } else if (!has && doc.preview) {
        doc.preview.destroy();
        doc.preview = undefined;
      }
      doc.element.classList.toggle('with-preview', doc.preview !== undefined);
    }
    if (this.page === 'none') this.active?.preview?.align();
  }

  /** The preview's type: the user's Arabic font for Arabic, the interface serif for the rest. */
  #renderPreviewFonts(): void {
    const s = this.settings.value;
    const fonts = previewFonts(editorFonts(s));
    // The look of the preview: the style sheet reads it from the page.
    document.documentElement.dataset['previewLook'] = s.previewLook;
    if (this.#previewFonts.textContent !== fonts.css) this.#previewFonts.textContent = fonts.css;
    const style = document.documentElement.style;
    style.setProperty('--preview-prose', fonts.prose);
    style.setProperty('--preview-code', fonts.code);
    style.setProperty('--preview-size', `${String(Math.max(s.arabicSize, s.latinSize) + 1)}px`);
    style.setProperty('--preview-code-size', `${String(s.latinSize - 1)}px`);
    // A page of running text needs a little less room between lines than a file of code.
    style.setProperty('--preview-line', String(Math.min(2.2, Math.max(1.5, s.lineHeight - 0.1))));
  }

  #renderEmpty(): void {
    const m = this.messages;
    const action = (id: string, label: string, keys: string, main: boolean, run: () => void) =>
      h(
        'button',
        { type: 'button', id, class: main ? 'button main' : 'button', onclick: run },
        label,
        h('kbd', {}, shortcutLabel(keys)),
      );
    this.#empty.replaceChildren(
      h('div', { class: 'empty-icon', html: APP_ICON_GROUND }),
      h('h1', {}, m.emptyTitle),
      h('p', {}, m.emptyText),
      h(
        'div',
        { class: 'empty-actions' },
        action('empty-open', m.openFile, 'Mod+KeyO', true, () => this.run(() => this.openFile())),
        action('empty-new', m.newFile, 'Mod+KeyN', false, () => this.newFile()),
      ),
      ...this.#recentList(),
    );
  }

  /** The recent files under the two buttons of the empty window (docs/design.md). */
  #recentList(): HTMLElement[] {
    const recent = this.session?.recent ?? [];
    if (recent.length === 0) return [];
    const m = this.messages;
    return [
      h(
        'section',
        { class: 'empty-recent', id: 'empty-recent', 'aria-labelledby': 'empty-recent-title' },
        h('h2', { id: 'empty-recent-title' }, m.recent),
        h(
          'ul',
          {},
          ...recent.map((entry) =>
            h(
              'li',
              {},
              h(
                'button',
                {
                  type: 'button',
                  class: 'recent-file',
                  title: entry.folder,
                  onclick: () => this.run(() => this.session.openRecent(entry)),
                },
                h('span', { class: 'recent-name', dir: 'auto' }, entry.name),
                h('span', { class: 'recent-folder', dir: 'auto' }, entry.folder),
              ),
            ),
          ),
        ),
      ),
    ];
  }

  #renderTools(): void {
    // A file of the last session not read yet has nothing to save or search.
    const has = this.active !== undefined && !this.active.waiting;
    this.#toolButtons.save.disabled = !has;
    this.#toolButtons.find.disabled = !has;
    this.#toolButtons.find.setAttribute('aria-pressed', String(this.#find.isOpen));
    this.#toolButtons.preview.hidden = this.active?.editor.status.format.id !== 'markdown';
    this.#toolButtons.preview.setAttribute(
      'aria-pressed',
      String(this.settings.value.showPreview && this.page === 'none'),
    );
    this.#toolButtons.fields.hidden = !(this.active?.editor.hasFields ?? false);
    this.#toolButtons.fields.setAttribute(
      'aria-pressed',
      String(this.settings.value.showFields && this.page === 'none'),
    );
    this.#toolButtons.settings.setAttribute('aria-pressed', String(this.settingsOpen));
  }

  #renderDirection(): void {
    const mode = this.active?.editor.directionMode ?? this.settings.value.directionMode;
    const has = this.active !== undefined;
    for (const button of this.#direction.querySelectorAll('button')) {
      const own = button.dataset['mode'] === mode;
      button.setAttribute('aria-checked', String(own));
      button.disabled = !has;
      button.tabIndex = own ? 0 : -1;
    }
    this.#statusMode.textContent = has ? this.messages[mode] : '';
    this.#statusMode.title = fill(this.messages.directionNow, { mode: this.messages[mode] });
    const typing = this.settings.value.typingLanguage;
    for (const button of this.#typing.querySelectorAll('button')) {
      const own = button.dataset['typing'] === typing;
      button.setAttribute('aria-checked', String(own));
      button.tabIndex = own ? 0 : -1;
    }
    const digits = this.settings.value.typedDigits;
    for (const button of this.#digits.querySelectorAll('button')) {
      const own = button.dataset['digits'] === digits;
      button.setAttribute('aria-checked', String(own));
      button.tabIndex = own ? 0 : -1;
    }
    // The folded buttons say the same.
    const m = this.messages;
    const said: Record<SwitchId, [string, string]> = {
      direction: [m.direction, m[mode]],
      typing: [m.typing, LANGUAGE_FACES[typing] ?? (typing === 'system' ? m.typingSystem : m.auto)],
      digits: [m.digits, DIGIT_FACES[digits] ?? m.auto],
    };
    for (const id of SWITCHES) {
      const { fold, now } = this.#switches[id];
      const [name, choice] = said[id];
      now.textContent = choice;
      fold.title = `${name}: ${choice}`;
      fold.setAttribute('aria-label', fold.title);
      fold.disabled = id === 'direction' && !has;
    }
    this.#fitStrip();
  }

  /**
   * Folds the switches into buttons while the strip does not fit the window:
   * the digits first, the side of the lines last. When even that is too wide,
   * the folded buttons show their sign alone.
   */
  #fitStrip(): void {
    const strip = this.#strip;
    const fits = (): boolean => strip.scrollWidth <= strip.clientWidth;
    for (const id of SWITCHES) delete this.#switches[id].element.dataset['folded'];
    delete strip.dataset['tight'];
    for (const id of SWITCHES) {
      if (fits()) return;
      this.#switches[id].element.dataset['folded'] = 'true';
    }
    if (!fits()) strip.dataset['tight'] = 'true';
  }

  /** The menu of a folded switch: its three choices, each with what it does. */
  #openSwitch(id: SwitchId): void {
    if (this.#overlayOpen) {
      this.#overlayOpen.close();
      return;
    }
    const m = this.messages;
    const s = this.settings.value;
    const mode = this.active?.editor.directionMode ?? s.directionMode;
    // In the order the choices are read in on the strip.
    const inOrder = <T>(list: readonly T[]): T[] =>
      document.documentElement.dir === 'rtl' ? [...list].reverse() : [...list];
    const items: MenuItem[] =
      id === 'direction'
        ? inOrder(MODES).map((value) => ({
            label: m[value],
            hint: m[`${value}Hint`],
            checked: value === mode,
            run: () => this.setDirection(value),
          }))
        : id === 'typing'
          ? inOrder(LANGUAGES).map((value) => ({
              label: LANGUAGE_FACES[value] ?? m.auto,
              hint: m.typingHint[value],
              checked: value === s.typingLanguage,
              run: () => this.setTypingLanguage(value),
            }))
          : inOrder(DIGITS).map((value) => ({
              label: DIGIT_FACES[value] ?? m.auto,
              hint: m.digitsHint[value],
              checked: value === s.typedDigits,
              run: () => this.setTypedDigits(value),
            }));
    const { fold } = this.#switches[id];
    const names: Record<SwitchId, string> = {
      direction: m.direction,
      typing: m.typing,
      digits: m.digits,
    };
    this.#overlayOpen = openMenu(this.#overlay, fold, names[id], items, () => {
      this.#overlayOpen = undefined;
    });
  }

  encodingName(encoding: Encoding, bom: boolean, messages = this.messages): string {
    return bom ? `${ENCODING_NAMES[encoding]} ${messages.withBom}` : ENCODING_NAMES[encoding];
  }

  #renderStatus(): void {
    const m = this.messages;
    // A file of the last session not read yet, or not found, has nothing to say here.
    const doc = this.active?.waiting ? undefined : this.active;
    for (const element of [
      this.#statusFormat,
      this.#statusEncoding,
      this.#statusEndings,
      this.#statusSaved,
      this.#statusMode,
      this.#statusPosition,
    ]) {
      element.hidden = doc === undefined;
    }
    this.#renderKeyboard();
    this.#renderPosition();
    if (!doc) {
      this.#statusReadOnly.hidden = true;
      this.#statusMarks.hidden = true;
      this.#statusFlags.hidden = true;
      this.#statusSaved.dataset['unsaved'] = 'false';
      return;
    }
    const status = doc.editor.status;
    // A file that cannot be changed on disk: said once in a notice, kept here as a word.
    const file = doc.editor.file;
    this.#statusReadOnly.hidden = !file || this.host.canWrite(file);
    this.#statusFormat.textContent = this.formatName(doc);
    const encoding = this.encodingName(status.profile.encoding, status.profile.bom);
    this.#statusEncoding.textContent = encoding;
    this.#statusEncoding.title = fill(m.encodingButton, { value: encoding });
    this.#statusEncoding.setAttribute('aria-label', this.#statusEncoding.title);
    const runs = status.profile.lineEndings;
    const endings =
      runs.length === 0
        ? m.lineEndingsNone
        : new Set(runs.map((run) => run.ending)).size > 1
          ? m.lineEndingsMixed
          : runs[0]?.ending === '\r\n'
            ? 'CRLF'
            : runs[0]?.ending === '\r'
              ? 'CR'
              : 'LF';
    this.#statusEndings.textContent = endings;
    this.#statusEndings.title = fill(m.endingsButton, { value: endings });
    this.#statusEndings.setAttribute('aria-label', this.#statusEndings.title);
    const { total, misleading } = doc.invisible;
    this.#statusMarks.hidden = total === 0;
    this.#statusMarks.textContent =
      misleading.length > 0
        ? fill(m.hiddenMarksToCheck, { count: total, danger: misleading.length })
        : fill(m.hiddenMarks, { count: total });
    this.#statusMarks.classList.toggle('danger', misleading.length > 0);
    this.#statusMarks.title = m.invisible.title;
    this.#statusMarks.setAttribute('aria-expanded', String(this.#inspector.isOpen && total > 0));
    this.#statusSaved.textContent = status.unsaved ? m.unsaved : '';
    this.#statusSaved.dataset['unsaved'] = String(status.unsaved);
  }

  #renderPosition(): void {
    const doc = this.active;
    this.#statusPosition.textContent = doc ? fill(this.messages.position, doc.position) : '';
  }

  /**
   * The sign in the status bar: the language the next typed letter will be
   * in (D-098), as the flag on the caret shows it. By the place of the caret
   * that is the word the caret touches; elsewhere the keyboard of the system.
   */
  #renderKeyboard(): void {
    const m = this.messages;
    const doc = this.active?.waiting ? undefined : this.active;
    const language = doc?.editor.typedLanguage ?? this.keyboard;
    this.#statusKeyboard.hidden = language === undefined;
    this.#statusKeyboard.textContent =
      language === 'ar' ? m.keyboardSignArabic : m.keyboardSignEnglish;
    const label = language === 'ar' ? m.keyboardArabic : m.keyboardEnglish;
    this.#statusKeyboard.title = label;
    this.#statusKeyboard.setAttribute('aria-label', label);
  }

  #setNotice(doc: Doc | undefined, notice: Notice | undefined): void {
    if (doc) doc.notice = notice;
    else this.#orphanNotice = notice;
    this.#renderNotice();
  }

  #noticeText_(shown: Notice, doc: Doc | undefined): string {
    const m = this.messages;
    switch (shown.kind) {
      case 'modified':
        return m.changedOutside;
      case 'deleted':
        return m.deletedOutside;
      case 'read-only':
        return fill(m.readOnlyFile, { name: doc ? this.nameOf(doc) : '' });
      case 'error':
        return this.#errorText(shown.error);
      case 'fallback': {
        const { invalidUtf8At, ignoredBom } = shown.fallback;
        return ignoredBom
          ? fill(m.ignoredBom, { encoding: ENCODING_NAMES[ignoredBom] })
          : fill(m.notUtf8, { byte: invalidUtf8At });
      }
      case 'fields':
        return m.fieldsOnly;
      case 'direction':
        return shown.mark === undefined
          ? m.directionNoText
          : fill(shown.written ? m.directionWritten : m.directionAlready, {
              mark: m.invisible.names[shown.mark],
            });
      case 'copied':
        if (!shown.done) return m.copyFailed;
        return shown.marks === 0
          ? m.copiedNoMarks
          : fill(m.copiedWithMarks, { count: shown.marks });
      case 'paste-refused':
        return fill(m.pasteRefused, { keys: shortcutLabel('Mod+KeyV') });
      case 'not-valid':
        return fill(m.notValidIn, {
          encoding: ENCODING_NAMES[shown.encoding],
          byte: shown.byte ?? '?',
        });
      case 'unencodable': {
        const first = shown.positions[0] ?? 0;
        const point = doc?.editor.text.codePointAt(first) ?? 0;
        const text = fill(shown.saving ? m.cannotSave : m.cannotConvert, {
          char: `“${String.fromCodePoint(point)}”`,
          code: `U+${point.toString(16).toUpperCase().padStart(4, '0')}`,
          line: doc?.editor.position(first).line ?? 1,
          encoding: ENCODING_NAMES[shown.encoding],
        });
        if (shown.positions.length < 2) return text;
        const count = shown.positions.length >= 100 ? '100+' : shown.positions.length;
        return `${text} ${fill(m.andMore, { count })}`;
      }
    }
  }

  #renderNotice(): void {
    const doc = this.active;
    const notice = doc ? doc.notice : this.#orphanNotice;
    this.#notice.hidden = notice === undefined;
    this.#noticeText.textContent = notice ? this.#noticeText_(notice, doc) : '';
    this.#noticeReload.hidden = notice?.kind !== 'modified';
    this.#noticeCompare.hidden = notice?.kind !== 'modified';
    const outside = notice?.kind === 'modified' || notice?.kind === 'deleted';
    this.#noticeDismiss.textContent = outside ? this.messages.keepMine : this.messages.dismiss;
    this.#noticeAction.hidden = !(notice?.kind === 'unencodable' && notice.saving);
    this.#noticeSaveAs.hidden = notice?.kind !== 'read-only';
  }

  /** What a fix does, in words: what it puts in place of the flagged characters. */
  #fixHint(insert: string): string {
    const m = this.messages;
    if (insert === '') return m.fixRemove;
    if (insert === ' ') return m.fixSpace;
    return fill(m.fixTo, { text: insert });
  }

  /** What is wrong, in words, for the list and for the note beside the line. */
  #flagText(doc: Doc, flag: Flag): string {
    // An invisible character cannot be shown between quotes: it is named.
    const names: Record<string, string> = this.messages.invisible.names;
    const detail = flag.code === 'invisible-character' ? names[flag.detail ?? ''] : flag.detail;
    return fill(this.messages.flags[flag.code], {
      detail: detail ?? '',
      encoding: ENCODING_NAMES[doc.editor.profile.encoding],
    });
  }

  /** Beside the line the caret is on: what is flagged there, and "Fix" when there is a fix. */
  #setFlagNote(doc: Doc): void {
    const m = this.messages;
    doc.editor.setFlagNote((flag) => {
      const fix = flag.fix?.[0];
      return {
        text: this.#flagText(doc, flag),
        ...(fix ? { fix: m.fix, fixHint: this.#fixHint(fix.insert) } : {}),
      };
    });
  }

  /** Fixes the first thing on the caret's line that has a fix. */
  fixHere(): void {
    const editor = this.active?.editor;
    const flag = editor?.flagsAtCaret().find((each) => each.fix && each.fix.length > 0);
    if (editor && flag) editor.applyFix(flag);
  }

  #renderFlags(): void {
    const m = this.messages;
    const doc = this.active;
    const flags = doc?.flags ?? [];
    const errors = flags.filter((flag) => flag.severity === 'error').length;
    const warnings = flags.length - errors;
    this.#statusFlags.hidden = flags.length === 0;
    this.#statusFlags.textContent = [
      errors > 0 ? fill(m.errorsCount, { count: errors }) : '',
      warnings > 0 ? fill(m.flagsCount, { count: warnings }) : '',
    ]
      .filter(Boolean)
      .join(' · ');
    this.#statusFlags.classList.toggle('has-errors', errors > 0);
    const open = this.#flagsOpen && flags.length > 0;
    this.#statusFlags.setAttribute('aria-expanded', String(open));
    this.#flags.hidden = !open;
    if (!open || !doc) {
      this.#flagsList.replaceChildren();
      return;
    }
    this.#flagsTitle.textContent = `${errors > 0 ? m.errorsAndFlagsTitle : m.flagsTitle} (${flags.length})`;
    const editor = doc.editor;
    this.#flagsList.replaceChildren(
      ...flags.map((flag) => {
        const place = fill(m.lineColumn, editor.position(flag.from));
        const words = this.#flagText(doc, flag);
        const severity = flag.severity === 'error' ? m.severityError : m.severityWarning;
        const fix = flag.fix?.[0];
        return h(
          'li',
          { class: `panel-row flag flag-${flag.severity}` },
          // A sign as well as a colour (docs/design.md: colour never carries meaning alone).
          h(
            'span',
            { class: 'flag-sign', 'aria-hidden': 'true' },
            flag.severity === 'error' ? '×' : '!',
          ),
          h(
            'button',
            {
              type: 'button',
              class: 'flag-go',
              'data-code': flag.code,
              'aria-label': `${severity}. ${place}: ${words}`,
              onclick: () => {
                editor.select(flag.from, flag.to);
                editor.focus();
              },
            },
            h('span', { class: 'flag-place' }, `${place}: `),
            words,
          ),
          fix
            ? h(
                'button',
                {
                  type: 'button',
                  class: 'link flag-fix',
                  title: this.#fixHint(fix.insert),
                  onclick: () => {
                    if (editor.applyFix(flag)) editor.focus();
                  },
                },
                m.fix,
              )
            : undefined,
        );
      }),
    );
  }
}
