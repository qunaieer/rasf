// Settings (decision D-073): a window in the middle
// of the app, with the list of its sections on the side and, beside the
// options, a live example that follows every choice, in
// place of the sheet beside the file (D-046): distinctive, clear and easy
// even for a new user. Help and About are the last two entries of its list.
//
// Every control changes the settings at once; the window, every open file
// and the example follow without a restart. Nothing here is ever written
// into a file the user edits.

import {
  INVISIBLE_SIGNS,
  RasfEditor,
  TOKEN_ROLES,
  contrastRatio,
  resolveTheme,
  themeFamilies,
  type DirectionMode,
  type EditorTheme,
  type Host,
  type ThemeFamily,
  type TokenRole,
} from '@rasf/editor';
import {
  ARABIC_FONTS,
  LATIN_FONTS,
  installedFont,
  listLocalFonts,
  sampleFamily,
  type BundledFont,
} from '../fonts.ts';
import { APP_VERSION } from '../version.ts';
import type { App } from './app.ts';
import { h } from './dom.ts';
import { APP_ICON_GROUND, ICONS } from './icons.ts';
import { shortcutLabel } from './keys.ts';
import type { PageView } from './pages.ts';
import { Preview } from './preview.ts';
import { PREVIEW_LOOKS, RANGES, type Settings } from './settings.ts';

export const SECTIONS = [
  'look',
  'text',
  'direction',
  'editing',
  'language',
  'help',
  'about',
] as const;
export type Section = (typeof SECTIONS)[number];

/** The user guide in the repository, in the language of the window (docs/guide). */
/**
 * The guide page of the site, in the language of the window (D-095). The
 * site is reached through the repository's Pages address, which leads to it
 * wherever it is published: the project's domain name is not in the code.
 */
export const guideAddress = (language: 'ar' | 'en'): string =>
  `https://qunaieer.github.io/rasf/${language === 'ar' ? '' : 'en/'}guide/`;

/** The sections that are not settings: they have no example and nothing to reset. */
const PAGES: readonly Section[] = ['help', 'about'];
/** The sections whose choices are seen in the example. */
const WITH_EXAMPLE: readonly Section[] = ['look', 'text', 'direction', 'editing'];

const RLM = String.fromCodePoint(0x200f);
const NBSP = String.fromCodePoint(0xa0);

/** What the live example can show: a small file of each kind. */
const SAMPLES = {
  json: {
    name: 'example.json',
    text: `{
  "name": "نظام المشاريع Project 3.12",
  "status": "System status: مكتمل (95%)",
  "cities": ["الرياض، جدة", "(Beta) تجربة"],
  "users": 1024,
  "active": true
}
`,
  },
  xml: {
    name: 'example.xml',
    text: `<resources lang="ar">
  <!-- نصوص الواجهة -->
  <string name="app_name">رصف</string>
  <string name="welcome">مرحباً <b>سارة</b>، لديك 5 رسائل.</string>
  <item quantity="other">%d ملف</item>
</resources>
`,
  },
  markdown: {
    name: 'example.md',
    text: `# مكتبة واحة

مكتبة صغيرة لمعالجة **النصوص العربية** في JavaScript.

- حذف التشكيل
- Fast: أقل من 1ms

\`npm install waha-text\`
`,
  },
  text: {
    name: 'example.txt',
    text: `هذا سطر عربي فيه كلمة English.
This line is English.
Windows هو النظام.
- بند يبدأ بشرطة
التقرير${RLM} 100${NBSP}ريال
`,
  },
} as const;
type Sample = keyof typeof SAMPLES;
const SAMPLE_ORDER: readonly Sample[] = ['json', 'xml', 'markdown', 'text'];

/** What each kind of token looks like, for its row in the colours. */
const TOKEN_SAMPLES: Record<TokenRole, string> = {
  key: '"title"',
  string: '"نص"',
  number: '123',
  literal: 'true',
  tag: '<item>',
  attribute: 'lang',
  comment: '<!-- … -->',
  punctuation: '{ } [ ] ,',
};

/**
 * Help: the main things Rasf does, in three groups. Each card has a sign and,
 * where the thing has one, its shortcut.
 */
const HELP = [
  {
    group: 'reading',
    cards: [
      ['direction', 'side', undefined],
      ['file', 'file', undefined],
      ['invisible', 'eye', undefined],
      ['look', 'look', 'Mod+Comma'],
    ],
  },
  {
    group: 'writing',
    cards: [
      ['typing', 'keyboard', undefined],
      ['digits', 'digits', undefined],
      ['selection', 'selection', undefined],
      ['caret', 'caret', undefined],
    ],
  },
  {
    group: 'tools',
    cards: [
      ['fields', 'fields', 'Mod+Shift+KeyL'],
      ['preview', 'preview', 'Mod+Shift+KeyM'],
      ['search', 'find', 'Mod+KeyF'],
      ['flags', 'flag', 'Mod+Period'],
      ['paste', 'paste', undefined],
      ['actions', 'more', 'Mod+Shift+KeyP'],
    ],
  },
] as const;

/** A text colour needs this much contrast to be read with ease. */
const READABLE = 4.5;

interface Option<T> {
  readonly value: T;
  readonly label: string;
  /** A line under the label that says what the choice does. */
  readonly hint?: string;
  /** For a font: the family to draw its sample in. */
  readonly family?: string;
}

