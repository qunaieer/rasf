// The editor: CodeMirror behind our own small interface.
//
// Apps create a RasfEditor, give it a Host, and never see a CodeMirror type.
// CodeMirror's state is the only copy of the open text (decision D-003); the
// file profile travels with it so saving writes the original bytes back
// except where the user edited (decision D-008).
//
// Everything about how the text looks is an input and is display only: the
// direction mode, the theme, the fonts, and whether direction characters in
// the file are shown as markers. None of it is ever written to the file.

import {
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
  isolateHistory,
  redo,
  selectAll,
  undo,
} from '@codemirror/commands';
import { ensureSyntaxTree, syntaxTree, syntaxTreeAvailable } from '@codemirror/language';
import type { SyntaxNode } from '@lezer/common';
import {
  Compartment,
  EditorSelection,
  EditorState,
  type Extension,
  type Text,
  type Transaction,
} from '@codemirror/state';
import { EditorView, drawSelection, keymap, lineNumbers } from '@codemirror/view';
import {
  EncodeError,
  FLAG_LIMIT,
  checkXmlEncoding,
  convertEncoding,
  convertLineEndings,
  decodeFile,
  encodeFile,
  findUnencodable,
  newFileProfile,
  sameProfile,
  type DecodedFile,
  type DecodeFallback,
  type DecodeOptions,
  type DirectionMode,
  type KeyLanguage,
  type SideRule,
  type TypedDigits,
  type TypingLanguage,
  type Encoding,
  type PasteContext,
  type XmlEncodingIssue,
  type FileProfile,
  type Flag,
  type InvisibleCharacter,
  type InvisibleId,
  type LineEnding,
} from '@rasf/core';
import {
  findBlocks,
  findRegions,
  formatForFileName,
  formats,
  markdownPreview,
  type Block,
  type FormatId,
  type FormatModule,
  type Region,
  type PreviewElement,
  type TextLike,
} from '@rasf/formats';
import { clipboard } from './clipboard.ts';
import { copyWithDirection } from './copy.ts';
import {
  collapsed,
  foldEverything,
  foldHere,
  folding,
  unfoldEverything,
  unfoldHere,
} from './folding.ts';
import {
  diagnostics,
  flagInPlace,
  flagNotes,
  flagsOnCaretLine,
  setDiagnostics,
} from './diagnostics.ts';
import { directionModeSetting, sideRule } from './direction.ts';
import { fieldsIn, fieldsRefused, fieldsView } from './fields.ts';
import { DEFAULT_FONTS, fontStyle, type EditorFonts } from './fonts.ts';
import {
  Listeners,
  type Host,
  type HostFile,
  type OutsideChange,
  type Unsubscribe,
} from './host/host.ts';
import { formatSupport } from './language.ts';
import {
  MARKER_CLASS,
  invisibleAt,
  invisibleMarkers,
  invisiblePositions,
  summarizeInvisible,
} from './invisible.ts';
import type { InvisibleAt, InvisibleStyle, InvisibleSummary } from './invisible-types.ts';
import { marksField, setMarks } from './marks.ts';
import { profileField, profileState, setProfile } from './profile.ts';
import {
  DEFAULT_LINE_HEIGHT,
  baseLook,
  fontLook,
  lineLook,
  themeLook,
  tokenProperty,
} from './theme.ts';
import { caret, caretFlagShown } from './caret.ts';
import { coordsOf } from './rows.ts';
import { selectedPieces, sweepSelection } from './selection.ts';
import { caretLineMarks } from './selection-layer.ts';
import { pairingEnabled } from './pairing.ts';
import { typedDigitsWanted } from './digits.ts';
import { keyboardSeen, typedLanguage, typing, typingLanguage } from './typing.ts';
import type { DirectedCopy, FlagNote, MarkRange } from './types.ts';
import {
  DEFAULT_THEME_CHOICE,
  TOKEN_ROLES,
  resolveTheme,
  tokenColours,
  type EditorTheme,
  type ThemeChoice,
} from './themes.ts';

const RLM = String.fromCharCode(0x200f);
const LRM = String.fromCharCode(0x200e);
const ALM = String.fromCharCode(0x061c);

export interface EditorOptions {
  /** The element the editor fills. */
  readonly parent: HTMLElement;
  readonly host: Host;
  /** Default: Auto. */
  readonly directionMode?: DirectionMode;
  /** Default: Paper, light or dark as the host's system theme says. */
  readonly theme?: ThemeChoice;
  /** Default: the fonts of the design guide, taken from the system if it has them. */
  readonly fonts?: EditorFonts;
  /** Show direction characters that are in the file as markers. Default: hidden. */
  readonly showInvisibles?: boolean;
  /** How a shown invisible character is drawn: its short name ("tags") or a sign. Default: tags. */
  readonly invisibleStyle?: InvisibleStyle;
  /** The name a screen reader gives the text area, in the interface language. */
  readonly label?: string;
  /** The height of a line as a multiple of the font size. Default 1.85. */
  readonly lineHeight?: number;
  /** Wrap lines that are longer than the window. Default: yes. */
  readonly wrapLines?: boolean;
  /** What decides the side of a line in Auto mode (decision D-059). Default: its reading order. */
  readonly sideRule?: SideRule;
  /**
   * Add the closing bracket or quote when an opening one is typed in the
   * structure of a file (decision D-033). Default: yes. Never inside text.
   */
  readonly pairBrackets?: boolean;
  /** Which digits typing gives (decision D-055). Default: the keyboard's own. */
  readonly typedDigits?: TypedDigits;
  /** Which language typing gives (decision D-060). Default: by the place of the caret. */
  readonly typingLanguage?: TypingLanguage;
  /** Draw the direction flag on the caret (decision D-034). Default: yes. */
  readonly caretFlag?: boolean;
  /**
   * Show the values of a JSON, YAML or XML file as boxes, and take typing
   * inside a box only (the Fields view, decision D-069). Default: no.
   */
  readonly fieldsView?: boolean;
  /**
   * The words written beside the line the caret is on about each thing
   * flagged there (decision D-041). Without it, only the tint and the sign show.
   */
  readonly flagNote?: (flag: Flag) => FlagNote | undefined;
}

/** A place in the text, counted from 1. The column counts UTF-16 units. */
export interface TextPosition {
  readonly line: number;
  readonly column: number;
}

export interface EditorSelectionRange {
  /** The end that stays put when the selection is extended. */
  readonly anchor: number;
  /** The end that moves; the caret is here. */
  readonly head: number;
}

export interface EditorStatus {
  /** Name of the open file, or undefined for a new document. */
  readonly fileName: string | undefined;
  readonly format: FormatModule;
  readonly profile: FileProfile;
  readonly unsaved: boolean;
  readonly directionMode: DirectionMode;
  /**
   * Set when the file was not valid UTF-8 and was opened as Windows-1256
   * (decision D-013). The app tells the user and offers other encodings.
   */
  readonly decodeFallback: DecodeFallback | undefined;
}

