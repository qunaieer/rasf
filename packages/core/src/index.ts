export {
  decodeFile,
  encodeFile,
  newFileProfile,
  profileLineBreaks,
  type DecodedFile,
  type DecodeFallback,
  type DecodeOptions,
  type FileProfile,
} from './file/file.ts';
export {
  BOMS,
  DecodeError,
  ENCODINGS,
  EncodeError,
  decodeBytes,
  detectBom,
  encodeText,
  type Encoding,
} from './file/encoding.ts';
export {
  CR,
  CRLF,
  DEFAULT_LINE_ENDING,
  LF,
  compressLineEndings,
  countLineBreaks,
  expandLineEndings,
  joinLineEndings,
  lineEndingAt,
  spliceLineEndings,
  splitLineEndings,
  type LineEnding,
  type LineEndingRun,
  type LineEndings,
} from './file/line-endings.ts';
export {
  checkXmlEncoding,
  convertEncoding,
  convertLineEndings,
  encodingNameMatches,
  findUnencodable,
  firstInvalidUtf8,
  hasBom,
  lineEndingKind,
  sameProfile,
  type XmlEncodingIssue,
} from './file/checks.ts';
export {
  FLAG_LIMIT,
  westernDigits,
  type Flag,
  type FlagCode,
  type FlagEdit,
  type FlagSeverity,
} from './flags.ts';
export {
  directionOf,
  firstStrongDirection,
  isRtlCodeUnit,
  type Direction,
  type SkipRange,
} from './direction/first-strong.ts';
export {
  DIRECTION_MODES,
  baseDirection,
  type Block,
  type DirectionMode,
  type Region,
  type RegionKind,
  type Span,
} from './direction/model.ts';
export {
  findAddresses,
  findPaths,
  findRanges,
  findSignedNumbers,
  findTags,
  findTokens,
  hasRtl,
  isSignedNumber,
  mergeSpans,
  type RangeSpan,
} from './direction/tokens.ts';
export { contentRegions, findUnits, pairTags, rtlIslands } from './direction/units.ts';
export type { ElementSpan } from './direction/units.ts';
export {
  ORDER_SCAN_LIMIT,
  SIDE_RULES,
  readingOrder,
  sideOf,
  startSide,
  technicalSpans,
  type Side,
  type SideRule,
} from './direction/natural.ts';
export { DIFF_LIMIT, diffLines, type LineChange } from './diff.ts';
export { TYPED_DIGITS, typedDigits, type TypedDigits } from './digits.ts';
export {
  TYPING_LANGUAGES,
  keyText,
  letterLanguage,
  retypedKey,
  aroundLanguage,
  wordLanguage,
  type KeyLanguage,
  type TypingLanguage,
} from './typing.ts';
export {
  SEARCH_LIMIT,
  foldText,
  isArabicDiacritic,
  replacementFor,
  search,
  searchPattern,
  type FoldedText,
  type SearchMatch,
  type SearchOptions,
  type SearchResult,
  type TextRange,
} from './search.ts';
export {
  INVISIBLE_CHARACTERS,
  countInvisible,
  findMisleading,
  invisibleById,
  invisibleOf,
  invisiblePattern,
  joinerInPlace,
  type InvisibleCharacter,
  type InvisibleId,
  type InvisibleKind,
  type Misleading,
  type MisleadingReason,
} from './invisible.ts';
export {
  PASTE_ISSUES,
  cleanPasted,
  escapeJsonString,
  escapeXml,
  findPasteIssues,
  fitPasted,
  needsJsonEscape,
  needsXmlEscape,
  pasteIssueOf,
  tickedByDefault,
  type PasteContext,
  type PasteIssue,
} from './paste.ts';
export { COPY_MARK_LTR, COPY_MARK_RTL, directionMarkFor } from './copy.ts';
