// The Markdown preview (decision D-044): a page beside the source
// that shows what the file reads like.
//
// It is drawn from plain data the editor gives (blocks, each with its side
// and its place in the source), with elements made one by one and text put
// in as text. Nothing from the file is ever read as HTML, so nothing in a
// file can run, and nothing is fetched from the internet: a picture there is
// a placeholder until the user asks for that picture. A picture stored
// beside the file is shown at once where the host can read it (the desktop
// app); a click on a link opens it in the system's browser (decision D-065).
//
// Everything follows the side of the source (Left, Auto, Right): the markers
// of a list, the columns of a table, code and the front matter stand on the
// side their block starts from, and every text keeps its own order.
//
// The two sides move together: scrolling one scrolls the other, a click in
// the preview puts the caret at the matching place in the source, and a thin
// bar in the preview's margin marks the block the caret is in.

import type { RasfEditor, PreviewElement, PreviewNode } from '@rasf/editor';
import type { Messages } from '../locales/index.ts';
import { fill, h } from './dom.ts';

/** One block at the top level of the page: its element, and what it was made from. */
interface Top {
  readonly element: HTMLElement;
  model: PreviewElement;
}

/** A place where the two sides line up: a position in the source, and a height on the page. */
interface Mark {
  readonly at: number;
  /** Its height on the page, in pixels from its top, measured when asked for. */
  readonly y: () => number;
}

/**
 * What inside a block lines up with its own line in the source while
 * scrolling (D-097): rows, items, paragraphs, headings, quotes, code, the
 * entries of the front matter.
 */
const MARK_TAGS = 'tr, li, p, h1, h2, h3, h4, h5, h6, blockquote, pre, hr, .preview-front-entry';

/** Above this many blocks, the browser lays out only the blocks near what is visible. */
const LARGE = 1500;
/** Room left above the block that is brought to the top, in pixels. */
const MARGIN = 14;
/** A drawing at most this long, in milliseconds, follows typing at once (D-089). */
const QUICK_DRAW = 12;
/** Above this many characters the preview always waits for a pause in typing. */
const QUICK_LENGTH = 200_000;
/** How far the caret's bar stands from its block, in pixels (D-089). */
const BAR_GAP = 22;

