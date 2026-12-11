// The settings (decision D-024): a small set that matters, kept
// as one plain JSON text. Where that text is stored is the host's business:
// the browser page keeps it in browser storage; the desktop app will keep a
// file in the per-user folder. Nothing here is ever written into a
// file the user edits (decision D-008).
//
// Rules: a damaged or missing text never stops the app (defaults are used),
// and keys this version does not know are kept when saving.

import {
  TOKEN_ROLES,
  type DirectionMode,
  type SideRule,
  type TypedDigits,
  type TypingLanguage,
  type InterfaceLanguage,
  type ThemeFamily,
  type ThemeScheme,
  type TokenColours,
} from '@rasf/editor';

export interface Settings {
  /** The colour family, and light, dark or as the system says. */
  readonly themeFamily: ThemeFamily;
  readonly themeScheme: ThemeScheme | 'system';
  /**
   * Every text colour at 4.5 to 1 or more (WCAG AA), structure and line
   * numbers included. Also on, whatever this says, when the system asks for
   * more contrast.
   */
  readonly moreContrast: boolean;
  /**
   * The user's own colours for kinds of token, by theme ("rasf-light"): each
   * theme keeps its own (decision D-045). Only what was changed is here.
   */
  readonly tokenColours: Readonly<Record<string, TokenColours>>;
  readonly arabicFont: string;
  /** In CSS pixels. */
  readonly arabicSize: number;
  readonly latinFont: string;
  readonly latinSize: number;
  /** A multiple of the font size. */
  readonly lineHeight: number;
  readonly wrapLines: boolean;
  /** The direction mode a file opens in (decision D-022). */
  readonly directionMode: DirectionMode;
  /** Show the invisible characters that are in a file as markers (decisions D-016, D-043). */
  readonly showInvisibles: boolean;
  /** Drawn as their short names ("tags") or as small signs. */
  readonly invisibleStyle: 'tags' | 'signs';
  /** Auto mode: what decides the side a line starts from (decision D-059). */
  readonly autoSide: SideRule;
  /** Add the closing bracket or quote in the structure of a file (decision D-033). */
  readonly pairBrackets: boolean;
  /** Which digits typing gives: the keyboard's own, Western, Arabic-Indic (decision D-055). */
  readonly typedDigits: TypedDigits;
  /** Which language typing gives: by the caret, Arabic, English (decision D-060). */
  readonly typingLanguage: TypingLanguage;
  /** The direction flag on the caret (decision D-034). */
  readonly caretFlag: boolean;
  /** After a paste, offer to clean the pasted text. */
  readonly pasteOffer: boolean;
  /** Markdown: show the preview beside the source. */
  readonly showPreview: boolean;
  /** JSON, YAML, XML: the values are boxes, and typing is taken inside a box only (D-069). */
  readonly showFields: boolean;
  /**
   * The look of the Markdown preview (decision D-065): `calm` and `rich` take
   * the colours of the theme, `plain` is one colour.
   */
  readonly previewLook: PreviewLook;
  /**
   * Open the files of the last session when the app starts (decision D-066).
   * Used where the host keeps them (the desktop app).
   */
  readonly restoreSession: boolean;
  /** "system" follows the language of the system, as on first start. */
  readonly language: InterfaceLanguage | 'system';
  /**
   * May the app look for new versions? "ask" until the user has
   * answered the question. Used where the host can look (the desktop app).
   */
  readonly checkUpdates: 'ask' | 'yes' | 'no';
  /** When the app last looked for a new version, in milliseconds; 0 for never. */
  readonly updatesCheckedAt: number;
}

export const DEFAULT_SETTINGS: Settings = {
  themeFamily: 'rasf',
  themeScheme: 'system',
  moreContrast: false,
  tokenColours: {},
  arabicFont: 'IBM Plex Sans Arabic',
  arabicSize: 16,
  latinFont: 'Geist Mono',
  latinSize: 15,
  lineHeight: 1.85,
  wrapLines: true,
  directionMode: 'auto',
  showInvisibles: false,
  invisibleStyle: 'tags',
  autoSide: 'order',
  pairBrackets: true,
  typedDigits: 'keyboard',
  typingLanguage: 'caret',
  caretFlag: true,
  pasteOffer: true,
  showPreview: false,
  showFields: false,
  previewLook: 'calm',
  restoreSession: true,
  language: 'system',
  checkUpdates: 'ask',
  updatesCheckedAt: 0,
};

