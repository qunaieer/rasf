// Things that open over the window for a moment: the small menu, the command
// box and the question asked before closing a file with unsaved changes.
// Each takes the keyboard while it is open and gives the focus back when it
// closes.

import { h, trapFocus } from './dom.ts';
import { ICONS } from './icons.ts';

// --- The small menu ----------------------------------------------------------

export interface MenuItem {
  readonly label: string;
  /** A line under the label that says what the item does. */
  readonly hint?: string | undefined;
  /** The shortcut, as people read it. */
  readonly keys?: string | undefined;
  /** For an item that is on or off. */
  readonly checked?: boolean | undefined;
  readonly disabled?: boolean | undefined;
  /** A line above this item. */
  readonly separated?: boolean | undefined;
  run(): void;
}

export interface Closable {
  close(): void;
}

/**
 * Where a menu opens when it is not under a button (the menu of a right
 * click, decision D-101): a point of the window, and who takes the keyboard
 * back when it closes.
 */
export interface MenuPoint {
  readonly x: number;
  readonly y: number;
  /** It opens to the left of the point: an interface that reads from the right. */
  readonly toLeft: boolean;
  focus(): void;
}

/**
 * Opens a menu under `anchor`, or at it when it is a point. Arrow keys move,
 * Enter chooses, Escape closes.
 */
export function openMenu(
  overlay: HTMLElement,
  anchor: HTMLElement | MenuPoint,
  label: string,
  items: readonly MenuItem[],
  onClose: () => void,
): Closable {
  const buttons: HTMLButtonElement[] = [];
  const menu = h('div', { class: 'menu', role: 'menu', 'aria-label': label });
  const button = anchor instanceof HTMLElement ? anchor : undefined;
  let open = true;

  const close = (refocus: boolean): void => {
    if (!open) return;
    open = false;
    document.removeEventListener('pointerdown', outside, true);
    menu.remove();
    button?.setAttribute('aria-expanded', 'false');
    if (refocus) anchor.focus();
    onClose();
  };
  const outside = (event: PointerEvent): void => {
    const target = event.target as Node;
    if (!menu.contains(target) && !button?.contains(target)) close(false);
  };

  for (const item of items) {
    if (item.separated) menu.append(h('div', { class: 'menu-line', role: 'separator' }));
    const button = h(
      'button',
      {
        type: 'button',
        class: 'menu-item',
        role: item.checked === undefined ? 'menuitem' : 'menuitemcheckbox',
        'aria-checked': item.checked === undefined ? undefined : String(item.checked),
        disabled: item.disabled,
        tabindex: '-1',
        onclick: () => {
          close(true);
          item.run();
        },
      },
      item.hint
        ? h(
            'span',
            { class: 'menu-text' },
            h('span', { class: 'menu-label' }, item.label),
            h('small', { class: 'menu-hint' }, item.hint),
          )
        : h('span', { class: 'menu-label' }, item.label),
      item.keys ? h('kbd', {}, item.keys) : undefined,
    );
    buttons.push(button);
    menu.append(button);
  }

  menu.addEventListener('keydown', (event) => {
    const enabled = buttons.filter((button) => !button.disabled);
    const at = enabled.indexOf(document.activeElement as HTMLButtonElement);
    const go = (index: number): void => {
      event.preventDefault();
      enabled[(index + enabled.length) % enabled.length]?.focus();
    };
    if (event.key === 'ArrowDown') go(at + 1);
    else if (event.key === 'ArrowUp') go(at - 1);
    else if (event.key === 'Home') go(0);
    else if (event.key === 'End') go(enabled.length - 1);
    else if (event.key === 'Escape') {
      event.preventDefault();
      close(true);
    } else if (event.key === 'Tab') close(true);
  });

  // A right click on the menu itself is not a question for the system's menu.
  menu.addEventListener('contextmenu', (event) => event.preventDefault());

  overlay.append(menu);
  const width = menu.offsetWidth;
  let top: number;
  let left: number;
  if (button) {
    // Under the button, opening towards the middle of the window: its edge
    // on the button's edge that is nearer to the side of the window.
    const box = button.getBoundingClientRect();
    const onLeftHalf = (box.left + box.right) / 2 < window.innerWidth / 2;
    left = onLeftHalf ? box.left : box.right - width;
    top = box.bottom + 4;
  } else {
    // At the point, its corner on it; above the point where there is no
    // room below.
    const point = anchor as MenuPoint;
    const height = menu.offsetHeight;
    left = point.toLeft ? point.x - width : point.x;
    top = point.y + height > window.innerHeight - 8 ? Math.max(8, point.y - height) : point.y;
  }
  menu.style.top = `${Math.round(top)}px`;
  menu.style.left = `${Math.round(Math.min(Math.max(8, left), window.innerWidth - width - 8))}px`;
  button?.setAttribute('aria-expanded', 'true');
  document.addEventListener('pointerdown', outside, true);
  buttons.find((button) => !button.disabled)?.focus();
  return { close: () => close(false) };
}

