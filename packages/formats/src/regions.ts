// Finds the direction regions of a document from its syntax tree and the
// format's node table. Plain functions over text and positions: no browser,
// no editor types. The editor package turns the result into screen styling.
//
// Rules (one sentence each):
//   - A content node is one region with ONE direction: in Auto mode that of
//     its first strong character, ignoring inline syntax (no strong
//     character: ltr); in Left mode ltr; in Right mode rtl.
//   - A region never crosses a line break: a content node that spans lines
//     gives one region per line, all with the node's direction.
//   - Indentation at the start of a continuation line stays outside.
//   - Delimiters (quotes, comment markers) stay outside.
//   - Inline syntax inside content (escapes, entities, URLs, code), together
//     with the technical text touching it, becomes a nested left-to-right
//     unit; each escape inside it is listed after it as a part. Technical
//     tokens (a date, a phone number) are units too.
//   - Neighbouring content and inline-syntax nodes with no delimiters (XML
//     text and entities) form a single region. So does text with the complete
//     nested nodes beside it on its line (`نص <b>مهم</b> جدا`): the sentence
//     is one region and the tags inside it are units.
//   - A name (an XML tag or attribute name) is a region only when it is
//     right to left.
//
// What a region is, the modes, tokens and units are defined in @rasf/core;
// this file only applies them to a syntax tree.

import {
  contentRegions,
  findSignedNumbers,
  ORDER_SCAN_LIMIT,
  mergeSpans,
  readingOrder,
  sideOf,
  startSide,
  type Block,
  type Direction,
  type DirectionMode,
  type ElementSpan,
  type Region,
  type Side,
  type SideRule,
  type SkipRange,
} from '@rasf/core';
import type { SyntaxNode, Tree } from '@lezer/common';
import type { ContentRule, FormatModule, NestedRule, NodeTable, TextLike } from './format.ts';

/**
 * How far into a content node or a line we look for its first strong
 * character. Past this it is taken as left to right. The search stops at
 * the first letter, so the limit is reached only by content that starts with
 * this many digits, spaces or symbols. It bounds the work per region on every
 * redraw, which is what keeps huge values cheap.
 */
export const DIRECTION_SCAN_LIMIT = ORDER_SCAN_LIMIT;

interface Span {
  from: number;
  to: number;
}

const hasDelimiters = (rule: ContentRule): boolean =>
  (rule.open?.length ?? 0) > 0 || (rule.close?.length ?? 0) > 0;

/**
 * What a node can be inside a run of neighbours that form one piece of content:
 * - `text`: content with no delimiters (XML text);
 * - `inline`: inline syntax (an entity);
 * - `nested`: a node with content of its own that sits inside a sentence of
 *   its parent (`<b>...</b>`), complete and on one line;
 * - `open`: the same, not closed yet (still being typed). It can only end a run.
 */
type Member = 'text' | 'inline' | 'nested' | 'open';

/** How far a run looks into a neighbour to see whether it is on one line. */
const NESTED_SCAN = 4096;
/** How much white space after a piece of content is looked at, to the end of its line. */
const TRAILING_SCAN = 256;
/**
 * How many neighbours with no text (tags, entities, spaces) a run reaches
 * across. Text joins text across a longer row of them only when the row is no
 * longer than this, so a sentence of any length is one run; a longer row is
 * split between the two sentences: the first takes its first neighbours, the
 * second as many of the rest, up to this many.
 */
const MAX_JOINED = 200;
/** How much of a text node is read to see whether it has text next to a neighbour. */
const EDGE_SCAN = 256;

function isClosed(node: SyntaxNode, rule: NestedRule): boolean {
  const last = node.lastChild;
  return last !== null && last.to > last.from && rule.tags.includes(last.name);
}

function memberKind(node: SyntaxNode, nodes: NodeTable, text: TextLike): Member | undefined {
  const rule = nodes[node.name];
  if (!rule) return undefined;
  if (rule.kind === 'content') return hasDelimiters(rule) || rule.rtlOnly ? undefined : 'text';
  if (rule.kind === 'syntax') return rule.inline ? 'inline' : undefined;
  if (rule.kind !== 'nested') return undefined;
  if (!isClosed(node, rule)) return 'open';
  if (node.to - node.from > NESTED_SCAN) return undefined;
  return text.slice(node.from, node.to).includes('\n') ? undefined : 'nested';
}

