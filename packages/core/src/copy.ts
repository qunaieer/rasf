// The mark a copied line needs so that another program reads it in the order
// Rasf shows it (decision D-100).
//
// Copy puts the text on the clipboard exactly as stored (decision D-030). A
// text carries no direction, and a program that takes the direction of each
// line from its first letter (a chat app, a plain text box) shows an Arabic
// sentence that starts with a Latin word from the left, with its words out of
// order. "Copy with direction" is a second kind of copy for such programs: a
// line whose first letter would give the wrong order gets one direction mark
// before it. The file is never touched.
//
// The right-to-left mark is the Arabic letter mark (U+061C), not U+200F: some
// services remove U+200F from what is sent, and keep U+061C.
//
// Plain functions over strings.

import { firstStrongDirection, type Direction } from './direction/first-strong.ts';

/** Arabic letter mark: says "right to left" to a program that goes by the first letter. */
export const COPY_MARK_RTL = '؜';
/** Left-to-right mark. */
export const COPY_MARK_LTR = '‎';

/**
 * The mark to put before a copied line that reads in `order`, or an empty
 * string when it needs none:
 *
 * - a line with no letter (blank, digits, signs) needs none: a mark before a
 *   number would change how the number is laid out;
 * - a line whose first letter already gives `order` needs none. A direction
 *   mark that is in the text counts as its first letter.
 */
export function directionMarkFor(line: string, order: Direction): string {
  const first = firstStrongDirection(line);
  if (first === undefined || first === order) return '';
  return order === 'rtl' ? COPY_MARK_RTL : COPY_MARK_LTR;
}
