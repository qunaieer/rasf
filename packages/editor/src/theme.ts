// The look of the editing surface, built from theme data (themes.ts) and
// font choices (fonts.ts).
//
// The idea behind the colours (decision D-045, docs/design.md): every kind
// of token has a colour of its own, clear against the background. Keys,
// text values, numbers, the words true and false, tag names, attribute
// names, comments and punctuation can each be told apart at a glance, and
// none of them is dim.

import type { Extension } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import type { FontStyle } from './fonts.ts';
import type { EditorTheme, TokenRole } from './themes.ts';

/**
 * The name of the style property that carries a user's own colour for a kind
 * of token. The theme's colour is what shows when the property is not set,
 * so changing a colour is one property on the editor, not a new style sheet.
 */
export const tokenProperty = (role: TokenRole): string => `--rasf-token-${role}`;

function colours(theme: EditorTheme): Record<string, Record<string, string>> {
  const e = theme.editor;
  const s = theme.syntax;
  /** The colour of a kind of token: the user's own if there is one, else the theme's. */
  const token = (role: TokenRole): string => `var(${tokenProperty(role)}, ${s[role]})`;
  return {
    '&': { color: e.text, backgroundColor: e.background },
    '.cm-content': { caretColor: e.accent },
    '.cm-cursor, .cm-dropCursor': { borderLeftColor: e.accent, borderLeftWidth: '2px' },
    // The flag on the caret: it points the way the text will grow.
    '&[data-rasf-caret="rtl"] .cm-cursor-primary::before': {
      borderTopColor: e.accent,
      borderRightColor: e.accent,
    },
    '&[data-rasf-caret="ltr"] .cm-cursor-primary::before': {
      borderTopColor: e.accent,
      borderLeftColor: e.accent,
    },
    '&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground':
      { backgroundColor: e.selection },
    '.cm-gutters': { backgroundColor: e.background, color: e.faint, border: 'none' },
    '.cm-activeLine': { backgroundColor: e.activeLine },
    '.cm-activeLineGutter': { backgroundColor: e.activeLine, color: e.muted },
    // Folding: the arrows beside the line numbers, and the mark of a collapsed stretch.
    '.rasf-fold-arrow': { color: e.muted },
    '.rasf-fold-arrow:hover': { color: e.accent },
    '.rasf-fold-mark': {
      color: e.accent,
      backgroundColor: `color-mix(in srgb, ${e.accent} 12%, transparent)`,
      borderColor: `color-mix(in srgb, ${e.accent} 40%, transparent)`,
    },
    // The matching bracket: a soft tint behind both, nothing else. A bracket
    // with no partner gets no mark here; problems are shown by the flags.
    '&.cm-focused .cm-matchingBracket': { backgroundColor: e.bracketMatch, borderRadius: '3px' },
    '&.cm-focused .cm-nonmatchingBracket': { backgroundColor: 'transparent', color: 'inherit' },
    '.cm-specialChar, .rasf-invisible': { color: s.number },
    // A character that can mislead a reader: red, with a tint, in both styles.
    '.rasf-invisible-danger': {
      color: s.invalid,
      backgroundColor: `color-mix(in srgb, ${s.invalid} 14%, transparent)`,
    },
    '.rasf-mark, .rasf-mark span': { backgroundColor: e.match },
    // Errors and warnings (decision D-041): a faint tint on the characters
    // and a sign beside the line number; never an underline (Arabic is never
    // underlined, docs/design.md). The words about them are beside the line
    // the caret is on, small and quiet, with "Fix" in the accent colour.
    '.rasf-diag-error, .rasf-diag-error span': {
      backgroundColor: `color-mix(in srgb, ${s.invalid} 20%, transparent)`,
      borderRadius: '2px',
    },
    '.rasf-diag-warning, .rasf-diag-warning span': {
      backgroundColor: `color-mix(in srgb, ${s.number} 24%, transparent)`,
      borderRadius: '2px',
    },
    '.rasf-diag-note': {
      marginInlineStart: '2.4em',
      color: e.muted,
      fontFamily: 'var(--rasf-note-font, inherit)',
      fontSize: '0.86em',
      fontWeight: '400',
      unicodeBidi: 'isolate',
      userSelect: 'none',
      cursor: 'default',
    },
    '.rasf-diag-fix': {
      padding: '0 0.2em',
      border: '0',
      borderRadius: '2px',
      background: 'none',
      color: e.accent,
      font: 'inherit',
      cursor: 'pointer',
    },
    '.rasf-diag-fix:hover': {
      backgroundColor: `color-mix(in srgb, ${e.accent} 14%, transparent)`,
    },
    '.rasf-diag-gutter .cm-gutterElement': { padding: '0 2px', minWidth: '12px' },
    '.rasf-diag-sign': { fontWeight: '700' },
    '.rasf-diag-sign-error': { color: s.invalid },
    '.rasf-diag-sign-warning': { color: s.number },

    // The Fields view (decision D-069): a value is a box in its place. Quiet
    // at rest: a hairline and the faintest tint. The box the caret is in has
    // the accent as its edge and a soft ring. The tints let through what is
    // drawn under the text: the selection, and the mark of the caret's line.
    '.rasf-field, .rasf-field-empty': {
      borderColor: `color-mix(in srgb, ${e.text} 16%, ${e.background})`,
      backgroundColor: `color-mix(in srgb, ${e.text} 3%, transparent)`,
    },
    '&.cm-focused .rasf-field-on': {
      borderColor: e.accent,
      backgroundColor: 'transparent',
      boxShadow: `0 0 0 3px color-mix(in srgb, ${e.accent} 20%, transparent)`,
    },
    '&:not(.cm-focused) .rasf-field-on': {
      borderColor: `color-mix(in srgb, ${e.accent} 55%, ${e.line})`,
    },

    // One colour per kind of token. A key or a text value has its colour
    // with its quotes; plain text between tags is in the text colour.
    '.jt-punct': { color: token('punctuation') },
    '.jt-key': { color: token('key') },
    '.jt-string': { color: token('string') },
    '.jt-text': { color: e.text },
    '.jt-tag, .jt-name': { color: token('tag') },
    '.jt-attr': { color: token('attribute') },
    '.jt-number': { color: token('number') },
    '.jt-literal': { color: token('literal') },
    '.jt-comment': { color: token('comment') },
    '.jt-invalid': { color: s.invalid },
    // Escapes and entities stand out; the Latin text that travels with them
    // in one unit keeps the colour of what it is in.
    '.rasf-content .rasf-escape, .rasf-content .rasf-escape span, .jt-escape': {
      color: token('number'),
    },

    // Markdown.
    '.jt-heading': { color: s.heading, fontWeight: '700' },
    '.jt-strong': { fontWeight: '700' },
    // Emphasis in right-to-left text is shown by colour (see baseLook).
    '.rasf-content[dir="rtl"] .jt-emphasis': { color: s.link },
    '.jt-strike': { textDecoration: 'line-through' },
    '.jt-quote': { color: e.muted },
    '.jt-link, .rasf-content .jt-link': { color: s.link },
    '.jt-url, .rasf-content .jt-url .rasf-escape, .rasf-content .rasf-escape .jt-url': {
      color: s.comment,
    },
    '.jt-code, .rasf-content .jt-code .rasf-escape, .rasf-content .rasf-escape .jt-code': {
      color: s.code,
    },
  };
}