/** True if a text node has text on its last line (`end`) or on its first line. */
function hasTextAtEdge(node: SyntaxNode, text: TextLike, end: boolean): boolean {
  if (end) {
    const tail = text.slice(Math.max(node.from, node.to - EDGE_SCAN), node.to);
    return tail.slice(tail.lastIndexOf('\n') + 1).trim().length > 0;
  }
  const head = text.slice(node.from, Math.min(node.to, node.from + EDGE_SCAN));
  const nl = head.indexOf('\n');
  return (nl === -1 ? head : head.slice(0, nl)).trim().length > 0;
}

/** True for a short text node that is only spaces on one line: the gap between two things. */
function isGap(node: SyntaxNode, text: TextLike): boolean {
  if (node.to - node.from > EDGE_SCAN) return false;
  const body = text.slice(node.from, node.to);
  return body.trim().length === 0 && !body.includes('\n');
}

/**
 * True if two neighbours belong to one run: `a` ends where `b` starts, and
 * both can be part of a sentence. A nested node joins text only when that
 * text is on its line and is not blank, so that elements laid out one per
 * line, with only indentation between them, stay separate.
 */
function linked(a: SyntaxNode, b: SyntaxNode, nodes: NodeTable, text: TextLike): boolean {
  if (a.to !== b.from) return false;
  const ka = memberKind(a, nodes, text);
  const kb = memberKind(b, nodes, text);
  if (!ka || !kb || ka === 'open') return false;
  const nested = ka === 'nested' || kb === 'nested' || kb === 'open';
  if (!nested) return true;
  if (ka === 'text' && !hasTextAtEdge(a, text, true) && !isGap(a, text)) return false;
  if (kb === 'text' && !hasTextAtEdge(b, text, false) && !isGap(b, text)) return false;
  return true;
}

/**
 * True if `a` and `b` are the same node of the tree. The tree hands out a new
 * object each time a node is reached, so two of them are never compared with
 * `===`: a walk that waited for `n === last` went on to the last neighbour.
 */
const sameNode = (a: SyntaxNode, b: SyntaxNode): boolean =>
  a.from === b.from && a.to === b.to && a.type === b.type;

/** A run of neighbouring nodes that form one piece of content. */
interface Run {
  /** Start and end of the content, delimiters excluded. */
  readonly from: number;
  readonly to: number;
  readonly first: SyntaxNode;
  readonly last: SyntaxNode;
  readonly escapes: RegExp | undefined;
  /** The node table of the format the run is in. */
  readonly nodes: NodeTable;
  /** A name: a region only when it is right to left. */
  readonly rtlOnly?: boolean;
}

/**
 * A row of neighbours that was read from one of them and holds no text: no
 * run starts in it. A line of minified XML is thousands of such neighbours,
 * and each of them used to read the same two hundred on each side again.
 */
interface Blank {
  readonly blank: true;
  /** The last neighbour read. */
  last: SyntaxNode;
  /** How many neighbours were read after the node the row is at now. */
  ahead: number;
  /** True when the row ends at `last`; false when only the limit stopped the reading. */
  ended: boolean;
}

/** True if a node of a row is content with text in it. */
function holdsText(node: SyntaxNode, nodes: NodeTable, text: TextLike): boolean {
  return (
    nodes[node.name]?.kind === 'content' &&
    text.slice(node.from, Math.min(node.to, node.from + DIRECTION_SCAN_LIMIT)).trim().length > 0
  );
}

/**
 * Moves a blank row on to its next node, and reads as far ahead of that node
 * as `runAt` would. False when text comes into reach: the node may start a
 * run, and `runAt` must say.
 *
 * The neighbours behind the node were all read already, and hold no text.
 */
function stillBlank(row: Blank, nodes: NodeTable, text: TextLike): boolean {
  row.ahead--;
  while (!row.ended && row.ahead < MAX_JOINED) {
    const next = row.last.nextSibling;
    if (!next || !linked(row.last, next, nodes, text)) row.ended = true;
    else if (holdsText(next, nodes, text)) return false;
    else {
      row.last = next;
      row.ahead++;
    }
  }
  return true;
}

/**
 * The run that `node` is in, or for a neighbour with no text that is in none,
 * the row it is in; a run that starts after `node` means that `node` is in
 * none and the next run starts there. `skipBehind`: no run behind `node`
 * reaches it.
 */