// --- The command box ---------------------------------------------------------

export interface BoxItem {
  readonly id: string;
  readonly title: string;
  readonly group: string;
  /** Everything a person might type to find it: the title in both languages. */
  readonly search: string;
  readonly keys?: string | undefined;
  run(): void;
}

export interface BoxTexts {
  readonly label: string;
  readonly placeholder: string;
  readonly none: string;
}

/** Lower case, without Arabic diacritics and tatweel, so typing finds the word however it is written. */
const plain = (text: string): string =>
  text
    .toLocaleLowerCase()
    .replace(/\p{Mn}|ـ/gu, '')
    .replace(/[أإآ]/g, 'ا');

/**
 * Opens the command box: a field and the list of actions. Typing a few
 * letters, in either language, narrows the list.
 */
export function openCommandBox(
  overlay: HTMLElement,
  items: readonly BoxItem[],
  texts: BoxTexts,
  onClose: () => void,
): Closable {
  const previous = document.activeElement as HTMLElement | null;
  const list = h('ul', { class: 'box-list', role: 'listbox', id: 'command-list' });
  const input = h('input', {
    type: 'text',
    id: 'command-input',
    class: 'box-input',
    role: 'combobox',
    autocomplete: 'off',
    spellcheck: 'false',
    placeholder: texts.placeholder,
    'aria-label': texts.label,
    'aria-expanded': 'true',
    'aria-controls': 'command-list',
    'aria-autocomplete': 'list',
  });
  const box = h(
    'div',
    {
      class: 'box',
      id: 'command-box',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-label': texts.label,
    },
    h('div', { class: 'box-field' }, h('span', { class: 'box-icon', html: ICONS.find }), input),
    list,
  );
  const backdrop = h('div', { class: 'backdrop clear' }, box);

  let shown: BoxItem[] = [];
  let active = 0;
  let open = true;

  const close = (refocus: boolean): void => {
    if (!open) return;
    open = false;
    backdrop.remove();
    if (refocus) previous?.focus();
    onClose();
  };

  const mark = (): void => {
    const options = list.querySelectorAll<HTMLElement>('[role="option"]');
    options.forEach((option, index) => {
      option.setAttribute('aria-selected', String(index === active));
      if (index === active) {
        input.setAttribute('aria-activedescendant', option.id);
        option.scrollIntoView({ block: 'nearest' });
      }
    });
    if (options.length === 0) input.removeAttribute('aria-activedescendant');
  };

  const render = (): void => {
    const words = plain(input.value).split(/\s+/).filter(Boolean);
    shown = items.filter((item) => {
      const hay = plain(`${item.search} ${item.group}`);
      return words.every((word) => hay.includes(word));
    });
    active = 0;
    list.replaceChildren();
    if (shown.length === 0) {
      list.append(h('li', { class: 'box-none', role: 'presentation' }, texts.none));
    }
    let group = '';
    shown.forEach((item, index) => {
      if (item.group !== group) {
        group = item.group;
        list.append(h('li', { class: 'box-group', role: 'presentation' }, group));
      }
      list.append(
        h(
          'li',
          {
            class: 'box-item',
            role: 'option',
            id: `command-${index}`,
            'data-command': item.id,
            onpointermove: () => {
              if (active === index) return;
              active = index;
              mark();
            },
            onclick: () => choose(index),
          },
          h('span', { class: 'menu-label' }, item.title),
          item.keys ? h('kbd', {}, item.keys) : undefined,
        ),
      );
    });
    mark();
  };

  const choose = (index: number): void => {
    const item = shown[index];
    if (!item) return;
    close(true);
    item.run();
  };

  input.addEventListener('input', render);
  box.addEventListener('keydown', (event) => {
    const move = (to: number): void => {
      event.preventDefault();
      if (shown.length === 0) return;
      active = (to + shown.length) % shown.length;
      mark();
    };
    if (event.key === 'ArrowDown') move(active + 1);
    else if (event.key === 'ArrowUp') move(active - 1);
    else if (event.key === 'PageDown') move(Math.min(shown.length - 1, active + 8));
    else if (event.key === 'PageUp') move(Math.max(0, active - 8));
    else if (event.key === 'Enter') {
      event.preventDefault();
      choose(active);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      close(true);
    } else if (event.key === 'Tab') {
      // One field and one list: Tab has nowhere else to go.
      event.preventDefault();
    }
  });
  backdrop.addEventListener('pointerdown', (event) => {
    if (event.target === backdrop) close(true);
  });

  overlay.append(backdrop);
  render();
  input.focus();
  return { close: () => close(false) };
}