/** A host for the example: the real one for colours, and no files. */
function exampleHost(host: Host): Host {
  const none = (): Promise<never> => Promise.reject(new Error('The example has no files'));
  return {
    pickFile: () => Promise.resolve(undefined),
    readFile: none,
    writeFile: none,
    saveFileAs: () => Promise.resolve(undefined),
    canWrite: () => false,
    setUnsaved: () => undefined,
    watchFile: () => () => undefined,
    onOutsideChange: () => () => undefined,
    getTheme: () => host.getTheme(),
    onThemeChange: (listener) => host.onThemeChange(listener),
    getLanguage: () => host.getLanguage(),
    onLanguageChange: (listener) => host.onLanguageChange(listener),
  };
}

/** The settings window, with a way to go to one of its sections. */
export interface SettingsView extends PageView {
  show(section: Section): void;
}

export function settingsPage(app: App): SettingsView {
  const m = app.messages;
  const store = app.settings;
  const now = (): Settings => store.value;
  /** Each control knows how to show the current value again. */
  const updaters: (() => void)[] = [];

  // --- The kinds of control ---

  /** One line: what the setting is, and its control at the far end. */
  const row = (label: HTMLElement, control: HTMLElement, hint?: string): HTMLElement =>
    h(
      'div',
      { class: 'setting' },
      h('div', { class: 'setting-label' }, label, hint ? h('small', {}, hint) : undefined),
      control,
    );

  /** A few settings that belong together, under a heading of their own. */
  const group = (title: string | undefined, ...content: (Node | undefined)[]): HTMLElement =>
    h(
      'div',
      { class: 'setting-group' },
      title === undefined ? undefined : h('h3', {}, title),
      ...content,
    );

  /** On or off. */
  const toggle = (
    key: string,
    label: string,
    get: () => boolean,
    set: (on: boolean) => void,
    hint?: string,
  ): HTMLElement => {
    const labelElement = h('span', { id: `set-${key}-label` }, label);
    const button = h('button', {
      type: 'button',
      class: 'switch',
      id: `set-${key}`,
      role: 'switch',
      'aria-labelledby': `set-${key}-label`,
      onclick: () => set(!get()),
    });
    updaters.push(() => button.setAttribute('aria-checked', String(get())));
    return row(labelElement, button, hint);
  };

  /** One of a few: a row of choices, moved through with the arrow keys. */
  const choice = <T extends string>(
    key: string,
    label: string,
    options: readonly Option<T>[],
    get: () => T | undefined,
    set: (value: T) => void,
    extra: {
      readonly ltr?: boolean;
      /** What is drawn inside each choice, above its name. */
      readonly cards?: (value: T) => HTMLElement;
      /** `segments`: joined buttons (the default). `tiles`: the themes. `cards`: a choice with an example. `fonts`: a font in its own face. */
      readonly look?: 'segments' | 'tiles' | 'cards' | 'fonts';
    } = {},
  ): HTMLElement => {
    const look = extra.look ?? 'segments';
    const item = {
      segments: 'chip',
      tiles: 'theme-tile',
      cards: 'sample-card',
      fonts: 'font-card',
    };
    const list = {
      segments: 'chips',
      tiles: 'theme-tiles',
      cards: 'sample-cards',
      fonts: 'font-cards',
    };
    const buttons = options.map((option) =>
      h(
        'button',
        {
          type: 'button',
          class: item[look],
          role: 'radio',
          'data-value': option.value,
          onclick: () => set(option.value),
        },
        look === 'fonts'
          ? h(
              'b',
              {
                style: `font-family: "${sampleFamily(option.family ?? '')}", var(--f-ui)`,
                'aria-hidden': 'true',
              },
              option.hint ?? '',
            )
          : undefined,
        look !== 'fonts' && look !== 'cards' && extra.cards ? extra.cards(option.value) : undefined,
        h('span', {}, option.label),
        look === 'cards' && option.hint ? h('small', {}, option.hint) : undefined,
        look === 'cards' && extra.cards ? extra.cards(option.value) : undefined,
      ),
    );
    const element = h(
      'div',
      {
        class: list[look],
        id: `set-${key}`,
        role: 'radiogroup',
        'aria-label': label,
        dir: extra.ltr ? 'ltr' : undefined,
      },
      ...buttons,
    );
    element.addEventListener('keydown', (event) => {
      const rtl = getComputedStyle(element).direction === 'rtl';
      const forward = ['ArrowDown', rtl ? 'ArrowLeft' : 'ArrowRight'];
      const backward = ['ArrowUp', rtl ? 'ArrowRight' : 'ArrowLeft'];
      const step = forward.includes(event.key) ? 1 : backward.includes(event.key) ? -1 : 0;
      if (step === 0) return;
      event.preventDefault();
      const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
      const next = options[(at + step + options.length) % options.length];
      if (!next) return;
      set(next.value);
      buttons[options.indexOf(next)]?.focus();
    });
    updaters.push(() => {
      const current = get();
      const anyChecked = options.some((option) => option.value === current);
      buttons.forEach((button, index) => {
        const checked = options[index]?.value === current;
        button.setAttribute('aria-checked', String(checked));
        // One stop for the Tab key: the chosen one, or the first when none is chosen.
        button.tabIndex = checked || (!anyChecked && index === 0) ? 0 : -1;
      });
    });
    return element;
  };

  /** A number with − and + buttons. */
  const stepper = (
    key: 'arabicSize' | 'latinSize' | 'lineHeight',
    label: string,
    digits: number,
  ): HTMLElement => {
    const range = RANGES[key];
    const move = (by: 1 | -1): void => {
      const next = Math.round((now()[key] + by * range.step) * 100) / 100;
      if (next >= range.min && next <= range.max) store.set({ [key]: next });
    };
    const less = h(
      'button',
      { type: 'button', 'aria-label': `${label}: ${m.smaller}`, onclick: () => move(-1) },
      '−',
    );
    const more = h(
      'button',
      { type: 'button', 'aria-label': `${label}: ${m.larger}`, onclick: () => move(1) },
      '+',
    );
    const value = h('output', { id: `set-${key}`, 'aria-label': label, 'aria-live': 'polite' });
    updaters.push(() => {
      const current = now()[key];
      value.textContent = current.toFixed(digits);
      less.disabled = current <= range.min;
      more.disabled = current >= range.max;
    });
    return h(
      'div',
      { class: 'stepper', role: 'group', 'aria-label': label, dir: 'ltr' },
      less,
      value,
      more,
    );
  };

  // --- Look: the theme, and the colours of the text ---

  const schemeNow = (): 'light' | 'dark' =>
    now().themeScheme === 'system' ? app.host.getTheme() : (now().themeScheme as 'light' | 'dark');
  /** The theme of a family as it would show now (light or dark, more contrast or not). */
  const themeOf = (family: ThemeFamily): EditorTheme =>
    resolveTheme({ ...app.themeChoice(), family }, app.host.getTheme());

  // A tile is a small picture of a window in the family's colours: its frame
  // on top, then a few lines in the colours of keys, text, numbers and words.
  const tile = (family: ThemeFamily): HTMLElement => {
    const strip = h('i', { class: 'mini-strip' }, h('b'));
    const lines = ['46%', '72%', '34%', '58%'].map((width) => h('i', { style: `width: ${width}` }));
    const mini = h('span', { class: 'theme-mini', 'aria-hidden': 'true' }, strip, ...lines);
    updaters.push(() => {
      const theme = themeOf(family);
      mini.style.background = theme.editor.background;
      mini.style.borderColor = theme.editor.line;
      strip.style.background = theme.window.background;
      (strip.firstElementChild as HTMLElement).style.background = theme.window.accent;
      const colours = [
        theme.syntax.key,
        theme.editor.text,
        theme.syntax.number,
        theme.syntax.literal,
      ];
      lines.forEach((line, index) => {
        line.style.background = colours[index] ?? theme.editor.text;
      });
    });
    return mini;
  };

  // The user's own colour for each kind of token, kept per theme.
  const themeId = (): string => `${now().themeFamily}-${schemeNow()}`;
  const ownColours = (): Partial<Record<TokenRole, string>> => now().tokenColours[themeId()] ?? {};
  /** An object without one of its keys. */
  const without = <T>(from: Readonly<Record<string, T>>, key: string): Record<string, T> =>
    Object.fromEntries(Object.entries(from).filter(([name]) => name !== key));
  const setColour = (role: TokenRole, colour: string | undefined): void => {
    const own: Record<string, string> =
      colour === undefined
        ? without(ownColours(), role)
        : { ...ownColours(), [role]: colour.toLowerCase() };
    const others = without(now().tokenColours, themeId());
    store.set({
      tokenColours: Object.keys(own).length > 0 ? { ...others, [themeId()]: own } : others,
    });
  };
  const coloursReset = h(
    'button',
    {
      type: 'button',
      class: 'link',
      id: 'set-colours-reset',
      onclick: () => store.set({ tokenColours: without(now().tokenColours, themeId()) }),
    },
    m.colours.reset,
  );
  updaters.push(() => {
    coloursReset.disabled = Object.keys(ownColours()).length === 0;
  });

  /** The palette that is open now, if any: one at a time. */
  let openPalette: (() => void) | undefined;

  // One line for each kind of token: its name, how it looks, and a swatch of
  // its colour. The swatch opens the palette of that kind.
  const colourRow = (role: TokenRole): HTMLElement => {
    const name = m.colours.roles[role];
    const sample = h(
      'code',
      { class: 'colour-sample', dir: 'ltr', 'aria-hidden': 'true' },
      TOKEN_SAMPLES[role],
    );
    const dots = h('div', {
      class: 'colour-dots',
      id: `set-colour-${role}`,
      role: 'radiogroup',
      'aria-label': name,
    });
    const picker = h('input', {
      type: 'color',
      id: `set-colour-${role}-own`,
      'aria-label': `${name}: ${m.colours.own}`,
    });
    picker.addEventListener('input', () => setColour(role, picker.value));
    const own = h('label', { class: 'colour-dot colour-own', title: m.colours.own }, picker);
    const low = h('small', { class: 'colour-low', hidden: true }, m.colours.low);
    const palette = h('div', { class: 'colour-palette', hidden: true }, dots, low);
    const swatch = h('button', {
      type: 'button',
      class: 'colour-swatch',
      id: `set-colour-${role}-swatch`,
      'aria-haspopup': 'true',
      'aria-expanded': 'false',
      'aria-label': `${name}: ${m.colours.change}`,
      title: m.colours.change,
    });
    const element = h(
      'div',
      { class: 'colour-row', 'data-role': role },
      h('span', {}, name),
      sample,
      swatch,
      palette,
    );
    const outside = (event: PointerEvent): void => {
      if (!element.contains(event.target as Node)) close();
    };
    const close = (): void => {
      if (palette.hidden) return;
      palette.hidden = true;
      swatch.setAttribute('aria-expanded', 'false');
      document.removeEventListener('pointerdown', outside, true);
      if (openPalette === close) openPalette = undefined;
    };
    const open = (): void => {
      openPalette?.();
      palette.hidden = false;
      swatch.setAttribute('aria-expanded', 'true');
      document.addEventListener('pointerdown', outside, true);
      openPalette = close;
      dots.querySelector<HTMLButtonElement>('button[aria-checked="true"]')?.focus();
    };
    swatch.addEventListener('click', () => (palette.hidden ? open() : close()));
    element.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || palette.hidden) return;
      // The palette closes; the window stays.
      event.preventDefault();
      event.stopPropagation();
      close();
      swatch.focus();
    });
    dots.addEventListener('keydown', (event) => {
      const rtl = getComputedStyle(dots).direction === 'rtl';
      const step =
        event.key === (rtl ? 'ArrowLeft' : 'ArrowRight') || event.key === 'ArrowDown'
          ? 1
          : event.key === (rtl ? 'ArrowRight' : 'ArrowLeft') || event.key === 'ArrowUp'
            ? -1
            : 0;
      const buttons = [...dots.querySelectorAll<HTMLButtonElement>('button')];
      const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
      if (step === 0 || at < 0) return;
      event.preventDefault();
      const next = buttons[(at + step + buttons.length) % buttons.length];
      next?.click();
      dots.querySelector<HTMLButtonElement>('button[aria-checked="true"]')?.focus();
    });
    updaters.push(() => {
      const theme = themeOf(now().themeFamily);
      const designed = theme.syntax[role];
      const current = ownColours()[role] ?? designed;
      // The colours offered: the theme's own for this kind first, then the
      // colours the theme uses for the other kinds, each once.
      const offered: { colour: string; label: string }[] = [
        { colour: designed, label: m.colours.themeColour },
      ];
      const add = (colour: string, label: string): void => {
        if (!offered.some((entry) => entry.colour === colour)) offered.push({ colour, label });
      };
      add(theme.editor.text, m.colours.ofKind.replace('{kind}', m.colours.roles.string));
      for (const other of TOKEN_ROLES) {
        add(theme.syntax[other], m.colours.ofKind.replace('{kind}', m.colours.roles[other]));
      }
      add(theme.editor.added, theme.editor.added);
      add(theme.syntax.link, theme.syntax.link);
      add(theme.syntax.code, theme.syntax.code);
      const inList = offered.some((entry) => entry.colour === current);
      const focused = dots.contains(document.activeElement);
      dots.replaceChildren(
        ...offered.map(({ colour, label }, index) => {
          const checked = colour === current;
          return h('button', {
            type: 'button',
            class: 'colour-dot',
            role: 'radio',
            'data-colour': colour,
            'aria-checked': String(checked),
            'aria-label': label,
            title: label,
            tabindex: checked || (!inList && index === 0) ? '0' : '-1',
            style: `background: ${colour}`,
            onclick: () => setColour(role, index === 0 ? undefined : colour),
          });
        }),
        own,
      );
      if (focused) dots.querySelector<HTMLButtonElement>('button[aria-checked="true"]')?.focus();
      own.classList.toggle('on', !inList);
      own.style.background = inList ? '' : current;
      if (document.activeElement !== picker) picker.value = current;
      sample.style.color = current;
      swatch.style.background = current;
      swatch.dataset['own'] = String(ownColours()[role] !== undefined);
      low.hidden = contrastRatio(current, theme.editor.background) >= READABLE;
    });
    return element;
  };

  const look = h(
    'div',
    { class: 'settings-section', 'data-section': 'look' },
    group(
      m.theme,
      choice(
        'themeFamily',
        m.theme,
        themeFamilies.map((family) => ({ value: family, label: m[family] })),
        () => now().themeFamily,
        (family) => store.set({ themeFamily: family }),
        { cards: tile, look: 'tiles' },
      ),
    ),
    group(
      undefined,
      row(
        h('span', {}, m.themeScheme),
        choice(
          'themeScheme',
          m.themeScheme,
          [
            { value: 'light', label: m.light },
            { value: 'dark', label: m.dark },
            { value: 'system', label: m.asSystem },
          ] as const,
          () => now().themeScheme,
          (scheme) => store.set({ themeScheme: scheme }),
        ),
      ),
      toggle(
        'moreContrast',
        m.moreContrast,
        () => now().moreContrast,
        (on) => store.set({ moreContrast: on }),
        m.moreContrastHint,
      ),
      row(
        h('span', {}, m.previewLook),
        choice(
          'previewLook',
          m.previewLook,
          PREVIEW_LOOKS.map((value) => ({ value, label: m.previewLooks[value] })),
          () => now().previewLook,
          (value) => store.set({ previewLook: value }),
        ),
      ),
    ),
    h(
      'div',
      { class: 'setting-group', id: 'set-colours' },
      h('h3', {}, m.colours.title, coloursReset),
      h('div', { class: 'colour-rows' }, ...TOKEN_ROLES.map(colourRow)),
    ),
  );

  // --- Text ---

  const fontOptions = (fonts: readonly BundledFont[], sample: string): Option<string>[] =>
    fonts.map((font) => ({
      value: font.family,
      label: font.family,
      family: font.family,
      hint: sample,
    }));

  /**
   * Any font installed on the device (D-092, D-094): a field that opens the
   * list of the device's fonts, each written in its own face, and narrows it
   * as one types. The list of the Arabic font has only fonts with Arabic
   * letters. Where no list can be had, the name is typed. The name chosen is
   * shown in its own face, with whether the device has it.
   */
  const ownFont = (
    key: 'arabicFont' | 'latinFont',
    bundled: readonly BundledFont[],
    sample: string,
    ltr: boolean,
  ): HTMLElement => {
    const listId = `set-${key}-own-list`;
    const input = h('input', {
      type: 'text',
      class: 'own-font-input',
      id: `set-${key}-own`,
      role: 'combobox',
      'aria-autocomplete': 'list',
      'aria-expanded': 'false',
      'aria-controls': listId,
      spellcheck: 'false',
      autocomplete: 'off',
      dir: 'auto',
      placeholder: m.ownFontPlaceholder,
      'aria-label': `${key === 'arabicFont' ? m.arabicFont : m.latinFont}: ${m.ownFont}`,
    });
    const list = h('ul', { class: 'own-font-list', id: listId, role: 'listbox', hidden: true });
    const status = h('small', { class: 'own-font-status', id: `set-${key}-own-status` });
    const example = h('span', { class: 'own-font-sample', dir: ltr ? 'ltr' : 'rtl' }, sample);
    const isBundled = (family: string): boolean => bundled.some((font) => font.family === family);
    const faceOf = (family: string): string => `"${family.replace(/["\\]/g, '')}", var(--f-ui)`;

    /** The device's fonts for this list, read once when first needed. */
    let families: readonly string[] | undefined;
    const load = async (): Promise<readonly string[]> => {
      if (families) return families;
      const host = app.host.systemFonts;
      if (host) {
        const fonts = await host.call(app.host).catch(() => []);
        // Only the names the window's engine draws by that name: a few fonts
        // are known to it under other names, and would only fall back.
        families = fonts
          .filter((font) => key === 'latinFont' || font.arabic)
          .map((font) => font.family)
          .filter((family) => installedFont(family, sample));
      } else {
        families = await listLocalFonts();
      }
      return families;
    };

    let shown: string[] = [];
    let active = -1;
    const open = (): boolean => !list.hidden;
    const close = (): void => {
      list.hidden = true;
      input.setAttribute('aria-expanded', 'false');
      input.removeAttribute('aria-activedescendant');
      active = -1;
    };
    const mark = (index: number): void => {
      active = index;
      list.querySelectorAll('[role="option"]').forEach((option, at) => {
        option.setAttribute('aria-selected', String(at === index));
        if (at === index) option.scrollIntoView({ block: 'nearest' });
      });
      if (index >= 0) input.setAttribute('aria-activedescendant', `${listId}-${String(index)}`);
      else input.removeAttribute('aria-activedescendant');
    };
    const fill = async (): Promise<void> => {
      const all = await load();
      const query = input.value.trim().toLocaleLowerCase();
      shown = all.filter((family) => family.toLocaleLowerCase().includes(query)).slice(0, 400);
      list.replaceChildren(
        ...shown.map((family, index) =>
          h(
            'li',
            {
              role: 'option',
              id: `${listId}-${String(index)}`,
              'aria-selected': 'false',
              'data-family': family,
              // Chosen on press, before the field loses the keyboard.
              onmousedown: (event: MouseEvent) => {
                event.preventDefault();
                choose(family);
              },
            },
            h('b', { style: `font-family: ${faceOf(family)}`, dir: ltr ? 'ltr' : 'rtl' }, sample),
            h('span', { dir: 'ltr' }, family),
          ),
        ),
      );
      const any = shown.length > 0;
      list.hidden = !any || document.activeElement !== input;
      input.setAttribute('aria-expanded', String(!list.hidden));
      mark(-1);
    };

    const show = (family: string): void => {
      const name = family.trim();
      example.style.fontFamily = name ? faceOf(name) : '';
      example.hidden = name === '';
      status.hidden = name === '';
      const found = name !== '' && installedFont(name, sample);
      status.textContent = found ? m.ownFontFound : m.ownFontMissing;
      status.classList.toggle('missing', !found);
    };
    const choose = (family: string): void => {
      const name = family.trim();
      input.value = name;
      close();
      if (name && name !== now()[key]) store.set({ [key]: name });
      show(name);
    };

    input.addEventListener('focus', () => void fill());
    input.addEventListener('click', () => {
      if (!open()) void fill();
    });
    input.addEventListener('input', () => {
      // Whether the device has it is said for a name chosen, not for half a name.
      status.hidden = true;
      void fill();
    });
    input.addEventListener('blur', () => {
      close();
      // A name typed and left is taken as it is.
      if (input.value.trim() && input.value.trim() !== now()[key]) choose(input.value);
    });
    input.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        if (!open()) {
          void fill();
          return;
        }
        const step = event.key === 'ArrowDown' ? 1 : -1;
        mark(Math.max(0, Math.min(shown.length - 1, active + step)));
      } else if (event.key === 'Enter') {
        event.preventDefault();
        choose(open() && active >= 0 ? (shown[active] ?? input.value) : input.value);
      } else if (event.key === 'Escape' && open()) {
        // Closes the list, not the Settings window.
        event.preventDefault();
        event.stopPropagation();
        close();
      }
    });
    updaters.push(() => {
      const current = now()[key];
      const own = !isBundled(current);
      if (document.activeElement !== input) input.value = own ? current : '';
      show(own ? current : input.value);
    });
    return h(
      'div',
      { class: 'own-font' },
      h('label', { for: input.id }, m.ownFont),
      h(
        'div',
        { class: 'own-font-field', dir: ltr ? 'ltr' : undefined },
        h('div', { class: 'own-font-box' }, input, list),
        example,
      ),
      status,
    );
  };

  const text = h(
    'div',
    { class: 'settings-section', 'data-section': 'text' },
    group(
      m.arabicFont,
      choice(
        'arabicFont',
        m.arabicFont,
        fontOptions(ARABIC_FONTS, 'أبجد هوّز حطّي'),
        () => now().arabicFont,
        (family) => store.set({ arabicFont: family }),
        { look: 'fonts' },
      ),
      ownFont('arabicFont', ARABIC_FONTS, 'أبجد هوّز حطّي', false),
      row(h('span', {}, m.fontSize), stepper('arabicSize', `${m.arabicFont}: ${m.fontSize}`, 0)),
    ),
    group(
      m.latinFont,
      choice(
        'latinFont',
        m.latinFont,
        fontOptions(LATIN_FONTS, 'Abc 123 {}'),
        () => now().latinFont,
        (family) => store.set({ latinFont: family }),
        { look: 'fonts', ltr: true },
      ),
      ownFont('latinFont', LATIN_FONTS, 'Abc 123 {}', true),
      row(h('span', {}, m.fontSize), stepper('latinSize', `${m.latinFont}: ${m.fontSize}`, 0)),
    ),
    group(
      undefined,
      row(h('span', {}, m.lineHeight), stepper('lineHeight', m.lineHeight, 2)),
      toggle(
        'wrapLines',
        m.wrapLines,
        () => now().wrapLines,
        (on) => store.set({ wrapLines: on }),
      ),
    ),
  );

  // --- Direction: each setting with an example of what it does ---

  /** Three lines as a new file would show them: where each starts, by the two settings. */
  const modeExample = h('div', { class: 'setting-example', id: 'set-directionMode-example' });
  const exampleLines: {
    text: string;
    dir: 'rtl' | 'ltr';
    own: 'right' | 'left';
    latinFirst?: true;
  }[] = [
    { text: 'هذا سطر عربي فيه كلمة English.', dir: 'rtl', own: 'right' },
    { text: 'This line is English.', dir: 'ltr', own: 'left' },
    { text: 'Windows هو النظام.', dir: 'rtl', own: 'right', latinFirst: true },
  ];
  const drawn = exampleLines.map((line) =>
    h('div', { class: 'example-line', dir: line.dir, 'aria-hidden': 'true' }, line.text),
  );
  modeExample.append(h('small', {}, m.directionExample), ...drawn);
  updaters.push(() => {
    const mode = now().directionMode;
    exampleLines.forEach((line, index) => {
      const side =
        mode !== 'auto' ? mode : line.latinFirst && now().autoSide === 'start' ? 'left' : line.own;
      (drawn[index] as HTMLElement).style.textAlign = side;
    });
  });

  /** The one line the two rules differ on, drawn as each rule shows it. */
  const sideSample = (rule: 'order' | 'start'): HTMLElement =>
    h(
      'span',
      {
        class: 'example-line',
        dir: 'rtl',
        style: `text-align: ${rule === 'order' ? 'right' : 'left'}`,
        'aria-hidden': 'true',
      },
      'Windows هو النظام.',
    );

  /** A line with a direction mark and a no-break space, drawn as the two settings say. */
  const invisibleExample = h('div', {
    class: 'setting-example',
    id: 'set-invisible-example',
    dir: 'rtl',
    'aria-hidden': 'true',
  });
  updaters.push(() => {
    const style = now().invisibleStyle;
    const mark = (id: 'RLM' | 'NBSP'): HTMLElement | string =>
      now().showInvisibles
        ? h('i', { class: `sample-mark ${style}` }, style === 'tags' ? id : INVISIBLE_SIGNS[id])
        : id === 'NBSP'
          ? ' '
          : '';
    invisibleExample.replaceChildren(
      h('div', { class: 'example-line' }, 'التقرير', mark('RLM'), ' 100', mark('NBSP'), 'ريال'),
    );
  });

  const modes: Option<DirectionMode>[] = (['left', 'auto', 'right'] as const).map((mode) => ({
    value: mode,
    label: m[mode],
  }));
  const direction = h(
    'div',
    { class: 'settings-section', 'data-section': 'direction' },
    group(
      m.newFilesOpenIn,
      h('p', {}, m.newFilesHint),
      choice(
        'directionMode',
        m.newFilesOpenIn,
        modes,
        () => now().directionMode,
        (mode) => store.set({ directionMode: mode }),
        { ltr: true },
      ),
      modeExample,
    ),
    group(
      m.autoSide,
      choice(
        'autoSide',
        m.autoSide,
        [
          { value: 'order', label: m.autoSideOrder, hint: m.autoSideOrderHint },
          { value: 'start', label: m.autoSideStart, hint: m.autoSideStartHint },
        ] as const,
        () => now().autoSide,
        (value) => store.set({ autoSide: value }),
        { look: 'cards', cards: sideSample },
      ),
    ),
    group(
      undefined,
      toggle(
        'showInvisibles',
        m.showMarks,
        () => now().showInvisibles,
        (on) => store.set({ showInvisibles: on }),
        m.showMarksHint,
      ),
      row(
        h('span', {}, m.invisibleStyle),
        choice(
          'invisibleStyle',
          m.invisibleStyle,
          [
            { value: 'tags', label: m.invisibleTags },
            { value: 'signs', label: m.invisibleSigns },
          ] as const,
          () => now().invisibleStyle,
          (value) => store.set({ invisibleStyle: value }),
        ),
      ),
      invisibleExample,
    ),
  );

  // May the app look for new versions? Shown once the host says it can.
  const updatesRow = toggle(
    'checkUpdates',
    m.updates.setting,
    () => now().checkUpdates === 'yes',
    (on) => store.set({ checkUpdates: on ? 'yes' : 'no' }),
    m.updates.settingHint,
  );
  updatesRow.hidden = true;

  // --- Editing ---

  const editing = h(
    'div',
    { class: 'settings-section', 'data-section': 'editing' },
    group(
      undefined,
      row(
        h('span', {}, m.typing),
        choice(
          'typingLanguage',
          m.typing,
          [
            { value: 'english', label: 'EN' },
            { value: 'caret', label: m.auto },
            { value: 'arabic', label: 'ع' },
            { value: 'system', label: m.typingSystem },
          ] as const,
          () => now().typingLanguage,
          (language) => store.set({ typingLanguage: language }),
          { ltr: true },
        ),
        m.typingNote,
      ),
      row(
        h('span', {}, m.digits),
        choice(
          'typedDigits',
          m.digits,
          [
            { value: 'western', label: '123' },
            { value: 'keyboard', label: m.auto },
            { value: 'arabic', label: '١٢٣' },
          ] as const,
          () => now().typedDigits,
          (digits) => store.set({ typedDigits: digits }),
          { ltr: true },
        ),
        m.digitsAsTyped,
      ),
      toggle(
        'pairBrackets',
        m.pairBrackets,
        () => now().pairBrackets,
        (on) => store.set({ pairBrackets: on }),
        m.pairBracketsHint,
      ),
      toggle(
        'caretFlag',
        m.caretFlag,
        () => now().caretFlag,
        (on) => store.set({ caretFlag: on }),
      ),
      toggle(
        'pasteOffer',
        m.pasteOfferSetting,
        () => now().pasteOffer,
        (on) => store.set({ pasteOffer: on }),
        m.pasteOfferHint,
      ),
      // Only where the host keeps the files of the last session (the desktop app).
      app.host.lastSession
        ? toggle(
            'restoreSession',
            m.restoreSession,
            () => now().restoreSession,
            (on) => store.set({ restoreSession: on }),
            m.restoreSessionHint,
          )
        : undefined,
      updatesRow,
    ),
  );

  // --- Language ---

  const language = h(
    'div',
    { class: 'settings-section', 'data-section': 'language' },
    group(
      undefined,
      row(
        h('span', {}, m.interfaceLanguage),
        choice(
          'language',
          m.interfaceLanguage,
          [
            { value: 'en', label: m.languages.en },
            { value: 'ar', label: m.languages.ar },
          ] as const,
          () => app.host.getLanguage(),
          (value) => store.set({ language: value }),
        ),
      ),
    ),
  );

  // --- Help: the main things Rasf does, each in a few words ---

  const help = h(
    'div',
    { class: 'settings-section help', 'data-section': 'help', id: 'set-help' },
    h('p', { class: 'help-intro' }, m.help.intro),
    ...HELP.flatMap(({ group: name, cards }) => [
      h('h3', { class: 'help-group' }, m.help.groups[name]),
      h(
        'div',
        { class: 'help-cards' },
        ...cards.map(([card, icon, keys]) =>
          h(
            'article',
            { class: 'help-card', 'data-help': card },
            h('span', { class: 'help-sign', html: ICONS[icon], 'aria-hidden': 'true' }),
            h(
              'div',
              {},
              h(
                'h4',
                {},
                m.help[card].title,
                keys ? h('kbd', { dir: 'ltr' }, shortcutLabel(keys)) : undefined,
              ),
              h('p', {}, m.help[card].text),
            ),
          ),
        ),
      ),
    ]),
    // The whole guide, in the language of the window.
    h(
      'p',
      { class: 'help-guide' },
      h(
        'button',
        {
          type: 'button',
          class: 'button page-action',
          id: 'set-help-guide',
          onclick: () => {
            const address = guideAddress(app.host.getLanguage());
            if (app.host.openLink) app.host.openLink(address);
            else window.open(address, '_blank', 'noopener');
          },
        },
        m.help.fullGuide,
      ),
    ),
  );

  // --- About ---

  /** Looks for a new version now, where the app can. */
  const checkNow = h(
    'button',
    {
      type: 'button',
      class: 'button',
      id: 'set-check-updates',
      hidden: true,
      onclick: () => void app.updates.check(true),
    },
    m.updates.checkNow,
  );
  app.updates.checkButton = checkNow;

  const about = h(
    'div',
    { class: 'settings-section about', 'data-section': 'about', id: 'set-about' },
    h('div', { class: 'about-icon', html: APP_ICON_GROUND, 'aria-hidden': 'true' }),
    h('h3', { class: 'about-name' }, m.appName),
    // The slogan is Arabic in both languages; under it, what the app is.
    h('p', { class: 'about-slogan', lang: 'ar', dir: 'rtl' }, m.about.slogan),
    h('p', { class: 'about-means' }, m.about.what),
    h(
      'p',
      { class: 'about-version' },
      m.about.version,
      ' ',
      h('b', { dir: 'ltr', id: 'set-about-version' }, APP_VERSION),
      ' · ',
      m.about.licence,
    ),
    checkNow,
    // What the look finds is shown here, so the update is done without leaving Settings.
    app.updates.panel,
  );
  void app.updates.supported().then((ok) => {
    checkNow.hidden = !ok;
    updatesRow.hidden = !ok;
  });

  // --- The live example: a real editor, so it shows exactly what a file looks like ---

  const exampleBox = h('div', { class: 'preview', id: 'set-preview' });
  /** The Markdown example is drawn too, for the look of the preview. */
  const drawnBox = h('div', { class: 'settings-drawn', id: 'set-drawn', hidden: true });
  let sample: Sample = 'json';
  let drawnView: Preview | undefined;
  const samplePicker = h(
    'div',
    {
      class: 'chips small',
      id: 'set-sample',
      role: 'radiogroup',
      'aria-label': m.liveExample,
      dir: 'ltr',
    },
    ...SAMPLE_ORDER.map((name) =>
      h(
        'button',
        {
          type: 'button',
          class: 'chip',
          role: 'radio',
          'data-value': name,
          onclick: () => showSample(name),
        },
        m.samples[name],
      ),
    ),
  );
  const live = h(
    'aside',
    { class: 'settings-live', id: 'set-live', 'aria-label': m.liveExample },
    h('header', {}, h('b', {}, m.liveExample), samplePicker),
    exampleBox,
    drawnBox,
    h('small', {}, m.liveHint),
  );
  const example = new RasfEditor({
    ...app.editorOptions(),
    parent: exampleBox,
    host: exampleHost(app.host),
    label: m.liveExample,
  });
  const showSample = (name: Sample): void => {
    sample = name;
    example.load(new TextEncoder().encode(SAMPLES[name].text), SAMPLES[name].name);
    drawnView?.destroy();
    drawnView = undefined;
    drawnBox.hidden = name !== 'markdown';
    if (name === 'markdown') drawnView = new Preview(drawnBox, example, m, 'set-drawn-page');
    for (const button of samplePicker.querySelectorAll('button')) {
      const own = button.dataset['value'] === name;
      button.setAttribute('aria-checked', String(own));
      button.tabIndex = own ? 0 : -1;
    }
  };

  // --- The list of sections ---

  const panes: Record<Section, HTMLElement> = {
    look,
    text,
    direction,
    editing,
    language,
    help,
    about,
  };
  const icons: Record<Section, string> = {
    look: ICONS.look,
    text: ICONS.text,
    direction: ICONS.side,
    editing: ICONS.editing,
    language: ICONS.language,
    help: ICONS.help,
    about: ICONS.about,
  };
  const link = (section: Section): HTMLButtonElement =>
    h(
      'button',
      {
        type: 'button',
        class: 'section-link',
        id: `set-section-${section}`,
        'data-section': section,
        onclick: () => show(section),
      },
      h('span', { class: 'section-icon', html: icons[section], 'aria-hidden': 'true' }),
      m.sections[section],
    );
  const links = new Map(SECTIONS.map((section) => [section, link(section)]));
  const title = h('h2', { id: 'settings-section-title' });
  const subtitle = h('small', {});
  const reset = h(
    'button',
    { type: 'button', class: 'button reset', id: 'set-reset', onclick: () => store.reset() },
    m.resetDefaults,
  );
  const foot = h('footer', { class: 'settings-foot' }, reset, h('small', {}, m.savedAtOnce));
  const show = (section: Section): void => {
    app.settingsSection = section;
    openPalette?.();
    for (const name of SECTIONS) {
      panes[name].hidden = name !== section;
      const item = links.get(name);
      if (name === section) item?.setAttribute('aria-current', 'true');
      else item?.removeAttribute('aria-current');
    }
    title.textContent = m.sections[section];
    subtitle.textContent = m.sectionHints[section];
    foot.hidden = PAGES.includes(section);
    live.hidden = !WITH_EXAMPLE.includes(section);
    // Each section opens on the example that shows it best: lines of text
    // for the sides, a file of data for the rest. Another can be chosen there.
    const fitting: Sample = section === 'direction' ? 'text' : 'json';
    if (WITH_EXAMPLE.includes(section) && fitting !== sample) showSample(fitting);
  };
  const nav = h(
    'nav',
    { class: 'settings-nav', 'aria-label': m.settings },
    h('h1', { id: 'settings-page-title' }, m.settings),
    ...SECTIONS.filter((section) => !PAGES.includes(section)).map((section) => links.get(section)),
    h('span', { class: 'settings-nav-gap' }),
    ...PAGES.map((section) => links.get(section)),
  );
  const close = h('button', {
    type: 'button',
    class: 'icon-button page-close',
    id: 'settings-page-close',
    html: ICONS.close,
    title: `${m.close} (Esc)`,
    'aria-label': m.close,
    onclick: () => app.toggleSettings(false),
  });
  const element = h(
    'section',
    {
      class: 'settings-page',
      id: 'settings-page',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-labelledby': 'settings-page-title',
      tabindex: '-1',
    },
    nav,
    h(
      'div',
      { class: 'settings-main' },
      h('header', { class: 'settings-head' }, h('div', {}, title, subtitle), close),
      h(
        'div',
        { class: 'settings-body' },
        h('div', { class: 'settings-panes' }, ...Object.values(panes), foot),
        live,
      ),
    ),
  );

  const update = (): void => {
    for (const updater of updaters) updater();
    app.configure(example, now());
    // The example is a new file: it opens as the setting for new files says.
    example.setDirectionMode(now().directionMode);
  };
  showSample(sample);
  show(SECTIONS.includes(app.settingsSection) ? app.settingsSection : 'look');
  update();

  return {
    element,
    update,
    show,
    destroy: () => {
      openPalette?.();
      drawnView?.destroy();
      example.destroy();
    },
  };
}