function runAt(
  node: SyntaxNode,
  nodes: NodeTable,
  text: TextLike,
  skipBehind = false,
  known?: Run[],
): Run | Blank | undefined {
  const rule = nodes[node.name];
  if (!rule) return undefined;

  if (rule.kind === 'content' && hasDelimiters(rule)) {
    const head = text.slice(node.from, Math.min(node.to, node.from + 16));
    const open = rule.open?.find((d) => head.startsWith(d)) ?? '';
    if (rule.openRequired && open === '') return undefined;
    const from = node.from + open.length;
    const tail = text.slice(Math.max(from, node.to - 16), node.to);
    const close = rule.close?.find((d) => tail.endsWith(d)) ?? '';
    if (rule.toLineEnd && close === '') {
      // An opened string that is not closed yet: its content is the rest of
      // the line, whatever nodes the parser made of it.
      const stop = lineEndAt(text, from);
      let last = node;
      for (let n = last.nextSibling; n && n.from < stop; n = last.nextSibling) last = n;
      return { from, to: stop, first: node, last, escapes: rule.escapes, nodes };
    }
    return {
      from,
      to: node.to - close.length,
      first: node,
      last: node,
      escapes: rule.escapes,
      nodes,
    };
  }
  if (rule.kind === 'content' && rule.rtlOnly) {
    return {
      from: node.from,
      to: node.to,
      first: node,
      last: node,
      escapes: undefined,
      nodes,
      rtlOnly: true,
    };
  }
  if (!memberKind(node, nodes, text)) return undefined;

  if (holdsText(node, nodes, text)) return memberRun(node, nodes, text, known);

  // A neighbour with no text: it is in the run of the text behind it if that
  // run reaches it. Not looked for when the caller knows already that no run
  // behind reaches it.
  if (!skipBehind) {
    let cur = node;
    for (let count = 1; count <= MAX_JOINED; count++) {
      const p = cur.prevSibling;
      if (!p || !linked(p, cur, nodes, text)) break;
      if (holdsText(p, nodes, text)) {
        const run = memberRun(p, nodes, text, known);
        if (run.last.from >= node.from) return run;
        break;
      }
      cur = p;
    }
  }
  // Or in the run of the text ahead of it. That run may start after it: the
  // caller then knows where the next run starts.
  let last = node;
  let ahead = 0;
  let ended = false;
  while (ahead < MAX_JOINED) {
    const n = last.nextSibling;
    if (!n || !linked(last, n, nodes, text)) {
      ended = true;
      break;
    }
    if (holdsText(n, nodes, text)) return memberRun(n, nodes, text, known);
    last = n;
    ahead++;
  }
  // Content by itself is a run, even if it is only spaces. Tags with only
  // gaps between them are not a sentence.
  const p = node.prevSibling;
  const alone =
    nodes[node.name]?.kind === 'content' &&
    ahead === 0 &&
    ended &&
    !(p && linked(p, node, nodes, text));
  if (alone) return makeRun(node, node, nodes, text);
  return { blank: true, last, ahead, ended };
}

/**
 * Long runs already found in a tree. Finding one reads all of it, so a line
 * that is one sentence of a million characters is read once for a tree, not
 * on every redraw as it scrolls.
 */
const longRuns = new WeakMap<Tree, Run[]>();
/** A run at least this long (in characters) is kept in `longRuns`. */
const LONG_RUN = 20_000;

/** The run of the node `at`, which holds text: from where it starts to where it ends. */
function memberRun(at: SyntaxNode, nodes: NodeTable, text: TextLike, known?: Run[]): Run {
  if (known) {
    for (const run of known) {
      if (run.nodes !== nodes || at.from < run.first.from || at.to > run.last.to) continue;
      const parent = at.parent;
      const runParent = run.first.parent;
      if (parent && runParent && sameNode(parent, runParent)) return run;
    }
  }
  const run = makeRun(runStart(at, nodes, text), runEnd(at, nodes, text), nodes, text);
  if (known && run.last.to - run.first.from >= LONG_RUN) known.push(run);
  return run;
}

