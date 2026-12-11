// The language that typing gives (decision D-060).
//
// With the switch on "by the caret" (the default), a letter key pressed while
// the caret touches a word writes the letter of that word's language, even
// when the keyboard of the system is set to the other one. With the switch
// on Arabic or on English every letter key writes that language. Where the
// caret touches no word, in "by the caret", the keyboard decides as usual;
// except beside a sign or a digit between two words of one language, where
// that language is written (decision D-072).
//
// A writer who changes the language of the keyboard by hand in the middle of
// typing means it: in "by the caret" the keyboard then decides, until the
// caret is moved somewhere else.
//
// Only keys that write a character are touched, and only when the system's
// keyboard is plainly in the other language (see retypedKey). Shortcuts with
// Ctrl, Alt or the Windows key, input methods and dead keys are left alone.

import { Facet, Prec, StateEffect, StateField, type Extension } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import {
  aroundLanguage,
  letterLanguage,
  retypedKey,
  wordLanguage,
  type KeyLanguage,
  type TypingLanguage,
} from '@rasf/core';

/** Which language typing gives (a setting; by the place of the caret by default). */
export const typingLanguage = Facet.define<TypingLanguage, TypingLanguage>({
  combine: (values) => values[0] ?? 'caret',
});

/** The language of the system's keyboard, as last seen in a pressed key or told by the host. */
export const keyboardSeen = StateEffect.define<KeyLanguage>();

interface Keyboard {
  /** The language of the system's keyboard, when it has been seen. */
  readonly language: KeyLanguage | undefined;
  /** Something was typed since the caret was last moved. */
  readonly typedHere: boolean;
  /** The writer changed the keyboard's language while typing here: it decides. */
  readonly follow: boolean;
}

const keyboardField = StateField.define<Keyboard>({
  create: () => ({ language: undefined, typedHere: false, follow: false }),
  update(value, tr) {
    let { language, typedHere, follow } = value;
    if (tr.docChanged) {
      if (tr.isUserEvent('input.type')) typedHere = true;
    } else if (tr.selection) {
      // The caret was moved: the word it touches decides again.
      typedHere = false;
      follow = false;
    }
    for (const effect of tr.effects) {
      if (!effect.is(keyboardSeen) || effect.value === language) continue;
      if (language !== undefined && typedHere) follow = true;
      language = effect.value;
    }
    if (language === value.language && typedHere === value.typedHere && follow === value.follow) {
      return value;
    }
    return { language, typedHere, follow };
  },
});

/** How much of the line on each side of the caret is read for the words around it. */
const AROUND_SCAN = 256;

/**
 * The language the editor itself decides for the next letter: the one of the
 * switch, or in "by the caret" the one of the word the caret touches, or of
 * the two words around a sign or a digit it stands beside. Undefined when
 * the keyboard is left to decide: elsewhere, and after the writer changed
 * the keyboard's language while typing.
 */
function decided(view: EditorView): KeyLanguage | undefined {
  const setting = view.state.facet(typingLanguage);
  if (setting === 'arabic') return 'ar';
  if (setting === 'english') return 'en';
  // The system's keyboard decides every letter (D-099).
  if (setting === 'system') return undefined;
  if (view.state.field(keyboardField, false)?.follow) return undefined;
  const { from, to } = view.state.selection.main;
  const line = view.state.doc.lineAt(from);
  const before = view.state.sliceDoc(Math.max(line.from, from - 8), from);
  const lineTo = view.state.doc.lineAt(to).to;
  const after = to < lineTo ? view.state.sliceDoc(to, to + 1) : '';
  const word = wordLanguage(before, after);
  if (word) return word;
  return aroundLanguage(
    view.state.sliceDoc(Math.max(line.from, from - AROUND_SCAN), from),
    view.state.sliceDoc(to, Math.min(lineTo, to + AROUND_SCAN)),
  );
}

/**
 * The language the next typed letter will be in, as far as it is known: what
 * the editor decides, or else the system's keyboard as last seen. The flag on
 * the caret shows this.
 */
export function typedLanguage(view: EditorView): KeyLanguage | undefined {
  return decided(view) ?? view.state.field(keyboardField, false)?.language;
}

/** Writes `text` as typing would, so that the other rules for typed text see it. */
function type(view: EditorView, text: string): void {
  const { from, to } = view.state.selection.main;
  const insert = () =>
    view.state.update(view.state.replaceSelection(text), {
      userEvent: 'input.type',
      scrollIntoView: true,
    });
  for (const handler of view.state.facet(EditorView.inputHandler)) {
    if (handler(view, from, to, text, insert)) return;
  }
  view.dispatch(insert());
}

const keys = EditorView.domEventHandlers({
  keydown(event, view) {
    if (event.ctrlKey || event.altKey || event.metaKey || event.isComposing) return false;
    if (event.key.length > 2 || view.state.readOnly) return false;
    // The system's keyboard shows its language in the letter it gives.
    const given = letterLanguage(event.key.charAt(0));
    if (given && given !== view.state.field(keyboardField, false)?.language) {
      view.dispatch({ effects: keyboardSeen.of(given) });
    }
    const wanted = decided(view);
    if (!wanted) return false;
    const text = retypedKey(
      event.code,
      event.key,
      event.shiftKey,
      event.getModifierState('CapsLock'),
      wanted,
    );
    if (text === undefined) return false;
    event.preventDefault();
    type(view, text);
    return true;
  },
});

/** The typing-language rule. Its keys must be seen before any other key handler. */
export const typing: Extension = [keyboardField, Prec.highest(keys)];