/** A rectangle on screen, in the same coordinates as mouse events. */
export interface ScreenRect {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

let editorCount = 0;

export class RasfEditor {
  readonly #host: Host;
  readonly #view: EditorView;
  readonly #format = new Compartment();
  readonly #theme = new Compartment();
  readonly #fonts = new Compartment();
  readonly #mode = new Compartment();
  readonly #side = new Compartment();
  readonly #notes = new Compartment();
  #flagNote: ((flag: Flag) => FlagNote | undefined) | undefined;
  readonly #special = new Compartment();
  readonly #labelled = new Compartment();
  readonly #lineHeightLook = new Compartment();
  readonly #wrapping = new Compartment();
  readonly #pairing = new Compartment();
  readonly #digits = new Compartment();
  readonly #typing = new Compartment();
  readonly #flag = new Compartment();
  readonly #fields = new Compartment();
  readonly #fieldsRefused = new Listeners<void>();
  readonly #caretChanges = new Listeners<TextPosition>();
  readonly #textChanges = new Listeners<void>();
  readonly #previewChanges = new Listeners<void>();
  readonly #scrolls = new Listeners<void>();
  readonly #invisiblePointed = new Listeners<
    (InvisibleAt & { readonly rect: ScreenRect }) | undefined
  >();
  readonly #pastes = new Listeners<PasteInfo>();
  readonly #status = new Listeners<EditorStatus>();
  readonly #outside = new Listeners<OutsideChange>();
  readonly #themeChanges = new Listeners<EditorTheme>();
  readonly #flagChanges = new Listeners<readonly Flag[]>();
  readonly #subscriptions: Unsubscribe[] = [];
  readonly #id = String(++editorCount);
  readonly #fontFaces: HTMLStyleElement;
  #file: HostFile | undefined;
  #fileName: string | undefined;
  #formatModule: FormatModule = formatForFileName('');
  #savedDoc: Text;
  #savedProfile: FileProfile;
  #unsaved = false;
  /** The bytes of a document loaded without a file, kept to reopen them in another encoding. */
  #loadedBytes: Uint8Array | undefined;
  /** The encoding the user chose when opening, if any; reloading keeps it. */
  #chosenEncoding: Encoding | undefined;
  #decodeFallback: DecodeFallback | undefined;
  #flags: readonly Flag[] = [];
  #flagTimer: ReturnType<typeof setTimeout> | undefined;
  #stopWatching: Unsubscribe | undefined;
  #directionMode: DirectionMode;
  #themeChoice: ThemeChoice;
  #currentTheme: EditorTheme;
  #fontChoice: EditorFonts;
  #showInvisibles: boolean;
  #invisibleStyle: InvisibleStyle;
  #sideRule: SideRule;
  #label: string;
  #lineHeight: number;
  #wrapLines: boolean;
  #pairBrackets: boolean;
  #typedDigits: TypedDigits;
  #typingLanguage: TypingLanguage;
  #caretFlag: boolean;
  #fieldsView: boolean;
  #fontsReady: Promise<void> = Promise.resolve();

  constructor(options: EditorOptions) {
    this.#host = options.host;
    this.#directionMode = options.directionMode ?? 'auto';
    this.#themeChoice = options.theme ?? DEFAULT_THEME_CHOICE;
    this.#currentTheme = resolveTheme(this.#themeChoice, this.#host.getTheme());
    this.#fontChoice = options.fonts ?? DEFAULT_FONTS;
    this.#showInvisibles = options.showInvisibles ?? false;
    this.#invisibleStyle = options.invisibleStyle ?? 'tags';
    this.#sideRule = options.sideRule ?? 'order';
    this.#label = options.label ?? '';
    this.#lineHeight = options.lineHeight ?? DEFAULT_LINE_HEIGHT;
    this.#wrapLines = options.wrapLines ?? true;
    this.#pairBrackets = options.pairBrackets ?? true;
    this.#typedDigits = options.typedDigits ?? 'keyboard';
    this.#typingLanguage = options.typingLanguage ?? 'caret';
    this.#caretFlag = options.caretFlag ?? true;
    this.#fieldsView = options.fieldsView ?? false;
    this.#flagNote = options.flagNote;

    // The @font-face rules must be in a style sheet of the page itself.
    const document = options.parent.ownerDocument;
    this.#fontFaces = document.createElement('style');
    this.#fontFaces.dataset['rasfFonts'] = this.#id;
    this.#fontFaces.textContent = fontStyle(this.#fontChoice, this.#id).css;
    document.head.append(this.#fontFaces);

    const state = this.#createState('', newFileProfile(), this.#formatModule);
    this.#savedDoc = state.doc;
    this.#savedProfile = state.field(profileField);
    this.#view = new EditorView({ state, parent: options.parent });
    this.#view.scrollDOM.addEventListener('scroll', () => this.#scrolls.emit(), { passive: true });

    this.#applyTokenColours();
    this.#loadFonts();

    this.#subscriptions.push(
      this.#host.onThemeChange(() => this.#applyTheme()),
      this.#host.onOutsideChange((change) => {
        if (this.#file && change.file.id === this.#file.id) this.#outside.emit(change);
      }),
    );
  }

  // --- Documents -----------------------------------------------------------

  /**
   * Shows these bytes as the document. The format follows the file name. The
   * direction mode, theme and fonts stay as they are. With an encoding in
   * `options`, the bytes are read in it, and DecodeError is thrown (with the
   * document unchanged) if they are not valid in it.
   */
  load(bytes: Uint8Array, fileName: string, options: DecodeOptions = {}): void {
    const decoded = decodeFile(bytes, options);
    this.#stopWatching?.();
    this.#stopWatching = undefined;
    this.#file = undefined;
    this.#loadedBytes = bytes;
    this.#chosenEncoding = options.encoding;
    this.#show(decoded, fileName);
  }