function makeRun(first: SyntaxNode, last: SyntaxNode, nodes: NodeTable, text: TextLike): Run {
  // The escapes of the first piece of content in the run.
  let escapes: RegExp | undefined;
  for (let n: SyntaxNode | null = first; n; n = sameNode(n, last) ? null : n.nextSibling) {
    const r = nodes[n.name];
    if (r?.kind !== 'content') continue;
    escapes = r.escapes;
    break;
  }
  // A node that is not closed yet takes everything after it; the run has only
  // its first line.
  let to = last.to;
  if (!sameNode(last, first) && memberKind(last, nodes, text) === 'open') {
    to = Math.min(to, lineEndAt(text, last.from));
  }
  return { from: first.from, to, first, last, escapes, nodes };
}

/**
 * The first node of the run of `at`, which holds text. Text before it within
 * reach joins it, however many times; past a row of more than `MAX_JOINED`
 * neighbours with no text, the run takes the end of that row (see
 * `MAX_JOINED`), so that every node gets the same run from wherever it is read.
 */
function runStart(at: SyntaxNode, nodes: NodeTable, text: TextLike): SyntaxNode {
  let first = at;
  for (;;) {
    const row: SyntaxNode[] = [];
    let cur = first;
    let before: SyntaxNode | undefined;
    while (row.length < 2 * MAX_JOINED) {
      const p = cur.prevSibling;
      if (!p || !linked(p, cur, nodes, text)) break;
      if (holdsText(p, nodes, text)) {
        before = p;
        break;
      }
      row.push(p);
      cur = p;
    }
    if (before && row.length <= MAX_JOINED) {
      first = before;
      continue;
    }
    // The row is split: the run before takes its first MAX_JOINED.
    const reach = before
      ? Math.min(MAX_JOINED, row.length - MAX_JOINED)
      : Math.min(MAX_JOINED, row.length);
    return reach > 0 ? (row[reach - 1] as SyntaxNode) : first;
  }
}

/** The last node of the run of `at`, which holds text. */
function runEnd(at: SyntaxNode, nodes: NodeTable, text: TextLike): SyntaxNode {
  let last = at;
  for (;;) {
    let cur = last;
    let reach = last;
    let count = 0;
    let after: SyntaxNode | undefined;
    while (count <= MAX_JOINED) {
      const n = cur.nextSibling;
      if (!n || !linked(cur, n, nodes, text)) break;
      if (holdsText(n, nodes, text)) {
        after = n;
        break;
      }
      count++;
      cur = n;
      if (count === MAX_JOINED) reach = n;
    }
    if (after) {
      last = after;
      continue;
    }
    return count > MAX_JOINED ? reach : cur;
  }
}

/**
 * Inline syntax and cut-out syntax inside a run, limited to [from, to].
 * `atoms` are inline (kept in the flow); `holes` are removed from the content.
 * `elements` are the nested nodes that have both their tags inside the range.
 */
function collect(
  run: Run,
  nodes: NodeTable,
  from: number,
  to: number,
): { atoms: Span[]; holes: Span[]; elements: ElementSpan[] } {
  const atoms: Span[] = [];
  const holes: Span[] = [];
  const elements: ElementSpan[] = [];
  const add = (list: Span[], a: number, b: number): void => {
    const start = Math.max(a, from);
    const end = Math.min(b, to);
    if (start < end) list.push({ from: start, to: end });
  };
  const walk = (node: SyntaxNode): void => {
    for (let child = node.firstChild; child; child = child.nextSibling) {
      if (child.to < from) continue;
      if (child.from > to) break;
      const rule = nodes[child.name];
      if (rule?.kind === 'syntax') add(rule.inline ? atoms : holes, child.from, child.to);
      else if (rule?.kind === 'nested') walkNested(child, rule);
      else walk(child);
    }
  };
  // A nested node inside a sentence: its tags travel in the sentence as
  // units, and so does delimited content inside it (a comment); its text is
  // part of the sentence.
  const walkNested = (node: SyntaxNode, nested: NestedRule): void => {
    const first = node.firstChild;
    const last = node.lastChild;
    if (
      first &&
      last &&
      first.to <= last.from &&
      last.to > last.from &&
      node.from >= from &&
      node.to <= to &&
      nested.tags.includes(first.name) &&
      nested.tags.includes(last.name)
    ) {
      elements.push({ from: node.from, to: node.to, inner: { from: first.to, to: last.from } });
    }
    for (let child = node.firstChild; child; child = child.nextSibling) {
      if (child.to < from) continue;
      if (child.from > to) break;
      const rule = nodes[child.name];
      if (nested.tags.includes(child.name)) add(atoms, child.from, child.to);
      else if (rule?.kind === 'syntax') add(rule.inline ? atoms : holes, child.from, child.to);
      else if (rule?.kind === 'content' && hasDelimiters(rule)) add(atoms, child.from, child.to);
      else if (rule?.kind === 'nested') walkNested(child, rule);
      else walk(child);
    }
  };
  // A run can be thousands of nodes long: start at the first one in range.
  const start = run.first.from < from ? run.first.parent?.childAfter(from - 1) : run.first;
  for (
    let n: SyntaxNode | null = start ?? run.first;
    n;
    n = sameNode(n, run.last) ? null : n.nextSibling
  ) {
    if (n.to < from) continue;
    if (n.from > to) break;
    const rule = nodes[n.name];
    if (rule?.kind === 'syntax') add(atoms, n.from, n.to);
    else if (rule?.kind === 'nested') walkNested(n, rule);
    else walk(n);
  }
  return { atoms, holes, elements };
}

