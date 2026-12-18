// Small public types that belong to no single module. Nothing here may
// import CodeMirror: these types are part of the package's public interface.

/** A stretch of the text to highlight (a search match). */
export interface MarkRange {
  readonly from: number;
  readonly to: number;
}

/** The words written beside a line about something flagged on it (decision D-041). */
export interface FlagNote {
  /** What is wrong, in the interface language. */
  readonly text: string;
  /** The word on the button that fixes it; leave it out when there is no fix to offer. */
  readonly fix?: string;
  /** What the fix does, for the button's tooltip. */
  readonly fixHint?: string;
}

/** What "copy with direction" puts on the clipboard, and how many marks it added (decision D-100). */
export interface DirectedCopy {
  readonly text: string;
  readonly marks: number;
}