/** The looks of the Markdown preview, in the order Settings shows them. */
export type PreviewLook = 'calm' | 'rich' | 'plain';
export const PREVIEW_LOOKS: readonly PreviewLook[] = ['calm', 'rich', 'plain'];

/** Smallest and largest value, and the step of the − and + buttons. */
export const RANGES = {
  arabicSize: { min: 10, max: 40, step: 1 },
  latinSize: { min: 9, max: 36, step: 1 },
  lineHeight: { min: 1.2, max: 2.6, step: 0.05 },
} as const;

const FAMILIES: readonly ThemeFamily[] = ['rasf', 'paper', 'khuzama', 'sadu', 'diriyah'];
/** Families that were renamed: a stored choice of the old name opens as the new one (D-068). */
const RENAMED: Readonly<Record<string, ThemeFamily>> = { desert: 'diriyah' };
const SCHEMES: readonly Settings['themeScheme'][] = ['light', 'dark', 'system'];
const MODES: readonly DirectionMode[] = ['auto', 'left', 'right'];
const DIGITS: readonly TypedDigits[] = ['keyboard', 'western', 'arabic'];
const LANGUAGES: readonly Settings['language'][] = ['system', 'en', 'ar'];

const oneOf = <T>(value: unknown, allowed: readonly T[], fallback: T): T =>
  allowed.includes(value as T) ? (value as T) : fallback;

const flag = (value: unknown, fallback: boolean): boolean =>
  typeof value === 'boolean' ? value : fallback;

function within(
  value: unknown,
  range: { readonly min: number; readonly max: number },
  fallback: number,
): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.round(Math.min(range.max, Math.max(range.min, value)) * 100) / 100;
}