function escapeSpans(pattern: RegExp, text: string, offset: number, into: Span[]): void {
  pattern.lastIndex = 0;
  for (let m = pattern.exec(text); m; m = pattern.exec(text)) {
    if (m[0].length === 0) {
      pattern.lastIndex++;
      continue;
    }
    into.push({ from: offset + m.index, to: offset + m.index + m[0].length });
  }
}

/** Direction of a run from its first strong character, or undefined if it has none. */
function runDirection(run: Run, nodes: NodeTable, text: TextLike): Direction | undefined {
  const end = Math.min(run.to, run.from + ORDER_SCAN_LIMIT);
  const slice = text.slice(run.from, end);
  const { atoms, holes } = collect(run, nodes, run.from, end);
  const skip = [...atoms, ...holes];
  if (run.escapes) escapeSpans(run.escapes, slice, run.from, skip);
  const relative: SkipRange[] = mergeSpans(skip).map((s) => ({
    from: s.from - run.from,
    to: s.to - run.from,
  }));
  return readingOrder(slice, relative);
}

/** Emits the per-line regions of one run that fall inside [from, to]. */
function emitRun(
  run: Run,
  direction: Direction,
  nodes: NodeTable,
  text: TextLike,
  from: number,
  to: number,
  out: Region[],
): void {
  const a = Math.max(run.from, from);
  let b = Math.min(run.to, to);
  if (a >= b) return;
  // White space after the content, up to the end of its line, belongs to it
  // (a YAML value without quotes ends at its last letter for the parser). A
  // space typed after the last word of such a value is then part of the
  // value at once: it appears after that word, and the caret stays there.
  // Left outside, it was drawn on the far side of a value that runs against
  // its line.
  if (b === run.to && !run.rtlOnly) {
    // Only so far is looked at: the end of a long line is not searched for
    // once for each of the thousands of pieces on it.
    const limit = Math.min(to, b + TRAILING_SCAN, text.length);
    const tail = text.slice(b, limit);
    const lineBreak = tail.indexOf('\n');
    const endsLine = limit === text.length || text.slice(limit, limit + 1) === '\n';
    const lineEnd = lineBreak !== -1 ? b + lineBreak : endsLine ? limit : -1;
    if (lineEnd > b && text.slice(b, lineEnd).trim().length === 0) b = lineEnd;
  }
  const slice = text.slice(a, b);
  const { atoms, holes, elements } = collect(run, nodes, a, b);
  if (run.escapes) escapeSpans(run.escapes, slice, a, atoms);
  const inline = mergeSpans(atoms);
  const cuts = mergeSpans(holes);

  // Pieces of content: the range minus holes, split at line breaks. A piece
  // that starts a line (or follows a hole) has its leading whitespace left
  // outside: that is indentation, and it must stay at the start of the line.
  const pieces: { span: Span; atLineStart: boolean }[] = [];
  const addPieces = (start: number, end: number, startsLine: boolean): void => {
    let atLineStart = startsLine;
    for (let p = start; p < end;) {
      const nl = slice.indexOf('\n', p - a);
      const stop = nl === -1 || a + nl >= end ? end : a + nl;
      if (stop > p) pieces.push({ span: { from: p, to: stop }, atLineStart });
      p = stop + 1;
      atLineStart = true;
    }
  };
  let pos = a;
  let startsLine = a === 0 || text.slice(a - 1, a) === '\n';
  for (const hole of cuts) {
    addPieces(pos, hole.from, startsLine);
    pos = Math.max(pos, hole.to);
    startsLine = true;
  }
  addPieces(pos, b, startsLine);

  let atom = 0;
  for (const { span, atLineStart } of pieces) {
    let start = span.from;
    const body = slice.slice(span.from - a, span.to - a);
    if (atLineStart) start += body.length - body.trimStart().length;
    if (body.trim().length === 0) continue;
    while (atom < inline.length && (inline[atom] as Span).to <= start) atom++;
    const parts: Span[] = [];
    for (let i = atom; i < inline.length && (inline[i] as Span).from < span.to; i++) {
      const s = inline[i] as Span;
      const f = Math.max(s.from, start);
      const t = Math.min(s.to, span.to);
      if (f < t) parts.push({ from: f, to: t });
    }
    const piece = slice.slice(start - a, span.to - a);
    const inPiece = elements.filter((e) => e.from >= start && e.to <= span.to);
    for (const region of contentRegions(piece, start, direction, parts, inPiece)) {
      out.push(region);
    }
  }
}