  /**
   * Replaces the whole text with these bytes as one edit that can be undone,
   * keeping the document's file: work recovered after a crash goes back into
   * its file's tab as unsaved changes.
   */
  replaceContent(bytes: Uint8Array, options: DecodeOptions = {}): void {
    const { text, profile } = decodeFile(bytes, options);
    this.#view.dispatch({
      changes: { from: 0, to: this.#view.state.doc.length, insert: text },
      effects: setProfile.of(profile),
      annotations: isolateHistory.of('full'),
      userEvent: 'input.replace',
    });
  }

  /**
   * The format of a document that has no file yet ("New JSON file"). Saving
   * suggests a name with the format's ending. Ignored once there is a file.
   */
  setFormat(id: FormatId): void {
    if (this.#file || this.#fileName !== undefined) return;
    const format = formats.find((f) => f.id === id);
    if (format) this.#applyFormat(format);
  }

  /** The file the document is saved to, if it has one. */
  get file(): HostFile | undefined {
    return this.#file;
  }

  /** Lets the user pick a file and shows it. Resolves to false if they cancel. */
  async open(): Promise<boolean> {
    const file = await this.#host.pickFile();
    if (!file) return false;
    await this.openFile(file);
    return true;
  }

  /**
   * Reads a file from the host and shows it. With an encoding in `options`,
   * the bytes are read in it; DecodeError is thrown, and the document left as
   * it was, if they are not valid in it.
   */
  async openFile(file: HostFile, options: DecodeOptions = {}): Promise<void> {
    const bytes = await this.#host.readFile(file);
    this.load(bytes, file.name, options);
    this.#loadedBytes = undefined;
    this.#file = file;
    this.#stopWatching = this.#host.watchFile(file);
  }

  /**
   * Reads the open file again, dropping unsaved changes, in the encoding the
   * user chose when opening it, if any. Does nothing for a document with no file.
   */
  async reload(): Promise<void> {
    if (!this.#file) return;
    const encoding = this.#chosenEncoding;
    await this.openFile(this.#file, encoding ? { encoding } : {});
  }

  /** True when the document came from bytes that can be read again in another encoding. */
  get canReopen(): boolean {
    return this.#file !== undefined || this.#loadedBytes !== undefined;
  }

  /**
   * Reads the document's bytes again in this encoding, dropping unsaved
   * changes. Throws DecodeError, leaving the document as it was, when the
   * bytes are not valid in it. Does nothing for a new document.
   */
  async reopenWithEncoding(encoding: Encoding): Promise<void> {
    if (this.#file) await this.openFile(this.#file, { encoding });
    else if (this.#loadedBytes) this.load(this.#loadedBytes, this.#fileName ?? '', { encoding });
  }

  // --- Explicit conversions -------------------------------------

  /**
   * Positions of characters that the encoding cannot hold (at most `limit`).
   * Empty when the document can be saved in it.
   */
  unencodable(encoding: Encoding = this.profile.encoding, limit = 100): number[] {
    return findUnencodable(this.text, encoding, limit);
  }

  /**
   * Writes the document in another encoding from the next save on. An edit
   * like any other: it marks the document unsaved and can be undone. Throws
   * EncodeError, changing nothing, when some character cannot be written in
   * it, and RangeError when a byte-order mark is asked for an encoding that
   * has none.
   */
  convertEncoding(encoding: Encoding, bom: boolean): void {
    const next = convertEncoding(this.profile, encoding, bom);
    const [first] = this.unencodable(encoding, 1);
    if (first !== undefined) {
      throw new EncodeError(encoding, first, `The text has characters ${encoding} cannot hold`);
    }
    this.#changeProfile(next);
  }

  /** Writes every line break with this ending from the next save on. Can be undone. */
  convertLineEndings(ending: LineEnding): void {
    this.#changeProfile(convertLineEndings(this.profile, ending));
  }

  /**
   * Writes the document back to its file, or to a place the user chooses when
   * it has none or cannot be written in place. Resolves to false if they cancel.
   */
  async save(): Promise<boolean> {
    return this.#write(false);
  }

  /** Saves to a place the user chooses, which becomes the document's file. False if they cancel. */
  async saveAs(): Promise<boolean> {
    return this.#write(true);
  }

  async #write(elsewhere: boolean): Promise<boolean> {
    // Throws EncodeError, writing nothing, if a character cannot be written
    // in the file's encoding: never a silent "?".
    const bytes = this.toBytes();
    const doc = this.#view.state.doc;
    const profile = this.profile;
    if (!elsewhere && this.#file && this.#host.canWrite(this.#file)) {
      await this.#host.writeFile(this.#file, bytes);
    } else {
      const suggested = this.#fileName ?? `untitled${this.#formatModule.extensions[0] ?? '.txt'}`;
      const saved = await this.#host.saveFileAs(suggested, bytes);
      if (!saved) return false;
      this.#stopWatching?.();
      this.#file = saved;
      this.#loadedBytes = undefined;
      if (saved.name !== this.#fileName) this.#rename(saved.name);
      this.#stopWatching = this.#host.canWrite(saved) ? this.#host.watchFile(saved) : undefined;
    }
    this.#savedDoc = doc;
    this.#savedProfile = profile;
    this.#setUnsaved(this.#isUnsaved(this.#view.state), true);
    return true;
  }

  /** The document as file bytes: what save would write. Throws EncodeError as save does. */
  toBytes(): Uint8Array {
    return encodeFile(this.text, this.profile);
  }

  // --- State ---------------------------------------------------------------

  /** The text, with "\n" line breaks. */
  get text(): string {
    return this.#view.state.doc.toString();
  }

  /** How long the text is, in UTF-16 units. Cheap, unlike `text`, for a large document. */
  get length(): number {
    return this.#view.state.doc.length;
  }

  get profile(): FileProfile {
    return this.#view.state.field(profileField);
  }

  get status(): EditorStatus {
    return {
      fileName: this.#fileName,
      format: this.#formatModule,
      profile: this.profile,
      unsaved: this.#unsaved,
      directionMode: this.#directionMode,
      decodeFallback: this.#decodeFallback,
    };
  }

  /** Called when the file, the format, the profile, the unsaved state or the direction mode changes. */
  onStatusChange(listener: (status: EditorStatus) => void): Unsubscribe {
    return this.#status.add(listener);
  }

  // --- Flags ----------------------------------------

  /**
   * Things in the document that are probably mistakes, such as an Arabic
   * comma where JSON expects a comma, or an XML declaration naming the wrong
   * encoding. Never fixed automatically. Parses the whole document if needed.
   */
  flags(): Flag[] {
    return this.#computeFlags(true);
  }

  /**
   * Called with the flags shortly after the document stops changing (later
   * for a large document, and only once the background parser has read it
   * all, so typing is never held up), and once right away with the flags
   * known so far. Flags are only worked out while someone listens.
   */
  onFlagsChange(listener: (flags: readonly Flag[]) => void): Unsubscribe {
    const stop = this.#flagChanges.add(listener);
    listener(this.#flags);
    this.#scheduleFlags(0);
    return stop;
  }

  /**
   * Applies the fix a flag offers, at that place only, as one edit that one
   * undo takes back. Does nothing when the flag has no fix or the
   * text has changed so that the fix no longer fits.
   */
  applyFix(flag: Flag): boolean {
    const fix = flag.fix;
    const length = this.#view.state.doc.length;
    if (!fix || fix.length === 0) return false;
    if (!flagInPlace(this.#view.state, flag)) return false;
    if (fix.some((edit) => edit.from < 0 || edit.to > length || edit.from > edit.to)) return false;
    this.replaceRanges(fix);
    return true;
  }

  /** The flags on the line the caret is on, as they stand now. */
  flagsAtCaret(): Flag[] {
    return flagsOnCaretLine(this.#view.state);
  }

  /** Sets how the words beside a flagged line are made (also call it when their language changes). */
  setFlagNote(describe: ((flag: Flag) => FlagNote | undefined) | undefined): void {
    this.#flagNote = describe;
    this.#view.dispatch({ effects: this.#notes.reconfigure(this.#flagNotes()) });
  }

  #flagNotes(): Extension {
    const describe = this.#flagNote;
    if (!describe) return [];
    return flagNotes.of({ describe, apply: (flag) => void this.applyFix(flag) });
  }

  /** Called with the caret's line and column whenever the caret moves or the text changes. */
  onCaretChange(listener: (position: TextPosition) => void): Unsubscribe {
    return this.#caretChanges.add(listener);
  }

  /**
   * Called after the user pastes, with where the pasted text now is and
   * where it landed. The paste itself is never changed here.
   */
  onPaste(listener: (paste: PasteInfo) => void): Unsubscribe {
    return this.#pastes.add(listener);
  }

  /** Part of the text, without building the whole of it. */
  slice(from: number, to: number): string {
    return this.#view.state.sliceDoc(from, to);
  }

  /** Called after every change to the text. */
  onTextChange(listener: () => void): Unsubscribe {
    return this.#textChanges.add(listener);
  }

  // --- Invisible characters (decision D-043) ------------------------

  /**
   * The invisible characters the file holds: how many of each, and the ones
   * that can mislead a reader. They are hidden unless `showInvisibles` is
   * on, so an app says that they are there. Reads the whole text.
   */
  invisibleSummary(): InvisibleSummary {
    return summarizeInvisible(this.#view.state.doc);
  }

  /** What the character at a position is, if it is an invisible one. */
  invisibleAt(position: number): InvisibleAt | undefined {
    return invisibleAt(this.#view.state, position);
  }

  /**
   * The next invisible character at or after `from`, going round to the
   * start of the text; of the given kinds, or of any. Undefined if there is none.
   */
  nextInvisible(from: number, ids?: readonly InvisibleId[]): number | undefined {
    const doc = this.#view.state.doc;
    const keep = (character: InvisibleCharacter): boolean => !ids || ids.includes(character.id);
    const start = Math.max(0, Math.min(from, doc.length));
    const [after] = invisiblePositions(doc, start, doc.length, keep, 1);
    return after ?? invisiblePositions(doc, 0, start, keep, 1)[0];
  }

  /**
   * Removes invisible characters: of the given kinds or of every kind, in
   * [from, to) or in the whole text. One undo step. Only ever called because
   * the user asked. Returns how many were removed.
   */
  removeInvisibles(
    options: {
      readonly ids?: readonly InvisibleId[];
      readonly from?: number;
      readonly to?: number;
    } = {},
  ): number {
    const doc = this.#view.state.doc;
    const from = Math.max(0, options.from ?? 0);
    const to = Math.min(doc.length, options.to ?? doc.length);
    const positions = invisiblePositions(
      doc,
      from,
      to,
      (character) => !options.ids || options.ids.includes(character.id),
    );
    if (positions.length === 0) return 0;
    this.#view.dispatch({
      changes: positions.map((position) => ({ from: position, to: position + 1 })),
      userEvent: 'delete',
    });
    return positions.length;
  }

  /**
   * Called when the pointer comes to rest on the marker of an invisible
   * character, with what it is and where it is drawn; and with undefined
   * when the pointer leaves it.
   */
  onInvisiblePointed(
    listener: (pointed: (InvisibleAt & { readonly rect: ScreenRect }) | undefined) => void,
  ): Unsubscribe {
    return this.#invisiblePointed.add(listener);
  }

  /** Called when another program changes or deletes the open file. */
  onOutsideChange(listener: (change: OutsideChange) => void): Unsubscribe {
    return this.#outside.add(listener);
  }

  // --- Display: direction mode, theme, fonts, direction marks ---------------

  /** Auto, Left or Right (decision D-022). Display only. */
  get directionMode(): DirectionMode {
    return this.#directionMode;
  }

  /** Switches the mode. The file is not reloaded and not changed. */
  setDirectionMode(mode: DirectionMode): void {
    if (mode === this.#directionMode) return;
    this.#directionMode = mode;
    this.#view.dispatch({ effects: this.#mode.reconfigure(directionModeSetting(mode)) });
    this.#status.emit(this.status);
    this.#previewChanges.emit();
  }

  /** The theme on screen now. An app colours its window from the same object. */
  get theme(): EditorTheme {
    return this.#currentTheme;
  }

  get themeChoice(): ThemeChoice {
    return this.#themeChoice;
  }

  /** Picks a theme family, in a fixed scheme or following the system. */
  setTheme(choice: ThemeChoice): void {
    this.#themeChoice = choice;
    this.#applyTheme();
  }

  /** Called when the theme on screen changes, by choice or because the system changed. */
  onThemeChange(listener: (theme: EditorTheme) => void): Unsubscribe {
    return this.#themeChanges.add(listener);
  }

  get fonts(): EditorFonts {
    return this.#fontChoice;
  }

  /** Changes the Arabic font, the Latin font and their sizes. */
  setFonts(fonts: EditorFonts): void {
    this.#fontChoice = fonts;
    const style = fontStyle(fonts, this.#id);
    this.#fontFaces.textContent = style.css;
    this.#view.dispatch({ effects: this.#fonts.reconfigure(fontLook(style)) });
    this.#loadFonts();
  }

  /**
   * Resolves when the font files of the current fonts are loaded and the
   * text has been measured with them. Until then positions on screen can be
   * those of a fallback font.
   */
  get fontsReady(): Promise<void> {
    return this.#fontsReady;
  }

  /** What decides the side of a line in Auto mode (decision D-059). */
  get sideRule(): SideRule {
    return this.#sideRule;
  }

  setSideRule(rule: SideRule): void {
    if (rule === this.#sideRule) return;
    this.#sideRule = rule;
    this.#view.dispatch({ effects: this.#side.reconfigure(sideRule.of(rule)) });
    this.#previewChanges.emit();
  }

  /** Whether the invisible characters in the file are shown as markers (decisions D-016, D-043). */
  get showInvisibles(): boolean {
    return this.#showInvisibles;
  }

  setShowInvisibles(show: boolean): void {
    if (show === this.#showInvisibles) return;
    this.#showInvisibles = show;
    this.#redrawInvisibles();
  }

  /** How a shown invisible character is drawn: its short name, or a sign. */
  get invisibleStyle(): InvisibleStyle {
    return this.#invisibleStyle;
  }

  setInvisibleStyle(style: InvisibleStyle): void {
    if (style === this.#invisibleStyle) return;
    this.#invisibleStyle = style;
    this.#redrawInvisibles();
  }

  #redrawInvisibles(): void {
    this.#view.dispatch({
      effects: this.#special.reconfigure(
        invisibleMarkers(this.#showInvisibles, this.#invisibleStyle),
      ),
    });
  }

  /** The height of a line as a multiple of the font size. */
  get lineHeight(): number {
    return this.#lineHeight;
  }

  setLineHeight(lineHeight: number): void {
    if (lineHeight === this.#lineHeight || !(lineHeight > 0)) return;
    this.#lineHeight = lineHeight;
    this.#view.dispatch({ effects: this.#lineHeightLook.reconfigure(lineLook(lineHeight)) });
    this.#view.requestMeasure();
  }

  /** Whether lines longer than the window wrap. Display only, like every look. */
  get wrapLines(): boolean {
    return this.#wrapLines;
  }

  setWrapLines(wrap: boolean): void {
    if (wrap === this.#wrapLines) return;
    this.#wrapLines = wrap;
    this.#view.dispatch({
      effects: this.#wrapping.reconfigure(wrap ? EditorView.lineWrapping : []),
    });
  }

  /** Whether typing an opening bracket or quote in the structure adds its partner (decision D-033). */
  get pairBrackets(): boolean {
    return this.#pairBrackets;
  }

  setPairBrackets(pair: boolean): void {
    if (pair === this.#pairBrackets) return;
    this.#pairBrackets = pair;
    this.#view.dispatch({ effects: this.#pairing.reconfigure(pairingEnabled.of(pair)) });
  }

  /** Which digits typing gives: the keyboard's own, Western, or Arabic-Indic (decision D-055). */
  get typedDigits(): TypedDigits {
    return this.#typedDigits;
  }

  setTypedDigits(digits: TypedDigits): void {
    if (digits === this.#typedDigits) return;
    this.#typedDigits = digits;
    this.#view.dispatch({ effects: this.#digits.reconfigure(typedDigitsWanted.of(digits)) });
  }

  /** Which language typing gives: by the caret, Arabic, or English (decision D-060). */
  get typingLanguage(): TypingLanguage {
    return this.#typingLanguage;
  }

  setTypingLanguage(language: TypingLanguage): void {
    if (language === this.#typingLanguage) return;
    this.#typingLanguage = language;
    this.#view.dispatch({ effects: this.#typing.reconfigure(typingLanguage.of(language)) });
  }

  /**
   * The language the next typed letter will be in, as far as it is known:
   * the typing switch, the word at the caret, or else the system's keyboard
   * (D-060). Undefined while nothing of this is known.
   */
  get typedLanguage(): KeyLanguage | undefined {
    return typedLanguage(this.#view);
  }

  /** Tells the editor the language of the system's keyboard, when the host knows it. */
  setKeyboardLanguage(language: KeyLanguage): void {
    this.#view.dispatch({ effects: keyboardSeen.of(language) });
  }

  /** Whether the caret carries its direction flag (decision D-034). */
  get caretFlag(): boolean {
    return this.#caretFlag;
  }

  setCaretFlag(show: boolean): void {
    if (show === this.#caretFlag) return;
    this.#caretFlag = show;
    this.#view.dispatch({ effects: this.#flag.reconfigure(caretFlagShown.of(show)) });
  }

  /**
   * The Fields view (decision D-069): the values of a JSON, YAML or XML file
   * are boxes, and typing is taken inside a box only. Display and keyboard
   * only: the file is not changed by it. In a format without fields the
   * choice is kept and does nothing.
   */
  get fieldsView(): boolean {
    return this.#fieldsView;
  }

  setFieldsView(show: boolean): void {
    if (show === this.#fieldsView) return;
    this.#fieldsView = show;
    this.#view.dispatch({ effects: this.#fields.reconfigure(fieldsView.of(show)) });
    // Every line has another height now.
    this.#view.requestMeasure();
  }

  /** Whether the format of this document has a Fields view. */
  get hasFields(): boolean {
    return this.#formatModule.fields !== undefined;
  }

  /** The fields of the whole document, in order (parses it fully if needed). */
  fields(): { from: number; to: number }[] {
    const state = this.#view.state;
    return fieldsIn(state, this.#formatModule, 0, state.doc.length, 5000).map((field) => ({
      from: field.from,
      to: field.to,
    }));
  }

  /** Called when something was typed outside every field in the Fields view, and so not written. */
  onFieldsRefused(listener: () => void): Unsubscribe {
    return this.#fieldsRefused.add(listener);
  }

  /** The name a screen reader gives the text area. */
  setLabel(label: string): void {
    if (label === this.#label) return;
    this.#label = label;
    this.#view.dispatch({ effects: this.#labelled.reconfigure(this.#labelAttribute()) });
  }

  // --- History ---------------------------------------------------------------

  /** Takes back the last change. False when there is nothing to take back. */
  undo(): boolean {
    return undo(this.#view);
  }

  /** Does again what undo took back. */
  redo(): boolean {
    return redo(this.#view);
  }

  // --- Selection -----------------------------------------------------------

  /** The main selection, as offsets into `text`. */
  get selection(): EditorSelectionRange {
    const { anchor, head } = this.#view.state.selection.main;
    return { anchor, head };
  }

  /**
   * Every piece of the selection, in the order of the text. A selection is
   * what lies between two places on screen, which in a line of two
   * directions can be several pieces of the text (decision D-053).
   */
  get selectedPieces(): { from: number; to: number }[] {
    return selectedPieces(this.#view.state);
  }

  /** The selected text: its pieces one after the other, as a copy would take them. */
  get selectedText(): string {
    const state = this.#view.state;
    return selectedPieces(state)
      .map((piece) => state.sliceDoc(piece.from, piece.to))
      .join('');
  }

  select(anchor: number, head: number = anchor): void {
    // A place from a list that is a moment old can lie past a shortened text.
    const length = this.#view.state.doc.length;
    const clamp = (pos: number) => Math.max(0, Math.min(pos, length));
    this.#view.dispatch({
      selection: EditorSelection.single(clamp(anchor), clamp(head)),
      scrollIntoView: true,
    });
  }

  /**
   * Replaces stretches of the text, all in one edit that one undo takes back
   * (replace all, cleaning pasted text, a fix offered for a warning). The
   * ranges are offsets into the current text and must not overlap.
   */
  replaceRanges(changes: readonly { from: number; to: number; insert: string }[]): void {
    if (changes.length === 0) return;
    const sorted = [...changes].sort((a, b) => a.from - b.from);
    this.#view.dispatch({
      changes: sorted,
      annotations: isolateHistory.of('full'),
      userEvent: 'input.replace',
      scrollIntoView: true,
    });
  }

  /** Replaces the selection with text, as typing would. */
  insert(text: string): void {
    this.#view.dispatch(this.#view.state.replaceSelection(text), {
      scrollIntoView: true,
      userEvent: 'input',
    });
  }

  focus(): void {
    this.#view.focus();
  }

  // --- The clipboard, for a menu (decision D-101) ---------------------------

  /**
   * Copies or cuts as the keyboard does: the browser is asked to, and the
   * editor answers its event as it answers Ctrl+C and Ctrl+X, so the text on
   * the clipboard is the same (decision D-030). False when the browser refuses.
   */
  #clipboardCommand(command: 'copy' | 'cut'): boolean {
    this.#view.focus();
    const page = this.#view.dom.ownerDocument;
    // With nothing selected a browser asks only if the event before it is
    // taken; the editor then copies or cuts the line of the caret.
    const allow = (event: Event): void => event.preventDefault();
    page.addEventListener(`before${command}`, allow, true);
    try {
      return page.execCommand(command);
    } catch {
      return false;
    } finally {
      page.removeEventListener(`before${command}`, allow, true);
    }
  }

  /** Copies the selection as Ctrl+C does. */
  copy(): boolean {
    return this.#clipboardCommand('copy');
  }

  /** Cuts the selection as Ctrl+X does. */
  cut(): boolean {
    return this.#clipboardCommand('cut');
  }

  /**
   * Pastes a text at the selection as Ctrl+V does: the editor is handed the
   * paste, so whoever listens for pastes hears of this one too.
   */
  paste(text: string): void {
    this.#view.focus();
    const data = new DataTransfer();
    data.setData('text/plain', text);
    this.#view.contentDOM.dispatchEvent(
      new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }),
    );
  }

  /** Selects the whole text, as Ctrl+A does. */
  selectAll(): void {
    selectAll(this.#view);
    this.#view.focus();
  }

  /** Highlights these ranges (search matches); an empty list clears them. */
  setMarks(ranges: readonly MarkRange[]): void {
    this.#view.dispatch({ effects: setMarks.of(ranges) });
  }

  // --- Folding (decision D-047) --------------------------------------

  /**
   * Collapses what the caret's line opens (what is between its brackets or
   * tags, under its key or its heading). On screen only. False when the line
   * opens nothing.
   */
  fold(): boolean {
    return foldHere(this.#view);
  }

  /** Opens what is collapsed on the caret's line. */
  unfold(): boolean {
    return unfoldHere(this.#view);
  }

  /** Collapses everything that can be collapsed, outermost first. */
  foldAll(): boolean {
    return foldEverything(this.#view);
  }

  unfoldAll(): boolean {
    return unfoldEverything(this.#view);
  }

  /** The stretches of the text that are collapsed now. */
  get folded(): { from: number; to: number }[] {
    return collapsed(this.#view.state);
  }

  // --- The Markdown preview (decision D-044) ------------------------

  /**
   * What a preview of the document shows, as plain data: blocks with their
   * side, and every piece with its place in the source. Undefined when the
   * format has no preview (only Markdown has one). `complete` is false while
   * a large file has not been read to its end yet; the blocks then stop where
   * the reading stopped, and `onPreviewChange` tells when there is more.
   * Waits at most `wait` milliseconds for the reading. Without `partial`,
   * an unfinished reading gives no blocks (for a caller that only wants the
   * whole and asks again).
   */
  preview(wait = 20, partial = true): { blocks: PreviewElement[]; complete: boolean } | undefined {
    if (this.#formatModule.id !== 'markdown') return undefined;
    const state = this.#view.state;
    const length = state.doc.length;
    const tree = ensureSyntaxTree(state, length, Math.max(1, wait)) ?? syntaxTree(state);
    const complete = syntaxTreeAvailable(state, length);
    if (!complete && !partial) return { blocks: [], complete };
    const blocks = markdownPreview(
      tree,
      this.text,
      {
        mode: this.#directionMode,
        sideRule: this.#sideRule,
      },
      complete ? length : Math.min(length, tree.length),
    );
    return { blocks, complete };
  }

  /**
   * Called when the preview may differ: the text changed, more of a large
   * file was read, or the direction mode, the list option or the format changed.
   */
  onPreviewChange(listener: () => void): Unsubscribe {
    return this.#previewChanges.add(listener);
  }

  /** Called when the text is scrolled. */
  onScroll(listener: () => void): Unsubscribe {
    return this.#scrolls.add(listener);
  }

  /**
   * How far the text is scrolled: the position at the top of what is visible
   * (with a fraction for a line that is partly out of sight), and whether the
   * start or the end of the text is in view. In pixels, measured as
   * `heightAt` measures: the height at the top of what is visible, that
   * height once scrolled to the end, and the height of what is visible.
   */
  get scrollState(): {
    position: number;
    atStart: boolean;
    atEnd: boolean;
    top: number;
    end: number;
    visible: number;
  } {
    const view = this.#view;
    const scroller = view.scrollDOM;
    const top = scroller.getBoundingClientRect().top - view.documentTop;
    const left = Math.max(0, scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop);
    return {
      position: this.positionAtHeight(top),
      atStart: scroller.scrollTop <= 1,
      atEnd: left <= 1,
      top,
      end: top + left,
      visible: scroller.clientHeight,
    };
  }

  /**
   * How far down the text a position is drawn, in pixels from the top of the
   * text. A line that wraps shares its height among its characters, so a
   * fraction of a position is a fraction of the way down its line.
   */
  heightAt(position: number): number {
    const view = this.#view;
    const at = Math.min(view.state.doc.length, Math.max(0, position));
    const block = view.lineBlockAt(Math.floor(at));
    const part = block.length > 0 ? Math.min(1, (at - block.from) / block.length) : 0;
    return block.top + part * block.height;
  }

  /** The position drawn at a height (`heightAt` the other way), with a fraction inside its line. */
  positionAtHeight(height: number): number {
    const block = this.#view.lineBlockAtHeight(Math.max(0, height));
    const part =
      block.height > 0 ? Math.min(1, Math.max(0, (height - block.top) / block.height)) : 0;
    return block.from + part * block.length;
  }

  /** Scrolls so that a height, as `heightAt` measures it, is at the top of what is visible. */
  scrollToHeight(height: number): void {
    const view = this.#view;
    const scroller = view.scrollDOM;
    const top = scroller.getBoundingClientRect().top - view.documentTop;
    scroller.scrollTop += height - top;
  }

  /** Scrolls so that a position (a fraction moves inside its line) is at the top of what is visible. */
  scrollToPosition(position: number): void {
    this.scrollToHeight(this.heightAt(position));
  }

  // --- Inspection (for tests and the host) ---------------------------------

  /** Line and column of a text position, both counted from 1. The column counts UTF-16 units. */
  position(offset: number): TextPosition {
    const line = this.#view.state.doc.lineAt(offset);
    return { line: line.number, column: offset - line.from + 1 };
  }

  /**
   * Where a position is drawn. `side` picks the character before (-1) or
   * after (1) the position, which matters where two directions meet. Null
   * when the position is not rendered (scrolled far away).
   */
  coordsAt(position: number, side: -1 | 1 = 1): ScreenRect | null {
    const rect = coordsOf(this.#view, position, side);
    return rect && { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom };
  }

  /**
   * Where the caret is drawn right now. At a boundary between two directions
   * one text position has two possible places on screen; this is the one in use.
   */
  caretRect(): ScreenRect | null {
    const { head, assoc } = this.#view.state.selection.main;
    const rect = coordsOf(this.#view, head, assoc < 0 ? -1 : 1);
    return rect && { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom };
  }

  /** The text position at a point on screen, or null outside the text. */
  positionAt(x: number, y: number): number | null {
    return this.#view.posAtCoords({ x, y });
  }

  /**
   * Writes the reading order of the text the caret is in into the file, as a
   * direction mark before its first character: a right-to-left mark (U+200F)
   * or a left-to-right mark (U+200E). `order` asks for one of the two;
   * without it the mark says the order the text is shown in now.
   *
   * Rasf shows a text in its right order without any mark, but a text file
   * carries no direction, and a program that goes by the first letter shows
   * an Arabic sentence that starts with a Latin word from the left. The mark
   * is the standard way to tell such a program (decision D-056).
   *
   * Only ever called because the user asked. One undo step. Returns the mark
   * and whether it was written (false: the text already starts with it), or
   * undefined when the caret is not in a text.
   */
  writeDirection(order?: 'ltr' | 'rtl'): { mark: 'RLM' | 'LRM'; written: boolean } | undefined {
    const format = this.#formatModule;
    const state = this.#view.state;
    const head = state.selection.main.head;
    const line = state.doc.lineAt(head);
    const tree = format.parser ? ensureSyntaxTree(state, line.to, 1000) : null;
    if (format.parser && !tree) return undefined;
    const text: TextLike = {
      length: state.doc.length,
      slice: (from, to) => state.sliceDoc(from, to),
      lineAt: (position) => state.doc.lineAt(position),
    };
    const region = findRegions(
      format,
      tree ?? undefined,
      text,
      line.from,
      line.to,
      this.#directionMode,
    ).find((r) => r.kind === 'content' && r.from <= head && head <= r.to);
    if (!region) return undefined;
    const rtl = (order ?? region.direction) === 'rtl';
    const mark = rtl ? RLM : LRM;
    const first = state.sliceDoc(region.from, region.from + 1);
    const written = first !== mark;
    if (written) {
      // A mark that is there already and says something else is replaced.
      const replaced = first === RLM || first === LRM || first === ALM ? 1 : 0;
      this.#view.dispatch({
        changes: { from: region.from, to: region.from + replaced, insert: mark },
        userEvent: 'input',
      });
    }
    return { mark: rtl ? 'RLM' : 'LRM', written };
  }

  /**
   * The selection as text for a program that takes the direction of each line
   * from its first letter: the same text, with a direction mark before each
   * line such a program would lay out in another order than Rasf does
   * (decision D-100). With nothing selected, the line of the caret.
   *
   * Nothing is written to the file; the caller puts the text on the clipboard.
   */
  copyWithDirection(): DirectedCopy {
    return copyWithDirection(this.#view.state, this.#formatModule);
  }

  /** The direction regions of the whole document in the current mode (parses it fully if needed). */
  regions(): Region[] {
    const format = this.#formatModule;
    const state = this.#view.state;
    const tree = format.parser ? ensureSyntaxTree(state, state.doc.length, 5000) : null;
    if (format.parser && !tree) return [];
    const text = this.text;
    return findRegions(format, tree ?? undefined, text, 0, text.length, this.#directionMode);
  }

  /** The blocks of the whole document and their line direction, in the current mode. */
  blocks(): Block[] {
    const format = this.#formatModule;
    const state = this.#view.state;
    const tree = format.parser ? ensureSyntaxTree(state, state.doc.length, 5000) : null;
    const text = this.text;
    return findBlocks(
      format,
      tree ?? undefined,
      text,
      0,
      text.length,
      this.#directionMode,
      this.#sideRule,
    );
  }

  destroy(): void {
    clearTimeout(this.#flagTimer);
    for (const stop of this.#subscriptions) stop();
    this.#stopWatching?.();
    this.#view.destroy();
    this.#fontFaces.remove();
    this.#formatModule.release?.();
  }

  // --- Internals -----------------------------------------------------------

  #show(decoded: DecodedFile, fileName: string): void {
    const { text, profile } = decoded;
    this.#fileName = fileName;
    this.#decodeFallback = decoded.fallback;
    const previous = this.#formatModule;
    this.#formatModule = formatForFileName(fileName);
    const state = this.#createState(text, profile, this.#formatModule);
    this.#savedDoc = state.doc;
    this.#savedProfile = profile;
    this.#view.setState(state);
    // The old document is gone from the editor; its parser must not keep it.
    if (previous !== this.#formatModule) previous.release?.();
    this.#setUnsaved(false, true);
    this.#textChanges.emit();
    this.#previewChanges.emit();
    this.#caretChanges.emit(this.position(this.selection.head));
    // The old document's flags point at text that is gone.
    if (this.#flags.length > 0) {
      this.#flags = [];
      this.#flagChanges.emit(this.#flags);
    }
    this.#scheduleFlags(0);
  }

  /** The document has a new name; its format follows the name. */
  #rename(fileName: string): void {
    this.#fileName = fileName;
    this.#applyFormat(formatForFileName(fileName));
  }

  #applyFormat(format: FormatModule): void {
    if (format === this.#formatModule) return;
    const previous = this.#formatModule;
    this.#formatModule = format;
    this.#view.dispatch({ effects: this.#format.reconfigure(formatSupport(format)) });
    previous.release?.();
    this.#scheduleFlags(0);
    this.#status.emit(this.status);
    this.#previewChanges.emit();
  }

  #notePaste(tr: Transaction): void {
    let from = Infinity;
    let to = -1;
    let startA = Infinity;
    tr.changes.iterChangedRanges((fromA, _toA, fromB, toB) => {
      from = Math.min(from, fromB);
      to = Math.max(to, toB);
      startA = Math.min(startA, fromA);
    });
    if (to <= from) return;
    const context = pasteContext(tr.startState, startA, this.#formatModule.id);
    this.#pastes.emit({
      from,
      to,
      text: tr.state.sliceDoc(from, to),
      ...(context ? { context } : {}),
    });
  }

  #changeProfile(profile: FileProfile): void {
    if (profile === this.profile) return;
    this.#view.dispatch({
      effects: setProfile.of(profile),
      annotations: isolateHistory.of('full'),
    });
  }

  #isUnsaved(state: EditorState): boolean {
    return (
      !state.doc.eq(this.#savedDoc) || !sameProfile(state.field(profileField), this.#savedProfile)
    );
  }

  /**
   * The flags of the document. With `whole`, parses all of it if needed.
   * Without, checks only what the background parser has read (CodeMirror
   * parses a large file a little ahead of the screen, not to its end), up
   * to the last complete line, so a flag is never found in a cut-off node.
   */
  #computeFlags(whole: boolean): Flag[] {
    const format = this.#formatModule;
    const state = this.#view.state;
    const flags: Flag[] = [];
    if (format.id === 'xml') {
      const encoding = state.field(profileField).encoding;
      const issue = checkXmlEncoding(state.sliceDoc(0, 512), encoding);
      if (issue) flags.push(xmlEncodingFlag(issue, encoding, state.doc.length));
    }
    if (format.check) {
      const tree = !format.parser
        ? null
        : whole
          ? ensureSyntaxTree(state, state.doc.length, 2000)
          : syntaxTree(state);
      if (!format.parser || tree) {
        const doc = state.doc;
        const read = tree && tree.length < doc.length ? doc.lineAt(tree.length).from : doc.length;
        const text: TextLike = {
          length: read,
          slice: (from, to) => doc.sliceString(from, to),
          lineAt: (position) => doc.lineAt(position),
        };
        flags.push(...format.check(tree ?? undefined, text));
      }
    }
    return flags.slice(0, FLAG_LIMIT);
  }

  /**
   * Works the flags out after a pause: 0.3 s, plus 0.1 s per megabyte (at
   * most 2 s more), because a check reads all the text the parser has read
   * (about 85 ms for 10 MB of JSON on a fast machine). Never parses on the
   * spot; when the parser reads further (the user scrolls), it runs again.
   */
  #scheduleFlags(
    delay = 300 + Math.min(2000, Math.floor(this.#view.state.doc.length / 10_000)),
  ): void {
    if (this.#flagChanges.size === 0) return;
    clearTimeout(this.#flagTimer);
    this.#flagTimer = setTimeout(() => {
      const flags = this.#computeFlags(false);
      if (sameFlags(flags, this.#flags)) return;
      this.#flags = flags;
      this.#view.dispatch({ effects: setDiagnostics.of(flags) });
      this.#flagChanges.emit(flags);
    }, delay);
  }

  /**
   * Loads every declared font file now instead of when its first letter is
   * drawn, then has the text measured again: a font that arrives after the
   * first drawing changes every width.
   */
  #loadFonts(): void {
    const fontSet = this.#fontFaces.ownerDocument.fonts as FontFaceSet | undefined;
    if (!fontSet) return;
    const choice = this.#fontChoice;
    const style = fontStyle(choice, this.#id);
    this.#fontsReady = Promise.allSettled(
      style.faces.map((face) => fontSet.load(face.font, face.text)),
    ).then(() => {
      if (choice !== this.#fontChoice) return;
      // A new styling object makes CodeMirror measure the text again.
      this.#view.dispatch({ effects: this.#fonts.reconfigure(fontLook(style)) });
      this.#view.requestMeasure();
    });
  }

  /**
   * The user's own colours for kinds of token sit on the editor as style
   * properties; the theme's rules fall back to its own colours without them.
   */
  #applyTokenColours(): void {
    const own = tokenColours(this.#themeChoice, this.#host.getTheme());
    for (const role of TOKEN_ROLES) {
      const colour = own[role];
      if (colour) this.#view.dom.style.setProperty(tokenProperty(role), colour);
      else this.#view.dom.style.removeProperty(tokenProperty(role));
    }
  }

  #applyTheme(): void {
    const theme = resolveTheme(this.#themeChoice, this.#host.getTheme());
    this.#applyTokenColours();
    if (theme === this.#currentTheme) return;
    this.#currentTheme = theme;
    this.#view.dispatch({ effects: this.#theme.reconfigure(themeLook(theme)) });
    this.#themeChanges.emit(theme);
  }

  #createState(text: string, profile: FileProfile, format: FormatModule): EditorState {
    const extensions: Extension[] = [
      profileState(profile),
      clipboard,
      diagnostics,
      this.#notes.of(this.#flagNotes()),
      marksField,
      lineNumbers(),
      // The arrows that collapse and open, between the numbers and the text.
      folding,
      history(),
      drawSelection(),
      caretLineMarks,
      this.#wrapping.of(this.#wrapLines ? EditorView.lineWrapping : []),
      this.#pairing.of(pairingEnabled.of(this.#pairBrackets)),
      this.#digits.of(typedDigitsWanted.of(this.#typedDigits)),
      this.#typing.of(typingLanguage.of(this.#typingLanguage)),
      typing,
      this.#flag.of(caretFlagShown.of(this.#caretFlag)),
      this.#fields.of(fieldsView.of(this.#fieldsView)),
      fieldsRefused.of(() => {
        // After the key is done with: a listener may show something.
        queueMicrotask(() => this.#fieldsRefused.emit());
      }),
      // Before the caret's keys: Shift with them selects what is between
      // two places on screen.
      sweepSelection,
      // Before the default keys: arrows, Home and End have our own rules.
      caret({
        onDirectionKeys: (mode) => this.setDirectionMode(mode),
        baseDirection: () => (this.#directionMode === 'right' ? 'rtl' : 'ltr'),
      }),
      // Redo is Ctrl+Y on Windows and Cmd+Shift+Z on macOS; both work everywhere.
      // Tab indents; Escape and then Tab moves the focus out (CodeMirror's own rule).
      keymap.of([
        { key: 'Mod-Shift-z', run: redo, preventDefault: true },
        { key: 'Mod-y', run: redo, preventDefault: true },
        indentWithTab,
        ...defaultKeymap,
        ...historyKeymap,
      ]),
      EditorView.contentAttributes.of({
        spellcheck: 'false',
        autocorrect: 'off',
        autocapitalize: 'off',
      }),
      this.#labelled.of(this.#labelAttribute()),
      // The mode sets the direction the editor starts from; regions and
      // lines then set their own. The page around the editor has no say.
      this.#mode.of(directionModeSetting(this.#directionMode)),
      this.#side.of(sideRule.of(this.#sideRule)),
      this.#special.of(invisibleMarkers(this.#showInvisibles, this.#invisibleStyle)),
      EditorView.domEventHandlers({
        mouseover: (event, view) => {
          const marker = (event.target as Element | null)?.closest?.(`.${MARKER_CLASS}`);
          if (!marker) return false;
          const found = invisibleAt(view.state, view.posAtDOM(marker));
          if (!found) return false;
          const box = marker.getBoundingClientRect();
          this.#invisiblePointed.emit({
            ...found,
            rect: { left: box.left, right: box.right, top: box.top, bottom: box.bottom },
          });
          return false;
        },
        mouseout: (event) => {
          const marker = (event.target as Element | null)?.closest?.(`.${MARKER_CLASS}`);
          if (marker && !marker.contains(event.relatedTarget as Node | null)) {
            this.#invisiblePointed.emit(undefined);
          }
          return false;
        },
      }),
      this.#format.of(formatSupport(format)),
      baseLook,
      this.#lineHeightLook.of(lineLook(this.#lineHeight)),
      this.#fonts.of(fontLook(fontStyle(this.#fontChoice, this.#id))),
      this.#theme.of(themeLook(this.#currentTheme)),
      EditorView.updateListener.of((update) => {
        const profileChanged =
          update.startState.field(profileField) !== update.state.field(profileField);
        // The background parser has read further: more text to check.
        const read = syntaxTree(update.startState) !== syntaxTree(update.state);
        if (read) this.#scheduleFlags();
        if (update.docChanged) this.#textChanges.emit();
        if (update.docChanged || read) this.#previewChanges.emit();
        for (const tr of update.transactions) {
          if (tr.isUserEvent('input.paste')) this.#notePaste(tr);
        }
        if (update.docChanged || update.selectionSet) {
          this.#caretChanges.emit(this.position(update.state.selection.main.head));
        }
        if (!update.docChanged && !profileChanged) return;
        this.#setUnsaved(this.#isUnsaved(update.state), profileChanged);
        this.#scheduleFlags();
      }),
    ];
    return EditorState.create({ doc: text, extensions });
  }

  #labelAttribute(): Extension {
    return this.#label ? EditorView.contentAttributes.of({ 'aria-label': this.#label }) : [];
  }

  #setUnsaved(unsaved: boolean, announce: boolean): void {
    const changed = unsaved !== this.#unsaved;
    this.#unsaved = unsaved;
    if (changed) this.#host.setUnsaved(unsaved);
    if (changed || announce) this.#status.emit(this.status);
  }
}

function sameFlags(a: readonly Flag[], b: readonly Flag[]): boolean {
  return (
    a.length === b.length &&
    a.every((flag, i) => {
      const other = b[i];
      return (
        other !== undefined &&
        other.code === flag.code &&
        other.from === flag.from &&
        other.to === flag.to &&
        other.detail === flag.detail
      );
    })
  );
}

/** The names an XML declaration uses for each encoding. */
const XML_ENCODING_NAMES: Record<Encoding, string> = {
  'utf-8': 'UTF-8',
  'utf-16le': 'UTF-16',
  'utf-16be': 'UTF-16',
  'windows-1256': 'windows-1256',
};

/**
 * The warning for an XML declaration that disagrees with the file's real
 * encoding, with its fix: the right name in the declaration, or a
 * declaration naming it when there is none.
 */
function xmlEncodingFlag(issue: XmlEncodingIssue, encoding: Encoding, length: number): Flag {
  const name = XML_ENCODING_NAMES[encoding];
  if (issue.kind === 'mismatch') {
    return {
      code: 'xml-encoding-mismatch',
      severity: 'warning',
      from: issue.from,
      to: issue.to,
      ...(issue.declared === undefined ? {} : { detail: issue.declared }),
      fix: [{ from: issue.from, to: issue.to, insert: name }],
    };
  }
  // A declaration without an encoding ends with "?>": the encoding goes before it.
  const fix =
    issue.to > 0
      ? { from: issue.to - 2, to: issue.to - 2, insert: ` encoding="${name}"` }
      : { from: 0, to: 0, insert: `<?xml version="1.0" encoding="${name}"?>\n` };
  return {
    code: 'xml-encoding-undeclared',
    severity: 'warning',
    from: 0,
    to: issue.to > 0 ? issue.to : Math.min(1, length),
    fix: [fix],
  };
}

/** A paste, as onPaste reports it. */
export interface PasteInfo {
  /** Where the pasted text now is. */
  readonly from: number;
  readonly to: number;
  readonly text: string;
  /** Inside a JSON string, or in XML text or an attribute value: fitting can help there. */
  readonly context?: PasteContext;
}

/** Where a position is, for fitting pasted text: a JSON string, XML text, an XML attribute value. */
function pasteContext(
  state: EditorState,
  position: number,
  format: string,
): PasteContext | undefined {
  if (format !== 'json' && format !== 'xml') return undefined;
  // At the edge of a node, both sides count: the end of XML text touches its close tag.
  return contextFrom(state, position, format, -1) ?? contextFrom(state, position, format, 1);
}

function contextFrom(
  state: EditorState,
  position: number,
  format: string,
  side: -1 | 1,
): PasteContext | undefined {
  for (
    let node: SyntaxNode | null = syntaxTree(state).resolveInner(position, side);
    node;
    node = node.parent
  ) {
    const inside = position > node.from && position < node.to;
    if (format === 'json' && (node.name === 'String' || node.name === 'PropertyName')) {
      return inside ? 'json-string' : undefined;
    }
    if (format === 'xml') {
      if (node.name === 'AttributeValue') return inside ? 'xml-attribute' : undefined;
      if (node.name === 'OpenTag' || node.name === 'CloseTag' || node.name === 'SelfClosingTag') {
        return undefined;
      }
      if (node.name === 'Comment' || node.name === 'Cdata' || node.name === 'ProcessingInst') {
        return undefined;
      }
      if (node.name === 'Text' || node.name === 'Element') return 'xml-text';
    }
  }
  return undefined;
}