// --- A question --------------------------------------------------------------

export interface Choice<T> {
  readonly label: string;
  readonly value: T;
  /** The one that Enter chooses. */
  readonly main?: boolean;
}

/** A file a question is about: its name, and where it is (or that it was never saved). */
export interface AskedFile {
  readonly name: string;
  readonly note?: string;
}

/**
 * Asks a question in the middle of the window. Resolves to the value of the
 * button chosen, or undefined for Escape. A question about several files
 * lists them, one per row, under its text.
 */
export function ask<T>(
  overlay: HTMLElement,
  title: string,
  text: string,
  choices: readonly Choice<T>[],
  files: readonly AskedFile[] = [],
): Promise<T | undefined> {
  return new Promise((resolve) => {
    const previous = document.activeElement as HTMLElement | null;
    const done = (value: T | undefined): void => {
      backdrop.remove();
      previous?.focus();
      resolve(value);
    };
    const buttons = choices.map((choice) =>
      h(
        'button',
        {
          type: 'button',
          class: choice.main ? 'button main' : 'button',
          onclick: () => done(choice.value),
        },
        choice.label,
      ),
    );
    const dialog = h(
      'div',
      {
        class: 'dialog',
        id: 'dialog',
        role: 'alertdialog',
        'aria-modal': 'true',
        'aria-labelledby': 'dialog-title',
        'aria-describedby': 'dialog-text',
      },
      h('h2', { id: 'dialog-title' }, title),
      h('p', { id: 'dialog-text' }, text),
      files.length > 0
        ? h(
            'ul',
            { class: 'dialog-files', id: 'dialog-files' },
            ...files.map((file) =>
              h(
                'li',
                {},
                h('span', { class: 'dialog-file-name', dir: 'auto' }, file.name),
                file.note
                  ? h('span', { class: 'dialog-file-note', dir: 'auto' }, file.note)
                  : undefined,
              ),
            ),
          )
        : undefined,
      h('div', { class: 'dialog-buttons' }, ...buttons),
    );
    const backdrop = h('div', { class: 'backdrop' }, dialog);
    dialog.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        done(undefined);
      }
      trapFocus(dialog, event);
    });
    overlay.append(backdrop);
    (buttons[choices.findIndex((choice) => choice.main)] ?? buttons[0])?.focus();
  });
}