/** Calls `visit` once for each content run that touches [from, to], in document order. */
function eachRun(
  format: FormatModule,
  tree: Tree,
  text: TextLike,
  from: number,
  to: number,
  visit: (run: Run) => boolean,
): void {
  let doneUntil = -1;
  let stop = false;
  let known = longRuns.get(tree);
  if (!known) longRuns.set(tree, (known = []));

  // Walks the children of `parent` that reach `low` or beyond.
  const walk = (parent: SyntaxNode, nodes: NodeTable, low: number): void => {
    const start = Math.max(low, parent.from, from);
    // The row of neighbours with no text that the node before this one is in.
    let row: Blank | undefined;
    // A run found ahead of the nodes that are in none: it starts at its first node.
    let next: Run | undefined;
    // True right after a run or a row: no run behind reaches the node.
    let skipBehind = false;
    for (let node = parent.childAfter(start - 1); node && !stop; node = node.nextSibling) {
      if (node.from > to) break;
      const before = row;
      row = undefined;
      const behind = skipBehind;
      skipBehind = false;
      if (node.to <= doneUntil && node.from < doneUntil) continue;
      const rule = nodes[node.name];
      if (!rule || (rule.kind === 'syntax' && !rule.inline)) {
        walk(node, nodes, low);
        continue;
      }
      if (rule.kind === 'embedded') {
        // Another format inside this one: its own table applies from here.
        walk(node, rule.format.nodes, low);
        continue;
      }
      let found: Run | Blank | undefined;
      if (next && node.from < next.first.from) {
        found = undefined;
        skipBehind = true;
      } else if (next) {
        found = next;
        next = undefined;
      } else {
        // The next neighbour of a row that was read already: nothing to read again.
        const inRow = before !== undefined && before.ahead > 0 && stillBlank(before, nodes, text);
        found = inRow ? before : runAt(node, nodes, text, behind || before !== undefined, known);
        if (found && !('blank' in found) && found.first.from > node.from) {
          next = found;
          found = undefined;
          skipBehind = true;
        }
      }
      if (found && 'blank' in found) row = found;
      if (!found || 'blank' in found) {
        if (rule.kind === 'nested') walk(node, nodes, low);
        continue;
      }
      let run = found;
      // The start of this node was already given to a run that stopped
      // inside it (a node that is not closed yet): only the rest is new.
      if (run.from < doneUntil) run = { ...run, from: doneUntil };
      doneUntil = Math.max(doneUntil, Math.min(run.to, run.last.to));
      if (run.to > run.from && visit(run) === false) {
        stop = true;
        return;
      }
      // The run stops inside its last node: look at what comes after it there.
      if (run.to < run.last.to && nodes[run.last.name]?.kind === 'nested') {
        walk(run.last, nodes, run.to);
      }
      node = run.last;
      skipBehind = true;
    }
  };
  walk(tree.topNode, format.nodes, from);
}

/** Direction of the first strong character of a line, looking no further than the scan limit. */
function lineNaturalDirection(text: TextLike, from: number, to: number): Direction | undefined {
  return readingOrder(text.slice(from, Math.min(to, from + ORDER_SCAN_LIMIT)));
}