const SAME_TAG = new Set<string>([
  ...['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'blockquote', 'ul', 'ol', 'li', 'hr'],
  ...['thead', 'tbody', 'tr', 'th', 'td', 'em', 'strong', 'del', 'u', 'sub', 'sup'],
  ...['kbd', 'mark', 'span', 'code', 'br'],
]);
/** What holds text: it reads in its own order, and is aligned to the side of its block. */
const TEXT_TAG = new Set<string>(['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p']);
/** What holds other blocks: its markers, its columns and its bar stand on the side of its block. */
const FRAME_TAG = new Set<string>([
  'ul',
  'ol',
  'li',
  'blockquote',
  'table',
  'thead',
  'tbody',
  'tr',
]);

type Dir = 'ltr' | 'rtl';
type Side = 'left' | 'right';

/** What a block inside another takes from the block at the top. */
interface Around {
  /** The side everything starts from. */
  readonly side: Side;
}

const sideOf = (dir: Dir | undefined): Side => (dir === 'rtl' ? 'right' : 'left');
const dirOf = (side: Side): Dir => (side === 'right' ? 'rtl' : 'ltr');

/** An address a click may open: on the web, or for a letter. Nothing else. */
const OPENABLE = /^(?:https?:\/\/|mailto:)[^\s"'<>`]+$/i;
const MAIL = /^[^\s@:/]+@[^\s@:/]+\.[^\s@:/]+$/;

/** The address of a link as a click opens it, or undefined when it is not one a click may open. */
export function openable(href: string | undefined): string | undefined {
  const written = (href ?? '').trim();
  if (written.length === 0 || written.length > 2000) return undefined;
  const address = MAIL.test(written)
    ? `mailto:${written}`
    : /^www\./i.test(written)
      ? `https://${written}`
      : written;
  return OPENABLE.test(address) ? address : undefined;
}

/** What the preview needs from the window around it. */
export interface PreviewHost {
  /** Opens a web or e-mail address outside the app. Absent: links are only shown. */
  readonly openLink?: (address: string) => void;
  /**
   * A picture stored beside the file, as an address an image can show, or
   * undefined when there is none. Absent: such pictures are not shown.
   */
  readonly readPicture?: (path: string) => Promise<string | undefined>;
}

/** A picture that is inside the file itself: showing it fetches nothing. */
const INLINE_PICTURE = /^data:image\/(?:png|jpeg|gif|webp|avif|bmp|svg\+xml)[;,]/i;
const REMOTE_PICTURE = /^https?:\/\//i;

function same(a: PreviewNode, b: PreviewNode, shift: number): boolean {
  if (a.type === 'text') {
    return (
      b.type === 'text' &&
      a.text === b.text &&
      (a.from === undefined ? b.from === undefined : b.from === a.from + shift)
    );
  }
  if (
    b.type !== 'element' ||
    a.tag !== b.tag ||
    a.from + shift !== b.from ||
    a.to + shift !== b.to ||
    a.dir !== b.dir ||
    a.side !== b.side ||
    a.href !== b.href ||
    a.src !== b.src ||
    a.alt !== b.alt ||
    a.title !== b.title ||
    a.align !== b.align ||
    a.checked !== b.checked ||
    a.start !== b.start ||
    a.loose !== b.loose ||
    a.info !== b.info ||
    a.children.length !== b.children.length
  ) {
    return false;
  }
  for (let i = 0; i < a.children.length; i++) {
    const x = a.children[i];
    const y = b.children[i];
    if (!x || !y || !same(x, y, shift)) return false;
  }
  return true;
}

export class Preview {
  /** The pane: it scrolls, and holds the page. */
  readonly element: HTMLElement;
  readonly #page: HTMLElement;
  readonly #note: HTMLElement;
  readonly #bar: HTMLElement;
  readonly #editor: RasfEditor;
  #messages: Messages;
  #tops: Top[] = [];
  readonly #topOf = new WeakMap<Element, Top>();
  /** Where a node came from, counted from the start of its top-level block. */
  readonly #places = new WeakMap<Node, number>();
  /** The pictures on the internet the user asked to see. */
  readonly #asked = new Set<string>();
  /** The pictures beside the file that were read, by their address as written. */
  readonly #pictures = new Map<string, Promise<string | undefined>>();
  readonly #host: PreviewHost;
  /** The side the user is scrolling: the other one follows. */
  #driver: 'source' | 'preview' = 'source';
  #timer: ReturnType<typeof setTimeout> | undefined;
  /** How long the last drawing took, in milliseconds, up to the next frame. */
  #cost = Infinity;
  #frame = 0;
  readonly #pending = new Set<'source' | 'scrolled' | 'caret'>();
  /** How many more times the preview may be lined up again after the source moved. */
  #settle = 0;
  #drawn = false;
  readonly #stops: (() => void)[] = [];

  constructor(
    parent: HTMLElement,
    editor: RasfEditor,
    messages: Messages,
    id: string,
    host: PreviewHost = {},
  ) {
    this.#editor = editor;
    this.#messages = messages;
    this.#host = host;
    this.#page = h('article', { class: 'preview-page' });
    this.#note = h('p', { class: 'preview-note', role: 'status', hidden: true });
    this.#bar = h('div', { class: 'preview-here', hidden: true });
    this.element = h(
      'section',
      { class: 'preview-pane', id, tabindex: '0' },
      this.#page,
      this.#note,
      this.#bar,
    );
    parent.append(this.element);

    // Whoever the user last touched leads; the other side follows.
    const lead = (event: Event): void => {
      this.#driver = this.element.contains(event.target as Node | null) ? 'preview' : 'source';
    };
    for (const type of ['wheel', 'pointerdown', 'keydown', 'touchstart'] as const) {
      parent.addEventListener(type, lead, { capture: true, passive: true });
      this.#stops.push(() => parent.removeEventListener(type, lead, { capture: true }));
    }
    this.element.addEventListener('scroll', () => this.#later('scrolled'), { passive: true });
    // A wider or narrower pane wraps its lines differently.
    const resized = new ResizeObserver(() => {
      this.#settle = 3;
      this.#later('source');
    });
    resized.observe(this.element);
    this.#stops.push(() => resized.disconnect());
    this.#page.addEventListener('click', (event) => this.#click(event));
    // Escape goes back to the source; Enter on a link opens it.
    this.element.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') editor.focus();
      else if (event.key === 'Enter' && this.#open(event.target as Element | null)) {
        event.preventDefault();
      }
    });
    this.#stops.push(
      editor.onPreviewChange(() => this.refresh()),
      editor.onScroll(() => {
        this.#settle = 3;
        this.#later('source');
      }),
      editor.onCaretChange(() => this.#later('caret')),
    );
    this.setMessages(messages);
    this.#draw();
  }

  setMessages(messages: Messages): void {
    this.#messages = messages;
    this.element.setAttribute('aria-label', messages.markdownPreview.label);
    // Words inside the page (a picture's button) are in the old language: draw again.
    if (this.#drawn) {
      for (const top of this.#tops) top.element.remove();
      this.#tops = [];
      this.#draw();
    }
  }

  /**
   * Draws again: at once when the last drawing was quick, else after a short
   * pause (longer for a large file), so typing stays quick (D-089).
   */
  refresh(): void {
    clearTimeout(this.#timer);
    const quick = this.#cost <= QUICK_DRAW && this.#editor.length <= QUICK_LENGTH;
    const pause = quick ? 0 : 120 + Math.min(1500, Math.floor(this.#editor.length / 2000));
    this.#timer = setTimeout(() => this.#draw(), pause);
  }

  /** After the pane was hidden or resized: the two sides are lined up again. */
  align(): void {
    this.#driver = 'source';
    this.#settle = 3;
    this.#later('source');
  }

  destroy(): void {
    clearTimeout(this.#timer);
    cancelAnimationFrame(this.#frame);
    for (const stop of this.#stops) stop();
    this.element.remove();
  }

  // --- Drawing ----------------------------------------------------------------

  #draw(): void {
    clearTimeout(this.#timer);
    const started = performance.now();
    // A large file is read in steps; the first part is shown at once.
    const result = this.#editor.preview(30, !this.#drawn);
    if (!result) return;
    if (result.complete || !this.#drawn) this.#render(result.blocks);
    this.#drawn = true;
    const m = this.#messages.markdownPreview;
    this.#note.hidden = result.complete && this.#tops.length > 0;
    this.#note.textContent = result.complete ? m.empty : m.reading;
    this.#note.classList.toggle('preview-empty', result.complete);
    if (!result.complete) this.#timer = setTimeout(() => this.#draw(), 16);
    if (this.#driver === 'source') this.#followSource();
    this.#markCaret();
    // Placing the bar reads the layout, so the browser's layout of the change is counted too.
    if (result.complete) this.#cost = performance.now() - started;
  }

  /** Replaces only the blocks that differ: the ones before and after a change stay as they are. */
  #render(blocks: readonly PreviewElement[]): void {
    const old = this.#tops;
    let start = 0;
    for (; start < old.length && start < blocks.length; start++) {
      const before = old[start];
      const now = blocks[start];
      if (!before || !now || !same(before.model, now, 0)) break;
    }
    let endOld = old.length;
    let endNew = blocks.length;
    while (endOld > start && endNew > start) {
      const before = old[endOld - 1];
      const now = blocks[endNew - 1];
      if (!before || !now || !same(before.model, now, now.from - before.model.from)) break;
      endOld--;
      endNew--;
    }
    for (let i = start; i < endOld; i++) old[i]?.element.remove();
    const fresh = blocks.slice(start, endNew).map((model): Top => {
      const top: Top = { element: this.#top(model), model };
      this.#topOf.set(top.element, top);
      return top;
    });
    const fragment = document.createDocumentFragment();
    fragment.append(...fresh.map((top) => top.element));
    this.#page.insertBefore(fragment, old[endOld]?.element ?? null);
    // The blocks after the change are the same; only their place in the source moved.
    const tail = old.slice(endOld);
    tail.forEach((top, index) => {
      const model = blocks[endNew + index];
      if (model) top.model = model;
    });
    this.#tops = [...old.slice(0, start), ...fresh, ...tail];
    this.#page.classList.toggle('preview-large', this.#tops.length > LARGE);
  }

  #top(model: PreviewElement): HTMLElement {
    // The side everything in the block starts from: the one the model names
    // (Left and Right, or a side that is not that of its order), else its own.
    const around: Around = { side: model.side ?? sideOf(model.dir) };
    const made = this.#element(model, model.from, around);
    // A wide table scrolls sideways inside its own box, not the whole page.
    if (model.tag !== 'table') return made;
    const box = h('div', { class: 'preview-table' }, made);
    box.dir = dirOf(around.side);
    return box;
  }

  #node(node: PreviewNode, base: number, around: Around): Node {
    if (node.type === 'element') return this.#element(node, base, around);
    const made = document.createTextNode(node.text);
    if (node.from !== undefined) this.#places.set(made, node.from - base);
    return made;
  }

  #element(node: PreviewElement, base: number, around: Around): HTMLElement {
    const m = this.#messages.markdownPreview;
    const children = (): Node[] => node.children.map((child) => this.#node(child, base, around));
    const flow = dirOf(around.side);
    let made: HTMLElement;
    if (node.tag === 'pre') {
      made = this.#code(node, base, around);
    } else if (node.tag === 'front') {
      made = this.#front(node, base, around);
    } else if (node.tag === 'html') {
      made = h('pre', { class: 'preview-html', title: m.html, dir: 'ltr' }, ...children());
      made.style.textAlign = around.side;
    } else if (node.tag === 'table') {
      made = h('table', {}, ...children());
    } else if (node.tag === 'th' || node.tag === 'td') {
      // The cell stands in its column, on the side of the table; its text
      // reads in its own order inside it.
      const text = h('div', { class: 'preview-cell', dir: node.dir ?? flow }, ...children());
      made = h(node.tag, {}, text);
      made.style.textAlign = node.align ?? around.side;
    } else if (node.tag === 'a') {
      made = this.#link(node, children());
    } else if (node.tag === 'img') {
      made = this.#picture(node);
    } else if (SAME_TAG.has(node.tag)) {
      made = h(node.tag as 'p', {}, ...children());
    } else {
      made = h('span', {}, ...children());
    }
    if (TEXT_TAG.has(node.tag)) {
      // A text reads in its own order and starts from the side of its block.
      made.dir = node.dir ?? flow;
      made.style.textAlign = around.side;
      made.dataset['side'] = around.side;
    } else if (FRAME_TAG.has(node.tag)) {
      made.dir = flow;
    } else if (node.dir && !made.dir) {
      made.dir = node.dir;
    }
    if (node.tag !== 'a' && node.tag !== 'img' && node.title) made.title = node.title;
    if (node.start !== undefined) {
      made.setAttribute('start', String(node.start));
      // For the look that draws the numbers itself.
      made.style.counterReset = `item ${String(node.start - 1)}`;
    }
    if (node.loose) made.classList.add('preview-loose');
    if (node.checked !== undefined) {
      made.classList.add('preview-task');
      made.dataset['checked'] = String(node.checked);
      made.prepend(
        h('span', {
          class: 'preview-check',
          role: 'img',
          'data-checked': String(node.checked),
          'aria-label': node.checked ? m.done : m.notDone,
        }),
      );
    }
    this.#places.set(made, node.from - base);
    return made;
  }

  /**
   * A code block. It reads from the left always. On the right side each line
   * starts from the right with its indentation on the right, as in the
   * source: the line is laid out from the right, and what follows its
   * indentation is one piece that reads from the left.
   */
  #code(node: PreviewElement, base: number, around: Around): HTMLElement {
    const code = h('code', {});
    const made = h('pre', { class: 'preview-code', 'data-info': node.info }, code);
    if (around.side === 'left') {
      made.dir = 'ltr';
      code.append(...node.children.map((child) => this.#node(child, base, around)));
      return made;
    }
    made.dir = 'rtl';
    made.dataset['side'] = 'right';
    for (const child of node.children) {
      if (child.type !== 'text') continue;
      let at = child.from;
      const lines = child.text.split('\n');
      lines.forEach((line, index) => {
        const indent = line.length - line.trimStart().length;
        const put = (text: string, target: Node): void => {
          if (text.length === 0) return;
          const made = document.createTextNode(text);
          if (at !== undefined) this.#places.set(made, at - base);
          target.appendChild(made);
          if (at !== undefined) at += text.length;
        };
        put(line.slice(0, indent), code);
        const rest = h('span', { class: 'preview-code-line', dir: 'ltr' });
        put(line.slice(indent), rest);
        if (rest.childNodes.length > 0) code.append(rest);
        if (index < lines.length - 1) put('\n', code);
      });
    }
    return made;
  }

  /**
   * The front matter: a small table of keys and values when it is one, its
   * text as written otherwise. On the right side the keys are on the right,
   * as in a YAML file in Right mode.
   */
  #front(node: PreviewElement, base: number, around: Around): HTMLElement {
    const flow = dirOf(around.side);
    const entries = node.children.filter(
      (child): child is PreviewElement => child.type === 'element' && child.tag === 'entry',
    );
    if (entries.length === 0) {
      const raw = h(
        'pre',
        { class: 'preview-front preview-front-raw', dir: 'ltr' },
        ...node.children.map((child) => this.#node(child, base, around)),
      );
      raw.style.textAlign = around.side;
      return raw;
    }
    const made = h('dl', { class: 'preview-front', dir: flow });
    for (const entry of entries) {
      const [key, value] = entry.children as [PreviewElement, PreviewElement];
      const name = key.children.map((child) => (child.type === 'text' ? child.text : '')).join('');
      const term = h('dt', { dir: 'ltr' }, ...key.children.map((c) => this.#node(c, base, around)));
      const items = value.children.filter((child) => child.type === 'element');
      const body = h(
        'dd',
        { dir: value.dir ?? 'ltr' },
        ...value.children.map((child) => {
          if (child.type !== 'element') return this.#node(child, base, around);
          const item = h(
            'span',
            { class: 'preview-front-item', dir: 'auto' },
            ...child.children.map((c) => this.#node(c, base, around)),
          );
          this.#places.set(item, child.from - base);
          return item;
        }),
      );
      body.style.textAlign = around.side;
      if (items.length > 0) body.classList.add('preview-front-list');
      this.#places.set(term, key.from - base);
      this.#places.set(body, value.from - base);
      const row = h(
        'div',
        { class: 'preview-front-entry', 'data-key': name.toLowerCase() },
        term,
        body,
      );
      this.#places.set(row, entry.from - base);
      made.append(row);
    }
    return made;
  }

  /**
   * A link. Its address is in its tooltip. Where the window can open
   * addresses, a click on a web or e-mail address opens it outside the app;
   * any other link is only shown.
   */
  #link(node: PreviewElement, children: Node[]): HTMLElement {
    const address = this.#host.openLink ? openable(node.href) : undefined;
    const made = h('a', { class: 'preview-link', title: node.href }, ...children);
    if (address) {
      made.dataset['open'] = address;
      made.tabIndex = 0;
      made.setAttribute('role', 'link');
      made.title = fill(this.#messages.markdownPreview.openLink, { address });
    }
    return made;
  }

  /** Opens the link that holds `target`, if a click may open it. */
  #open(target: Element | null): boolean {
    const link = target?.closest<HTMLElement>('a.preview-link[data-open]');
    const address = link?.dataset['open'];
    if (!address || !this.#host.openLink) return false;
    this.#host.openLink(address);
    return true;
  }

  /** A picture: shown if it is inside the file or was asked for, a placeholder otherwise. */
  #picture(node: PreviewElement): HTMLElement {
    const m = this.#messages.markdownPreview;
    const src = node.src ?? '';
    const alt = node.alt ?? '';
    const remote = REMOTE_PICTURE.test(src);
    // Its words are the window's, so it reads in the window's direction.
    const holder = h('span', { class: 'preview-picture', dir: document.documentElement.dir });
    const placeholder = (note: string | undefined, button?: HTMLElement): void => {
      const parts = [
        h('span', { class: 'preview-picture-name', dir: 'auto' }, alt || m.picture),
        src && !INLINE_PICTURE.test(src)
          ? h('span', { class: 'preview-picture-src', dir: 'ltr' }, src)
          : undefined,
        button,
        note ? h('span', { class: 'preview-picture-note' }, note) : undefined,
      ];
      holder.replaceChildren(...parts.filter((part) => part !== undefined));
      holder.dataset['state'] = button ? 'waiting' : 'none';
    };
    const show = (): void => {
      const image = h('img', {
        alt,
        title: node.title,
        referrerpolicy: 'no-referrer',
        decoding: 'async',
      });
      image.addEventListener('error', () => placeholder(m.pictureFailed));
      image.src = src;
      holder.replaceChildren(image);
      holder.dataset['state'] = 'shown';
    };
    if (INLINE_PICTURE.test(src) || (remote && this.#asked.has(src))) {
      show();
    } else if (remote) {
      let from = src;
      try {
        from = new URL(src).host;
      } catch {
        // Not an address the browser understands: the button says it as written.
      }
      placeholder(
        undefined,
        h(
          'button',
          {
            type: 'button',
            class: 'link preview-picture-show',
            title: fill(m.showPictureHint, { host: from }),
            onclick: (event: Event) => {
              event.stopPropagation();
              this.#asked.add(src);
              show();
            },
          },
          m.showPicture,
        ),
      );
    } else if (src && this.#host.readPicture) {
      // A picture beside the file: read through the host, nothing fetched.
      const read = this.#host.readPicture;
      let found = this.#pictures.get(src);
      if (!found) {
        found = read(src).catch(() => undefined);
        this.#pictures.set(src, found);
      }
      placeholder(undefined);
      holder.dataset['state'] = 'reading';
      void found.then((address) => {
        if (address === undefined) {
          placeholder(m.pictureMissing);
          return;
        }
        const image = h('img', { alt, title: node.title, decoding: 'async' });
        image.addEventListener('error', () => placeholder(m.pictureFailed));
        image.src = address;
        holder.replaceChildren(image);
        holder.dataset['state'] = 'shown';
      });
    } else {
      placeholder(src ? m.localPicture : undefined);
    }
    return holder;
  }

  // --- The caret and the click -----------------------------------------------------

  /** The index of the last block that starts at or before a place in the source, or -1. */
  #indexAt(position: number): number {
    let low = 0;
    let high = this.#tops.length - 1;
    let found = -1;
    while (low <= high) {
      const middle = (low + high) >> 1;
      const top = this.#tops[middle];
      if (top && top.model.from <= position) {
        found = middle;
        low = middle + 1;
      } else {
        high = middle - 1;
      }
    }
    return found;
  }

  /** A thin bar in the margin, beside the block the caret is in. */
  #markCaret(): void {
    const head = this.#editor.selection.head;
    const top = this.#tops[this.#indexAt(head)];
    if (!top || head > top.model.to || this.element.offsetParent === null) {
      this.#bar.hidden = true;
      return;
    }
    const element = top.element;
    this.#bar.hidden = false;
    this.#bar.style.top = `${String(element.offsetTop)}px`;
    this.#bar.style.height = `${String(element.offsetHeight)}px`;
    // On the side the block starts from: its own, or the one Left or Right moved it to.
    const onRight = (top.model.side ?? sideOf(top.model.dir)) === 'right';
    const left = onRight
      ? element.offsetLeft + element.offsetWidth + BAR_GAP - 2
      : element.offsetLeft - BAR_GAP;
    this.#bar.style.left = `${String(Math.max(2, left))}px`;
  }

  /** A click puts the caret at the matching place in the source. */
  #click(event: MouseEvent): void {
    const target = event.target as Element | null;
    if (event.defaultPrevented || event.button !== 0 || target?.closest('button')) return;
    // Selecting text in the preview (to copy it) is not a click.
    const selection = window.getSelection();
    if (selection && !selection.isCollapsed) return;
    // A link that can be opened is opened; the caret stays where it is.
    if (this.#open(target)) return;
    const position = this.#positionAt(event.clientX, event.clientY, target);
    if (position === undefined) return;
    this.#driver = 'preview';
    this.#editor.select(position);
    this.#editor.focus();
  }

  #positionAt(x: number, y: number, target: Element | null): number | undefined {
    let node: Node | null = target;
    let offset = 0;
    const precise = document as Document & {
      caretPositionFromPoint?: (
        x: number,
        y: number,
      ) => { offsetNode: Node; offset: number } | null;
    };
    const caret = precise.caretPositionFromPoint?.(x, y);
    if (caret) {
      node = caret.offsetNode;
      offset = caret.offset;
    } else {
      const range = document.caretRangeFromPoint(x, y);
      if (range) {
        node = range.startContainer;
        offset = range.startOffset;
      }
    }
    if (!node || !this.#page.contains(node)) node = target;
    // Up to something that knows its place, then up to its top-level block.
    let place: number | undefined;
    let within = 0;
    for (let at: Node | null = node; at && at !== this.#page; at = at.parentNode) {
      if (place === undefined) {
        place = this.#places.get(at);
        if (place !== undefined && at === node && at.nodeType === Node.TEXT_NODE) within = offset;
      }
      const top = at.nodeType === Node.ELEMENT_NODE ? this.#topOf.get(at as Element) : undefined;
      if (top) {
        return Math.min(top.model.to, top.model.from + (place ?? 0) + within);
      }
    }
    return undefined;
  }

  // --- Scrolling together -------------------------------------------------------------

  /** Does a piece of lining up once before the next paint, however often it is asked for. */
  #later(what: 'source' | 'scrolled' | 'caret'): void {
    this.#pending.add(what);
    if (this.#frame) return;
    this.#frame = requestAnimationFrame(() => {
      this.#frame = 0;
      const pending = new Set(this.#pending);
      this.#pending.clear();
      if (pending.has('source')) this.#followSource();
      if (pending.has('scrolled')) {
        if (this.#driver === 'preview') this.#followPreview();
        // The page is laid out as it comes into view, which can move what was
        // just brought to the top: look again, a few times at most.
        else if (this.#settle > 0) {
          this.#settle--;
          this.#followSource();
        }
      }
      this.#markCaret();
    });
  }

  /**
   * The places of a block at the top where the two sides line up exactly:
   * its start, the start of each row, item, paragraph and heading inside
   * it, and its end, each with its place in the source and its height on
   * the page; then the start of the next block. Between two of them each
   * side goes by its own height on the screen, so a row with long text in
   * the source and a short one on the page (or the opposite) moves nothing
   * after it (D-097). A height is measured only when asked for, and never
   * kept: pictures and wrapping change the heights.
   */
  #marksOf(index: number): Mark[] {
    const top = this.#tops[index];
    if (!top) return [];
    const { from, to } = top.model;
    const element = top.element;
    // Where the page's own top is on the screen, to measure inside the block from it.
    let origin: number | undefined;
    const measure = (item: HTMLElement) => (): number => {
      origin ??= this.#page.getBoundingClientRect().top - this.#page.offsetTop;
      return item.getBoundingClientRect().top - origin;
    };
    const marks: Mark[] = [{ at: from, y: () => element.offsetTop }];
    const add = (at: number, y: () => number): void => {
      const last = marks[marks.length - 1];
      if (last && at > last.at) marks.push({ at, y });
    };
    for (const item of element.querySelectorAll<HTMLElement>(MARK_TAGS)) {
      const place = this.#places.get(item);
      if (place !== undefined && from + place < to) add(from + place, measure(item));
    }
    add(to, () => element.offsetTop + element.offsetHeight);
    // Between two blocks: from the end of one to the start of the next.
    const next = this.#tops[index + 1];
    if (next) add(next.model.from, () => next.element.offsetTop);
    return marks;
  }

  /** The marks of the block a place or a height is in; before the first block, from the very start. */
  #marksAt(index: number): Mark[] {
    const start: Mark = { at: 0, y: () => 0 };
    if (index >= 0) return this.#marksOf(index);
    const first = this.#marksOf(0)[0];
    return first ? [start, first] : [start];
  }

  /**
   * The two marks around a place: the last one not past it, and the next.
   * `past` must turn true once and stay true along the marks.
   */
  #between(marks: readonly Mark[], past: (mark: Mark) => boolean): [Mark, Mark | undefined] {
    let low = 1;
    let high = marks.length - 1;
    let found = 0;
    while (low <= high) {
      const middle = (low + high) >> 1;
      const mark = marks[middle];
      if (mark && !past(mark)) {
        found = middle;
        low = middle + 1;
      } else {
        high = middle - 1;
      }
    }
    return [marks[found] ?? { at: 0, y: () => 0 }, marks[found + 1]];
  }

  /** Where a place in the source is on the page, in pixels from its top. */
  #offsetOf(position: number): number {
    const marks = this.#marksAt(this.#indexAt(position));
    const [a, b] = this.#between(marks, (mark) => mark.at > position);
    const ay = a.y();
    if (!b) return ay;
    // The share of the way from one mark to the next, by the height of the source.
    const editor = this.#editor;
    const from = editor.heightAt(a.at);
    const span = editor.heightAt(b.at) - from;
    const share =
      span > 0.5 ? (editor.heightAt(position) - from) / span : (position - a.at) / (b.at - a.at);
    return ay + Math.max(0, b.y() - ay) * Math.min(1, Math.max(0, share));
  }

  /** The place in the source that is at a height of the page. */
  #positionOf(y: number): number {
    let low = 0;
    let high = this.#tops.length - 1;
    let found = -1;
    while (low <= high) {
      const middle = (low + high) >> 1;
      const top = this.#tops[middle];
      if (top && top.element.offsetTop <= y) {
        found = middle;
        low = middle + 1;
      } else {
        high = middle - 1;
      }
    }
    const [a, b] = this.#between(this.#marksAt(found), (mark) => mark.y() > y);
    if (!b) return a.at;
    const ay = a.y();
    const share = Math.min(1, Math.max(0, (y - ay) / Math.max(1, b.y() - ay)));
    // The same share of the way in the source, by its height.
    const editor = this.#editor;
    const from = editor.heightAt(a.at);
    const span = editor.heightAt(b.at) - from;
    if (span <= 0.5) return a.at + share * (b.at - a.at);
    return Math.min(b.at, Math.max(a.at, editor.positionAtHeight(from + share * span)));
  }

  /**
   * How far the preview scrolls to show the end of the page at the bottom,
   * as the source shows its last line at the bottom once scrolled to its end.
   */
  #endOfPage(): number {
    const last = this.#tops[this.#tops.length - 1];
    if (!last) return 0;
    const pane = this.element;
    const bottom = last.element.offsetTop + last.element.offsetHeight + MARGIN;
    return Math.max(0, Math.min(pane.scrollHeight - pane.clientHeight, bottom - pane.clientHeight));
  }

  /**
   * The source was scrolled: the preview shows the same place at its top.
   * Over the last screen of the source the preview moves a little further,
   * so the two reach their ends together, each with its last line at the
   * bottom, without a jump (D-097).
   */
  #followSource(): void {
    if (this.#driver !== 'source' || this.element.offsetParent === null) return;
    const pane = this.element;
    const { position, atStart, top, end, visible } = this.#editor.scrollState;
    let target = atStart ? 0 : this.#offsetOf(position) - MARGIN;
    const stretch = Math.min(visible, end);
    if (!atStart && stretch > 0) {
      const share = Math.min(1, Math.max(0, (top - (end - stretch)) / stretch));
      target += share * Math.max(0, this.#endOfPage() - target);
    }
    if (Math.abs(pane.scrollTop - target) > 1) pane.scrollTop = target;
  }

  /** The preview was scrolled: the source shows the same place, and its end with the end of the page. */
  #followPreview(): void {
    if (this.#driver !== 'preview' || this.element.offsetParent === null) return;
    const pane = this.element;
    const editor = this.#editor;
    const at = pane.scrollTop;
    if (at <= 1) {
      editor.scrollToPosition(0);
      return;
    }
    const { end } = editor.scrollState;
    const last = this.#endOfPage();
    if (at >= last - 1) {
      editor.scrollToHeight(end);
      return;
    }
    let height = editor.heightAt(this.#positionOf(at + MARGIN));
    const stretch = Math.min(pane.clientHeight, last);
    if (stretch > 0) {
      const share = Math.min(1, Math.max(0, (at - (last - stretch)) / stretch));
      height += share * Math.max(0, end - height);
    }
    editor.scrollToHeight(height);
  }
}
