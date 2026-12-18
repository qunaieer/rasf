// "Copy with direction" (decision D-100): the selection as text for a program
// that takes the direction of each line from its first letter.
//
// Plain copy keeps the text exactly as stored (decision D-030, clipboard.ts).
// This is a second kind of copy, asked for by its own command: the same text,
// with one direction mark before each line whose first letter would make such
// a program lay it out in another order than Rasf does. Nothing is written to
// the file.
//
// The order a copied line is given:
//
// - In plain text and Markdown, the order its text reads in (decision D-051):
//   the direction of the first piece of content on the line. A line with no
//   content (code, a rule) reads left to right.
// - In JSON, XML and YAML a line holds structure and reads left to right;
//   only a line that is all text (the text of an element on its own line, a
//   line of a block of text in YAML) takes the order of that text. The order
//   of a value inside a line of structure cannot be said by one mark before
//   the line, and is left alone.
//
// The display mode (Left, Auto, Right) is not asked: it moves lines on screen
// and says nothing about the order a text reads in.

import { ensureSyntaxTree } from '@codemirror/language';
import type { EditorState } from '@codemirror/state';
import { directionMarkFor, readingOrder, type Direction } from '@rasf/core';
import { findRegions, type FormatModule, type Region, type TextLike } from '@rasf/formats';
import { sliceWithEndings } from './clipboard.ts';
import type { DirectedCopy } from './types.ts';

interface Piece {
  readonly from: number;
  readonly to: number;
}

/** A stretch of one line inside a piece. */
interface Fragment extends Piece {
  readonly order: Direction;
  /** The line break after it is part of the copy. */
  readonly endsLine: boolean;
}

/** How long a syntax tree may take before the copy goes by the text alone. */
const PARSE_BUDGET = 5000;

/** The order a stretch of one line is given (see the top of this file). */
function orderOf(
  state: EditorState,
  format: FormatModule,
  content: readonly Region[] | undefined,
  from: number,
  to: number,
): Direction {
  const structure = format.lineDirection === 'ltr';
  if (!content) {
    // No syntax tree in time: text goes by its own words, structure stays as it is.
    return structure ? 'ltr' : (readingOrder(state.sliceDoc(from, to)) ?? 'ltr');
  }
  const region = content.find((r) => r.to > from && r.from < to);
  if (!region) return 'ltr';
  if (!structure) return region.direction;
  const text = state.sliceDoc(from, to);
  const start = from + (text.length - text.trimStart().length);
  const end = from + text.trimEnd().length;
  return region.from <= start && region.to >= end ? region.direction : 'ltr';
}

/** The lines of a piece, each with the order it is given. */
function fragmentsOf(
  state: EditorState,
  format: FormatModule,
  content: readonly Region[] | undefined,
  piece: Piece,
): Fragment[] {
  const out: Fragment[] = [];
  for (let line = state.doc.lineAt(piece.from); ; line = state.doc.line(line.number + 1)) {
    const from = Math.max(line.from, piece.from);
    const to = Math.min(line.to, piece.to);
    const endsLine = line.to < piece.to;
    out.push({ from, to, endsLine, order: orderOf(state, format, content, from, to) });
    if (!endsLine) break;
  }
  return out;
}

/**
 * The selection with a direction mark before each line that needs one.
 *
 * As in plain copy, the pieces of a selection follow each other with nothing
 * between them, line breaks are written as the file has them, and with nothing
 * selected the line of the caret is copied (without its break: it is going
 * into another program, not back between two lines).
 */
export function copyWithDirection(state: EditorState, format: FormatModule): DirectedCopy {
  const selected = state.selection.ranges.filter((range) => !range.empty);
  let pieces: Piece[] = selected.map((range) => ({ from: range.from, to: range.to }));
  // With nothing selected: the lines the carets are in, each once.
  const lines = pieces.length === 0;
  if (lines) {
    const seen = new Set<number>();
    pieces = [];
    for (const range of state.selection.ranges) {
      const line = state.doc.lineAt(range.head);
      if (seen.has(line.number)) continue;
      seen.add(line.number);
      pieces.push({ from: line.from, to: line.to });
    }
  }
  const last = pieces[pieces.length - 1];
  if (!last) return { text: '', marks: 0 };

  const tree = format.parser ? ensureSyntaxTree(state, last.to, PARSE_BUDGET) : null;
  const text: TextLike = {
    length: state.doc.length,
    slice: (from, to) => state.sliceDoc(from, to),
    lineAt: (position) => state.doc.lineAt(position),
  };
  const contentOf = (piece: Piece): Region[] | undefined =>
    format.parser && !tree
      ? undefined
      : findRegions(format, tree ?? undefined, text, piece.from, piece.to).filter(
          (region) => region.kind === 'content',
        );

  // A line of the copy can be made of several pieces. It is one line to the
  // program it goes to, so it is judged whole, and its mark goes before its
  // first piece.
  const marksAt = new Map<number, string>();
  let lineText = '';
  let lineFrom: number | undefined;
  let lineOrder: Direction = 'ltr';
  const endLine = (): void => {
    if (lineFrom !== undefined) {
      const mark = directionMarkFor(lineText, lineOrder);
      if (mark) marksAt.set(lineFrom, mark);
    }
    lineText = '';
    lineFrom = undefined;
  };
  for (const piece of pieces) {
    for (const fragment of fragmentsOf(state, format, contentOf(piece), piece)) {
      if (fragment.to > fragment.from) {
        if (lineFrom === undefined) {
          lineFrom = fragment.from;
          lineOrder = fragment.order;
        }
        lineText += state.sliceDoc(fragment.from, fragment.to);
      }
      if (fragment.endsLine) endLine();
    }
    if (lines) endLine();
  }
  endLine();

  const parts: string[] = [];
  pieces.forEach((piece, index) => {
    if (lines && index > 0) parts.push(state.lineBreak);
    let from = piece.from;
    for (const [at, mark] of marksAt) {
      if (at < piece.from || at >= piece.to) continue;
      parts.push(sliceWithEndings(state, from, at), mark);
      from = at;
    }
    parts.push(sliceWithEndings(state, from, piece.to));
  });
  return { text: parts.join(''), marks: marksAt.size };
}