/** Calls `visit` for each line that touches [from, to] with the line's start and end. */
function eachLine(
  text: TextLike,
  from: number,
  to: number,
  visit: (start: number, end: number) => void,
): void {
  let start = lineStartAt(text, from);
  for (;;) {
    const end = lineEndAt(text, start);
    visit(start, end);
    if (end >= to || end >= text.length) break;
    start = end + 1;
  }
}

/** Plain text: every line is one piece of content. */
function lineRegions(text: TextLike, from: number, to: number, out: Region[]): void {
  eachLine(text, from, to, (start, end) => {
    const a = Math.max(start, from);
    const b = Math.min(end, to);
    if (a >= b) return;
    let piece = text.slice(a, b);
    let pieceFrom = a;
    if (a === start) {
      const indent = piece.length - piece.trimStart().length;
      piece = piece.slice(indent);
      pieceFrom += indent;
    }
    if (piece.trim().length === 0) return;
    const natural = lineNaturalDirection(text, start, end) ?? 'ltr';
    for (const region of contentRegions(piece, pieceFrom, natural)) {
      out.push(region);
    }
  });
}

/**
 * Right mode: structure is laid out right to left too, so a signed number in
 * it (-15, 1e-5) would show its sign on the wrong side. Such numbers outside
 * content become units.
 */
function structureUnits(text: TextLike, from: number, to: number, regions: Region[]): Region[] {
  const chunk = text.slice(from, to);
  const units: Region[] = [];
  let pos = from;
  const scan = (gapTo: number): void => {
    if (gapTo <= pos) return;
    for (const span of findSignedNumbers(chunk.slice(pos - from, gapTo - from))) {
      units.push({ from: pos + span.from, to: pos + span.to, kind: 'unit', direction: 'ltr' });
    }
  };
  for (const region of regions) {
    if (region.kind !== 'content') continue;
    scan(Math.min(region.from, to));
    pos = Math.max(pos, region.to);
  }
  scan(to);
  if (units.length === 0) return regions;
  return [...regions, ...units].sort((x, y) => x.from - y.from || y.to - x.to);
}

/**
 * The direction regions that touch [from, to], sorted by position; a unit
 * comes right after the content region that contains it, and a part right
 * after its unit.
 *
 * `tree` is the format's syntax tree; a format with no parser (plain text)
 * needs none.
 */
export function findRegions(
  format: FormatModule,
  tree: Tree | undefined,
  text: TextLike,
  from = 0,
  to: number = text.length,
  mode: DirectionMode = 'auto',
): Region[] {
  const out: Region[] = [];
  if (!tree) {
    lineRegions(text, from, to, out);
    return out;
  }
  eachRun(format, tree, text, from, to, (run) => {
    const natural = runDirection(run, run.nodes, text);
    // A name (an XML tag or attribute name) needs an island only when it is
    // right to left; a Latin name reads the same either way.
    if (run.rtlOnly && natural !== 'rtl') return true;
    emitRun(run, natural ?? 'ltr', run.nodes, text, from, to, out);
    return true;
  });
  // Where Right only moves the lines, they read as in Auto: nothing to add.
  return mode === 'right' && format.rightMode !== 'moved'
    ? structureUnits(text, from, to, out)
    : out;
}

/**
 * The blocks that touch [from, to]: the direction their lines run in and the
 * side they start from. Each block covers whole lines. Lines in no block are
 * left to right. Where blocks overlap, the later one in the list decides (a
 * code block inside a list).
 *
 * - Structure (JSON, XML, YAML): no blocks, except in Right mode, where one
 *   block covers every line.
 * - Plain text: one block per line, in the order the line reads in, on its
 *   own side or on the side Left or Right moves it to.
 * - Markdown: one block per top-level node. Its lines run in the direction
 *   of its side, so that the marker of a heading, an item, a task or a quote
 *   is the first thing of its line on that side; the text keeps its own
 *   order as a piece of content (decision D-064). A whole list and a whole
 *   table have one side, from their first text.
 */
