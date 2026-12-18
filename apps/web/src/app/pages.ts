// The pages that open in place of the file (docs/design.md): Settings
// (settings-page.ts) and the list of keyboard shortcuts.

import type { Messages } from '../locales/index.ts';
import type { App } from './app.ts';
import type { Group } from './commands.ts';
import { h } from './dom.ts';
import { ICONS } from './icons.ts';
import { shortcutLabel } from './keys.ts';

/** A page as the window holds it. */
export interface PageView {
  readonly element: HTMLElement;
  /** Shows the current state again, in place. */
  update(): void;
  destroy(): void;
}

/** The frame every page shares: a title, a close button, and the content under them. */
export function pageFrame(app: App, id: string, title: string, ...content: Node[]): HTMLElement {
  const close = h('button', {
    type: 'button',
    class: 'icon-button page-close',
    id: `${id}-close`,
    html: ICONS.close,
    title: `${app.messages.close} (Esc)`,
    'aria-label': app.messages.close,
    onclick: () => app.showPage('none'),
  });
  return h(
    'section',
    { class: `page-frame ${id}`, id, 'aria-labelledby': `${id}-title`, tabindex: '-1' },
    h('header', { class: 'page-head' }, h('h1', { id: `${id}-title` }, title), close),
    h('div', { class: 'page-scroll' }, ...content),
  );
}

/**
 * What the list of shortcuts shows, group by group: the id of a command, or
 * a key that the editor itself handles, named by its text.
 */
type KeyRow = string | { readonly text: keyof Messages['keys']; readonly keys: string };

const SHORTCUTS: readonly { readonly group: Group; readonly rows: readonly KeyRow[] }[] = [
  {
    group: 'file',
    rows: ['file.new', 'file.open', 'file.save', 'file.saveAs', 'file.saveAll', 'file.close'],
  },
  { group: 'tabs', rows: ['tab.next', 'tab.previous', 'tab.back', 'tab.forward', 'tab.reopen'] },
  {
    group: 'direction',
    rows: [
      'direction.right',
      'direction.left',
      'direction.auto',
      'direction.write',
      'direction.copy',
    ],
  },
  {
    group: 'find',
    rows: [
      'find.open',
      'find.replace',
      'find.next',
      'find.previous',
      { text: 'closeFind', keys: 'Escape' },
    ],
  },
  {
    group: 'editing',
    rows: [
      'edit.undo',
      'edit.redo',
      'flags.fixHere',
      'fold.here',
      'fold.open',
      'fold.all',
      'fold.openAll',
      { text: 'lineEnds', keys: 'Home · End' },
      { text: 'wordByWord', keys: 'Mod+ArrowLeft · Mod+ArrowRight' },
      { text: 'indent', keys: 'Tab · Shift+Tab' },
    ],
  },
  { group: 'textSize', rows: ['size.larger', 'size.smaller', 'size.normal'] },
  {
    group: 'window',
    rows: [
      'window.settings',
      'window.shortcuts',
      'window.commands',
      'preview.toggle',
      'fields.toggle',
      'window.next',
      'window.previous',
      { text: 'leaveFile', keys: 'Escape then Tab' },
    ],
  },
];

/**
 * The list of keyboard shortcuts (decision D-037), in the
 * interface language. It is made from the same list of commands the keyboard
 * listens to, so it cannot say one thing while the window does another.
 */
export function shortcutsPage(app: App): PageView {
  const m = app.messages;
  const commands = new Map(app.commands(m, false).map((command) => [command.id, command]));
  /** "Mod+ArrowLeft · Mod+ArrowRight" and "Escape then Tab", as people read them. */
  const written = (keys: string): string =>
    keys
      .split(' ')
      .map((part) => (part === '·' ? '·' : part === 'then' ? m.keys.then : shortcutLabel(part)))
      .join(' ');

  const groups = SHORTCUTS.map(({ group, rows }) => {
    const body = h('tbody');
    for (const entry of rows) {
      const command = typeof entry === 'string' ? commands.get(entry) : undefined;
      const label = typeof entry === 'string' ? command?.title : m.keys[entry.text];
      const keys = typeof entry === 'string' ? command && app.keysOf(command) : written(entry.keys);
      if (!label || !keys) continue;
      body.append(
        h(
          'tr',
          { 'data-shortcut': typeof entry === 'string' ? entry : entry.text },
          h('th', { scope: 'row' }, label),
          h('td', {}, h('kbd', {}, keys)),
        ),
      );
    }
    const id = `keys-${group}`;
    return h(
      'section',
      { class: 'keys-group' },
      h('h2', { id }, m.groups[group]),
      h('table', { 'aria-labelledby': id }, body),
    );
  });

  const element = pageFrame(
    app,
    'shortcuts-page',
    m.shortcutsTitle,
    h('p', { class: 'page-note' }, m.shortcutsNote),
    h('div', { class: 'keys' }, ...groups),
  );
  return { element, update: () => undefined, destroy: () => undefined };
}