/** A font name: any text without characters that could break out of CSS. */
function fontName(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const name = value.replace(/["\\;{}<>\n\r]/g, '').trim();
  return name.length > 0 && name.length <= 80 ? name : fallback;
}

const SCHEMES_FIXED = ['light', 'dark'] as const;
const COLOUR = /^#[0-9a-f]{6}$/;

/** The user's own colours: only known themes, known kinds, and plain `#rrggbb` colours. */
function tokenColours(value: unknown): Settings['tokenColours'] {
  if (typeof value !== 'object' || value === null) return {};
  const out: Record<string, TokenColours> = {};
  for (const family of FAMILIES) {
    for (const scheme of SCHEMES_FIXED) {
      const id = `${family}-${scheme}`;
      const own = (value as Record<string, unknown>)[id];
      if (typeof own !== 'object' || own === null) continue;
      const kept: Record<string, string> = {};
      for (const role of TOKEN_ROLES) {
        const colour = (own as Record<string, unknown>)[role];
        if (typeof colour === 'string' && COLOUR.test(colour.toLowerCase())) {
          kept[role] = colour.toLowerCase();
        }
      }
      if (Object.keys(kept).length > 0) out[id] = kept;
    }
  }
  return out;
}

/** Whether two values of a setting are the same (the colours are a small object). */
const sameValue = (a: unknown, b: unknown): boolean =>
  a === b || (typeof a === 'object' && JSON.stringify(a) === JSON.stringify(b));

/** Turns anything (a parsed settings text, possibly damaged) into valid settings. */
export function readSettings(raw: unknown): Settings {
  const d = DEFAULT_SETTINGS;
  const r = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
  return {
    themeFamily: oneOf(
      RENAMED[String(r['themeFamily'])] ?? r['themeFamily'],
      FAMILIES,
      d.themeFamily,
    ),
    themeScheme: oneOf(r['themeScheme'], SCHEMES, d.themeScheme),
    moreContrast: flag(r['moreContrast'], d.moreContrast),
    tokenColours: tokenColours(r['tokenColours']),
    arabicFont: fontName(r['arabicFont'], d.arabicFont),
    arabicSize: within(r['arabicSize'], RANGES.arabicSize, d.arabicSize),
    latinFont: fontName(r['latinFont'], d.latinFont),
    latinSize: within(r['latinSize'], RANGES.latinSize, d.latinSize),
    lineHeight: within(r['lineHeight'], RANGES.lineHeight, d.lineHeight),
    wrapLines: flag(r['wrapLines'], d.wrapLines),
    directionMode: oneOf(r['directionMode'], MODES, d.directionMode),
    // Before the inspector this setting was called showDirectionMarks.
    showInvisibles: flag(r['showInvisibles'] ?? r['showDirectionMarks'], d.showInvisibles),
    invisibleStyle: oneOf(r['invisibleStyle'], ['tags', 'signs'] as const, d.invisibleStyle),
    autoSide: oneOf(r['autoSide'], ['order', 'start'] as const, d.autoSide),
    pairBrackets: flag(r['pairBrackets'], d.pairBrackets),
    typedDigits: oneOf(r['typedDigits'], DIGITS, d.typedDigits),
    typingLanguage: oneOf(
      r['typingLanguage'],
      ['caret', 'arabic', 'english', 'system'] as const,
      d.typingLanguage,
    ),
    caretFlag: flag(r['caretFlag'], d.caretFlag),
    pasteOffer: flag(r['pasteOffer'], d.pasteOffer),
    showPreview: flag(r['showPreview'], d.showPreview),
    showFields: flag(r['showFields'], d.showFields),
    previewLook: oneOf(r['previewLook'], PREVIEW_LOOKS, d.previewLook),
    restoreSession: flag(r['restoreSession'], d.restoreSession),
    language: oneOf(r['language'], LANGUAGES, d.language),
    checkUpdates: oneOf(r['checkUpdates'], ['ask', 'yes', 'no'] as const, d.checkUpdates),
    updatesCheckedAt:
      typeof r['updatesCheckedAt'] === 'number' &&
      Number.isFinite(r['updatesCheckedAt']) &&
      r['updatesCheckedAt'] >= 0
        ? r['updatesCheckedAt']
        : d.updatesCheckedAt,
  };
}

/** Where the settings text is kept. */
export interface SettingsBackend {
  /** The stored text, or undefined when there is none yet. */
  load(): Promise<string | undefined>;
  save(text: string): Promise<void>;
}

/** Keeps the text in the browser's own storage (the browser page, and earlier builds of the desktop app). */
export function browserBackend(storage: Storage, key = 'rasf.settings'): SettingsBackend {
  return {
    load: () => Promise.resolve(storage.getItem(key) ?? undefined),
    save: (text) => {
      storage.setItem(key, text);
      return Promise.resolve();
    },
  };
}

export class SettingsStore {
  readonly #backend: SettingsBackend;
  readonly #listeners = new Set<(settings: Settings, before: Settings) => void>();
  /** Everything that was in the stored text, unknown keys included. */
  #raw: Record<string, unknown> = {};
  #value: Settings = DEFAULT_SETTINGS;
  #fresh = false;

  constructor(backend: SettingsBackend) {
    this.#backend = backend;
  }

  /** Reads the stored settings. Never fails: anything unreadable gives the defaults. */
  async load(): Promise<Settings> {
    try {
      const text = await this.#backend.load();
      this.#fresh = text === undefined;
      const parsed: unknown = text === undefined ? {} : JSON.parse(text);
      if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
        this.#raw = parsed as Record<string, unknown>;
      }
    } catch {
      this.#raw = {};
    }
    this.#value = readSettings(this.#raw);
    return this.#value;
  }

  get value(): Settings {
    return this.#value;
  }

  /** Changes some settings, tells the listeners, and stores the result. */
  set(patch: Partial<Settings>): void {
    const before = this.#value;
    const next = readSettings({ ...before, ...patch });
    if (
      (Object.keys(next) as (keyof Settings)[]).every((key) => sameValue(next[key], before[key]))
    ) {
      return;
    }
    this.#value = next;
    this.#store();
    for (const listener of [...this.#listeners]) listener(next, before);
  }

  /**
   * Back to the defaults. Keys of other versions are left alone, and so is
   * the language of the window: the one who presses the button reads it in
   * that language, and chose it (decision D-073). The answer about new
   * versions is kept too, for the same reason (decision D-077).
   */
  reset(): void {
    const { language, checkUpdates, updatesCheckedAt } = this.#value;
    this.set({ ...DEFAULT_SETTINGS, language, checkUpdates, updatesCheckedAt });
  }

  /** True when nothing was stored before this start: the first start of the app. */
  get fresh(): boolean {
    return this.#fresh;
  }

  onChange(listener: (settings: Settings, before: Settings) => void): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  /** The text that is stored: the known settings over whatever else was there. */
  serialize(): string {
    return `${JSON.stringify({ ...this.#raw, ...this.#value }, null, 2)}\n`;
  }

  #store(): void {
    // A failed write must not disturb the session; the next change tries again.
    this.#backend.save(this.serialize()).catch(() => undefined);
  }
}