const built = new Map<string, Extension>();

/** The styling for one theme. */
export function themeLook(theme: EditorTheme): Extension {
  let extension = built.get(theme.id);
  if (!extension) {
    extension = EditorView.theme(colours(theme), { dark: theme.scheme === 'dark' });
    built.set(theme.id, extension);
  }
  return extension;
}

/** The font family and size for the text. The `@font-face` rules are added to the page by the editor. */
export function fontLook(style: FontStyle): Extension {
  return EditorView.theme({
    '&': { fontSize: `${style.size}px` },
    '.cm-scroller': { fontFamily: style.family },
  });
}

/** The line height of the design guide: Arabic marks above and below never touch the next line. */
export const DEFAULT_LINE_HEIGHT = 1.85;

/** The height of a line, as a multiple of the font size. */
export function lineLook(lineHeight: number): Extension {
  return EditorView.theme({ '.cm-scroller': { lineHeight: String(lineHeight) } });
}

/** Layout, the same in every theme. */
export const baseLook: Extension = EditorView.theme({
  '&': { height: '100%' },
  '&.cm-focused': { outline: 'none' },
  '.cm-content': { padding: '12px 0' },
  // Logical sides, so Right mode mirrors them.
  '.cm-line': { paddingInline: '8px 16px' },
  '.cm-gutters': { paddingInlineStart: '8px' },
  '.cm-lineNumbers .cm-gutterElement': {
    minWidth: '2.5em',
    paddingInline: '0 8px',
    fontSize: '0.85em',
  },

  // Folding. An arrow is a small corner drawn with two edges: down when the
  // stretch is open, towards the start of the line when it is collapsed.
  '.cm-foldGutter .cm-gutterElement': { padding: '0 3px 0 1px', cursor: 'pointer' },
  '.rasf-fold-arrow': {
    display: 'inline-block',
    width: '7px',
    height: '7px',
    borderRight: '1.6px solid currentColor',
    borderBottom: '1.6px solid currentColor',
    transform: 'translateY(-3px) rotate(45deg)',
    transition: 'opacity 120ms',
  },
  '.rasf-fold-closed': { transform: 'translate(-2px, -1px) rotate(-45deg)' },
  // In Right mode the line starts at the right: the arrow points that way.
  '&[dir="rtl"] .rasf-fold-closed': { transform: 'translate(2px, -1px) rotate(135deg)' },
  '.rasf-fold-mark': {
    display: 'inline-block',
    margin: '0 4px',
    padding: '0 6px',
    border: '1px solid',
    borderRadius: '4px',
    lineHeight: '1.2',
    textIndent: '0',
    cursor: 'pointer',
    userSelect: 'none',
  },

  // A region is an island with its own direction. The dir attribute already
  // isolates it in every current browser; this says so explicitly.
  '.rasf-content, .rasf-inline': { unicodeBidi: 'isolate' },
  '.rasf-line-rtl': { direction: 'rtl' },
  '.rasf-line-ltr': { direction: 'ltr' },
  // White space at the very end of a line is laid out by the browser in the
  // direction of the line, wherever it was typed (rule L1 of the Unicode
  // bidirectional algorithm). So a space typed after the last word of an
  // Arabic value that ends its line (a YAML value, the text of a Markdown
  // item in a line that runs the other way) appeared at the far end of the
  // line, and the caret jumped there. A mark of the line's own direction,
  // drawn after the line by the style sheet, stops that: the space is no
  // longer the last thing of the line and stays inside its piece of content.
  // It is on screen only: it is not in the document, is not selected and is
  // not copied (decision D-008). An empty line has none: it would be given a
  // second row.
  '.cm-line:not(:has(> br:only-child))::after': { content: '"\\200E"' },
  '&[dir="rtl"] .cm-line:not(.rasf-line-ltr):not(:has(> br:only-child))::after': {
    content: '"\\200F"',
  },
  '.cm-line.rasf-line-rtl:not(:has(> br:only-child))::after': { content: '"\\200F"' },
  // The mark is looked up in a font that has it. In the editor's own fonts
  // the browser of the Windows app (WebView2) searched the system for it,
  // and a line that was empty then got its first letter was laid out with
  // no width at all: the text was there but not drawn, until something made
  // the line be laid out again. The mark has no width, so its font changes
  // nothing on screen; with no height of its own it leaves the line as tall
  // as before.
  '.cm-line::after': { fontFamily: '"Segoe UI", Arial', lineHeight: '0' },
  // A selection of several pieces has one caret: the main one. (Written as
  // the editor writes its own rule for a focused caret, or that one wins.)
  '&.cm-focused > .cm-scroller > .cm-cursorLayer .cm-cursor-secondary': { display: 'none' },
  '.cm-cursor-secondary': { display: 'none' },
  // A line moved to a side starts exactly where the other lines of that side
  // start: the room on its two sides is that of the editor, not of its own order.
  '.rasf-side-left': { textAlign: 'left' },
  '.rasf-side-right': { textAlign: 'right' },
  '&[dir="ltr"] .cm-line.rasf-side-left': { paddingLeft: '8px', paddingRight: '16px' },
  '&[dir="rtl"] .cm-line.rasf-side-right': { paddingRight: '8px', paddingLeft: '16px' },

  // The flag on the caret: a small corner at its top, on the side the text
  // grows towards. Its colour comes from the theme.
  '.cm-cursor-primary::before': {
    content: '""',
    position: 'absolute',
    top: '0',
    border: '3px solid transparent',
  },
  '&[data-rasf-caret="rtl"] .cm-cursor-primary::before': { right: '0' },
  '&[data-rasf-caret="ltr"] .cm-cursor-primary::before': { left: '-2px' },

  // A direction character that is hidden takes no room and has no effect.
  '.rasf-direction-hidden': { display: 'inline-block', width: '0', overflow: 'hidden' },

  // An invisible character that is shown: a small name tag, or a sign. Always
  // read left to right, whatever the text around it.
  '.rasf-invisible': {
    display: 'inline-block',
    margin: '0 1px',
    borderRadius: '3px',
    direction: 'ltr',
    unicodeBidi: 'isolate',
    cursor: 'default',
    // A wrapped line hangs its first row by a negative indent, which a box
    // inside the line would inherit and draw its own text out of place.
    textIndent: '0',
    fontStyle: 'normal',
    fontWeight: '400',
  },
  '.rasf-invisible-tag': {
    padding: '0 3px',
    border: '1px solid color-mix(in srgb, currentColor 55%, transparent)',
    fontSize: '0.62em',
    lineHeight: '1.45',
    verticalAlign: '0.2em',
    letterSpacing: '0.02em',
  },
  '.rasf-invisible-sign': { lineHeight: '1' },

  // The Fields view (decision D-069). A value is a box as wide as its text,
  // with a least width so that a short one can be seen and pointed at. It
  // grows while it is typed in; when it reaches the end of the line it takes
  // a row of its own and its text wraps inside it. The box is the piece of
  // content itself with a frame, so its direction is that of its text.
  '&.rasf-fields .cm-line': { paddingBlock: '2px' },
  '.rasf-field': {
    display: 'inline-block',
    boxSizing: 'border-box',
    minWidth: '5ch',
    margin: '0 2px',
    padding: '1px 10px',
    // The colour of the edge is the theme's.
    borderWidth: '1px',
    borderStyle: 'solid',
    borderRadius: '7px',
    // A wrapped line hangs its first row by a negative indent, which a box
    // inside the line would inherit.
    textIndent: '0',
    textAlign: 'start',
    verticalAlign: 'baseline',
    transition: 'border-color 120ms, box-shadow 120ms, background-color 120ms',
  },
  '&.cm-lineWrapping .rasf-field, .cm-lineWrapping .rasf-field': { maxWidth: '100%' },
  // The quotes around a value stay where they are, and step back.
  '.rasf-field-quote, .rasf-field-quote span': { opacity: '0.4' },
  // An empty value: two halves of one box, the caret between them.
  '.rasf-field-empty': {
    display: 'inline-block',
    boxSizing: 'border-box',
    height: '1.75em',
    borderWidth: '1px',
    borderStyle: 'solid',
    verticalAlign: 'middle',
    textIndent: '0',
  },
  '.rasf-field-empty-start': {
    width: '11px',
    marginInlineStart: '2px',
    borderInlineEndWidth: '0',
    borderStartStartRadius: '7px',
    borderEndStartRadius: '7px',
  },
  '.rasf-field-empty-end': {
    width: 'calc(5ch - 11px)',
    marginInlineEnd: '2px',
    borderInlineStartWidth: '0',
    borderStartEndRadius: '7px',
    borderEndEndRadius: '7px',
  },
  // The ring of an empty box is drawn by its two halves: no ring between them.
  '&.cm-focused .rasf-field-empty.rasf-field-on': { boxShadow: 'none' },

  // Slanted Arabic is hard to read and not part of the script's tradition,
  // and an underline cuts through its dots and tails: emphasis is italic in
  // left-to-right text and a colour in right-to-left text.
  '.jt-emphasis': { fontStyle: 'italic' },
  '.rasf-content[dir="rtl"] .jt-emphasis': { fontStyle: 'normal' },
});