export function findBlocks(
  format: FormatModule,
  tree: Tree | undefined,
  text: TextLike,
  from = 0,
  to: number = text.length,
  mode: DirectionMode = 'auto',
  sideRule: SideRule = 'order',
): Block[] {
  if (format.lineDirection === 'ltr') {
    // Structure: every line the same way. Right mode mirrors it, or moves it
    // to the right as it is (XML).
    if (mode !== 'right') return [];
    const direction = format.rightMode === 'moved' ? 'ltr' : 'rtl';
    return [{ from: lineStartAt(text, from), to: lineEndAt(text, to), direction, side: 'right' }];
  }
  const out: Block[] = [];
  /** The side of a block that reads in `direction`: its own in Auto, the mode's otherwise. */
  // `start`: where the text of the block begins, for the rule that goes by
  // its first character (a setting, Auto only).
  const sideFor = (direction: Direction, start: number): Side => {
    if (mode !== 'auto') return mode;
    if (sideRule === 'order') return sideOf(direction);
    return startSide(text.slice(start, Math.min(text.length, start + 256)));
  };

  if (format.lineDirection === 'line' || !tree) {
    // One block per line.
    eachLine(text, from, to, (start, end) => {
      const direction = lineNaturalDirection(text, start, end) ?? 'ltr';
      out.push({ from: start, to: end, direction, side: sideFor(direction, start) });
    });
    return out;
  }

  const plain = format.plainBlocks ?? [];
  const mirrored = format.mirroredBlocks ?? [];

  /** A block of text: its lines run in the direction of its side. */
  const textBlock = (node: SyntaxNode, order: Direction, side: Side): Block => {
    const direction: Direction = side === 'right' ? 'rtl' : 'ltr';
    return direction === order
      ? { from: node.from, to: node.to, direction, side }
      : { from: node.from, to: node.to, direction, side, order };
  };
  /**
   * Code, the front matter: from the left, except in Right mode. There the
   * front matter is mirrored as a YAML file is, and the rest is moved to the
   * right as it is: a line of code reads one way only.
   */
  const plainBlock = (node: SyntaxNode): Block => {
    if (mode !== 'right') return { from: node.from, to: node.to, direction: 'ltr', side: 'left' };
    const direction: Direction = mirrored.includes(node.name) ? 'rtl' : 'ltr';
    return { from: node.from, to: node.to, direction, side: 'right' };
  };

  /** The order of the first content inside a node that has one, and where that content begins. */
  const firstIn = (node: SyntaxNode): { direction: Direction | undefined; at: number } => {
    let direction: Direction | undefined;
    eachRun(format, tree, text, node.from, node.to, (run) => {
      if (run.to <= node.from || run.from >= node.to) return true;
      direction = runDirection(run, run.nodes, text);
      return direction === undefined;
    });
    // Where the text begins, after the marker of a heading, an item or a
    // quote: only the rule that goes by the first character asks.
    let at = node.from;
    if (mode === 'auto' && sideRule === 'start') {
      const first = findRegions(format, tree, text, node.from, node.to).find(
        (region) => region.kind === 'content',
      );
      if (first) at = first.from;
    }
    return { direction, at };
  };

  // Inside a block: the plain blocks, which have a side of their own.
  const inside = (parent: SyntaxNode): void => {
    for (
      let node = parent.childAfter(Math.max(parent.from, from) - 1);
      node;
      node = node.nextSibling
    ) {
      if (node.from > to) break;
      if (plain.includes(node.name)) out.push(plainBlock(node));
      else if (!format.nodes[node.name]) inside(node);
    }
  };

  // One block per top-level node.
  const top = tree.topNode;
  for (let node = top.childAfter(Math.max(0, from - 1)); node; node = node.nextSibling) {
    if (node.to < from) continue;
    if (node.from > to) break;
    if (plain.includes(node.name)) {
      out.push(plainBlock(node));
      continue;
    }
    const first = firstIn(node);
    const order = first.direction ?? 'ltr';
    out.push(textBlock(node, order, sideFor(order, first.at)));
    if (!format.nodes[node.name]) inside(node);
  }
  return out;
}

function lineStartAt(text: TextLike, pos: number): number {
  if (text.lineAt) return text.lineAt(pos).from;
  for (let end = pos; end > 0;) {
    const begin = Math.max(0, end - 1024);
    const index = text.slice(begin, end).lastIndexOf('\n');
    if (index !== -1) return begin + index + 1;
    end = begin;
  }
  return 0;
}

function lineEndAt(text: TextLike, pos: number): number {
  if (text.lineAt) return text.lineAt(pos).to;
  for (let begin = pos; begin < text.length;) {
    const end = Math.min(text.length, begin + 1024);
    const index = text.slice(begin, end).indexOf('\n');
    if (index !== -1) return begin + index;
    begin = end;
  }
  return text.length;
}
