# Design decisions

Decisions agreed for Rasf, with the reason for each. Add new decisions at the end; do not renumber. When a decision changes, mark the old one as superseded and link the new one.

| ID | Decision | Status |
|---|---|---|
| D-001 | Web technologies, TypeScript | Agreed |
| D-002 | CodeMirror 6 as the editing surface | Confirmed by M0 |
| D-003 | CodeMirror holds the open text | Agreed |
| D-004 | Tauri 2 as the desktop shell | Confirmed by M0 |
| D-005 | Desktop app first | Agreed |
| D-006 | Version 1 is smart source mode for four formats | Agreed, extended by D-023 |
| D-007 | Package layout and one-way dependencies | Agreed |
| D-008 | Display never changes the file | Agreed |
| D-009 | MIT license | Agreed |
| D-010 | Minimal tooling | Agreed |
| D-011 | Code signing deferred | Agreed; decided at release by D-078 |
| D-012 | Line endings after an edit | Agreed |
| D-013 | Encoding detection | Agreed |
| D-014 | Lezer parsers in the format modules | Agreed |
| D-015 | Direction rules for regions and lines | Agreed; "the first letter decides" superseded by D-051 |
| D-016 | Direction characters in a file are shown as markers | Agreed, hidden by default; extended by D-043; one command writes a mark, on the user's word (D-056) |
| D-017 | Caret, selection and deletion rules | Agreed, completed by D-034; "a selection is one stretch of the text" superseded by D-053 |
| D-018 | Fixes carried for CodeMirror's direction logic | Agreed |
| D-019 | Browser engines tested in CI | Agreed |
| D-020 | The desktop window loads the web page and adds its host | Agreed |
| D-021 | Windows-first testing during development | Agreed |
| D-022 | Content direction modes: Auto, Left, Right | Agreed; what Left and Right do superseded by D-051 |
| D-023 | Plain text is a version 1 format | Agreed |
| D-024 | Settings in the per-user folder, with a portable mode | Agreed |
| D-025 | Look of the app: modern, quiet, distinctive, chosen from mockups | Agreed |
| D-026 | The design is Paper; eight themes; IBM Plex as the default fonts | Agreed; the list of themes, the default theme, the default Latin font and "structure steps back" superseded by D-045; "one thin strip" superseded by D-054 |
| D-027 | Technical tokens inside content read as typed | Agreed, extended by D-050; ranges changed by D-052, signed numbers by D-057 |
| D-028 | Windows only until the app is complete on Windows | Agreed |
| D-029 | Encoding warnings, explicit conversions and flags | Agreed, flags extended by D-041 |
| D-030 | Clipboard and undo keep the text exactly as stored | Agreed; a selection of several pieces added by D-053; a second kind of copy, with direction marks, by D-100 |
| D-031 | XML: a sentence with tags inside it reads as one sentence | Agreed, extended by D-050; how the tags are drawn changed by D-062 |
| D-032 | Markdown: the dialect, one side per block, an option for list items | Agreed; the option for list items removed, and where markers, code and the front matter stand in Left and Right changed, by D-064 |
| D-033 | Brackets and quotes: matching everywhere, pairing in structure only | Agreed |
| D-034 | The caret stands where typing lands; a flag; Home and End; the Windows direction keys | Agreed; where Home and End put the caret changed by D-058 and D-063, what the flag shows by D-060 |
| D-035 | The window: the strip is the title bar; a small menu and a command box; the status bar; a simple find | Agreed |
| D-036 | Settings: a page with sections; fifteen settings; one JSON text | Agreed; "a page in place of the file" and the theme picker superseded by D-046, and D-046 by D-073 |
| D-037 | Keyboard and accessibility: shortcuts by the place of the key; Tab; names and roles; two promises on contrast | Agreed |
| D-038 | The interface in English and Arabic: one word per thing, numbers as 123, the window mirrored | Agreed |
| D-039 | Files and storage on the desktop: one copy, safe saving, recovery, recent files, portable mode | Agreed, extended by D-066 |
| D-040 | Search that understands Arabic: exact by default, options to fold, replace as one step | Agreed |
| D-041 | Validation: errors from the parser, Arabic warnings with fixes, marks without underline | Agreed; one warning added later |
| D-042 | Pasted text: inserted as received; a quiet offer to clean it or fit it to the format | Agreed |
| D-043 | Invisible characters: one switch, name tags or signs, a list, removal only on request | Agreed |
| D-044 | Markdown preview: drawn from the editor's own parse tree, no HTML from the file, nothing fetched unless asked | Agreed; its look, its sides, its links and its pictures beside the file changed by D-065; its redraw pause and caret bar by D-089; its scrolling together by D-097 |
| D-045 | Five theme families, Rasf the default; a clear colour for every kind of token; colours a user can change; Geist Mono | Agreed; Desert replaced by Diriyah (D-068) |
| D-046 | Settings is a sheet beside the file; theme tiles; a Colours part | Superseded by D-073 (a window in the middle; the colours inside Look); the theme tiles stand |
| D-047 | Folding: collapse what is between brackets and tags, on screen only | Agreed |
| D-048 | The app is named Rasf (رصف); its first name was Jiha (جهة) | Agreed |
| D-049 | The icon of two arrows; the default theme in its colours; where the icon stands alone and where on its ground | Agreed |
| D-050 | Units: islands only where they are needed; tags and paths are units; Arabic names inside a unit are islands | Agreed; an element is one unit, and a tag joins nothing beside it (D-062) |
| D-051 | Reading order comes from the words of a text; the side of a line is separate; Left and Right move lines and never reorder them | Agreed; which Latin words are counted changed by D-061; what Right does in XML by D-062, and in Markdown by D-064 |
| D-052 | A range reads in sentence order; a sign stays left of Arabic-Indic digits; a path with a spaced file name is one unit | Agreed; the line about signs superseded by D-057 |
| D-053 | Selection follows the mouse: what is swept is what is selected, always one joined shape | Agreed |
| D-054 | Two rows on top: the strip with the tools and the switches, and the tabs alone; arrows for crowded tabs | Agreed; the look of the switches changed by D-067 |
| D-055 | A switch for the digits that typing gives: 123, as the keyboard gives them, ١٢٣ | Agreed; its look in the strip changed by D-067 |
| D-056 | A command writes the direction of a text into the file, as a direction mark, on the user's word | Agreed |
| D-057 | In Arabic text the sign of a number is drawn on its right | Agreed |
| D-058 | Home, End and a click beside the text go to the two ends of the line on screen | Agreed; which end Home takes on a moved line changed by D-063 |
| D-059 | A setting for what decides the side of a line in Auto | Agreed |
| D-060 | A switch for the language that typing gives; the flag on the caret shows it | Agreed; its look in the strip changed by D-067; beside a sign or a digit changed by D-072; "the mark in the status bar says what Windows is set to" superseded by D-098; a fourth choice, System, by D-099 |
| D-061 | In the reading order a Latin name is not an English word | Agreed |
| D-062 | An element on one line is one unit, drawn as it is written; a tag is always a unit by itself; XML in Right is moved, not mirrored | Agreed |
| D-063 | Home is the edge on the side a line starts from, End the other edge; pressed again they go on to the whole line | Agreed |
| D-064 | Markdown: the marker of a line follows the side; code and the front matter go to the right in Right; no option for list items; a space at the end of a line stays in its text | Agreed |
| D-065 | Markdown preview: three looks, the side for everything, links that open, pictures beside the file | Agreed |
| D-066 | The desktop window opens with the files of the last session | Agreed; "a file that is no longer there is left out" and the order of reading superseded by D-096 |
| D-067 | The strip's three switches are three groups of the same build, each with its sign; they fold in a narrow window | Agreed; the typing group has a fourth choice by D-099 |
| D-068 | The Diriyah theme (the mud houses of Najd, with their white crowns under the strip) takes the place of Desert | Agreed; the colour of its wall and the size of its crowns changed by D-070 |
| D-069 | The Fields view for JSON, YAML and XML: every value is a box in its place, and typing happens inside a box only | Agreed |
| D-070 | Diriyah: a deeper wall, crowns twice the size, and the texture of mud plaster on the frame | Agreed |
| D-071 | The content-focused mode waits until after version 1; data files keep the Fields view as it is; one Focus tool when it is built | Agreed |
| D-072 | Typing language: beside a sign or a digit between two words of one language, that language is written | Agreed |
| D-073 | Settings is a window in the middle of the app, its sections on the side, with a live example beside the options | Agreed |
| D-074 | Help and About Rasf in the settings window and the menu; the language of the window is asked for at the first start | Agreed |
| D-075 | The app's identifier stays io.github.qunaieer.rasf | Agreed |
| D-076 | Version numbers in one place, test versions 1.0.0-beta.N, and a release made from a tag as a draft that is published by hand | Agreed; the portable zip dropped by D-084 |
| D-077 | New versions: asked once at the first start, looked for at most every three days, offered in a bar over the file; portable copies are only told | Agreed; a look from About is followed under its button (D-090) |
| D-078 | The first releases are not code-signed; free signing (SignPath Foundation) is applied for after the repository is public | Agreed |
| D-079 | While the repository is private, no GitHub Actions run by itself: tests run locally | Agreed; ended by D-083 |
| D-080 | The slogan is «رصفٌ يليق بالعربية» (it was «لترصف السطور رصفاً») | Agreed |
| D-081 | The site: one night page in the colours of the identity | Agreed |
| D-082 | WebKit and Firefox: one place has one answer, and what is accepted | Agreed |
| D-083 | Going public: the source is public from version 1.0.0-beta.1 | Agreed |
| D-084 | Version 1 publishes no portable zip | Superseded by D-091 |
| D-085 | The features of the landing page: one tile each, the comparison first | Agreed |
| D-086 | The site counts visits without cookies, and is published on every change | Agreed |
| D-087 | On macOS too the strip is the title bar | Agreed |
| D-088 | On Linux the interface's Arabic is IBM Plex Sans Arabic | Agreed |
| D-089 | The preview follows typing at once when it can; the caret's bar is faint | Agreed |
| D-090 | A look for a new version from About is followed under its button | Agreed |
| D-091 | The portable zip is published again | Agreed |
| D-092 | A font on this device can be named in Settings | Agreed; chosen from a list by D-094 |
| D-093 | What is new in a version is read inside Rasf | Agreed |
| D-094 | The fonts of the device are a list to choose from | Agreed |
| D-095 | The full guide opens the guide page of the site | Agreed |
| D-096 | The last session opens straight to the file in front; a file not found keeps its tab | Agreed |
| D-097 | The Markdown preview lines up row by row with the source, and the two ends meet | Agreed |
| D-098 | The sign in the status bar shows the language typing gives | Agreed |
| D-099 | A fourth choice for the language typing gives: the system's keyboard | Agreed |
| D-100 | "Copy with direction": a copy that carries a direction mark before each line that needs one | Agreed; also in the menu of the text (D-101) |
| D-101 | A menu of Rasf's own on a right click in the text | Agreed |

## D-001 Web technologies, TypeScript

The editor is built with TypeScript, HTML and CSS.

**Why:** browsers already do Arabic shaping, font fallback and bidirectional layout well, and the same code can run in a desktop app, a browser and a VS Code panel.

## D-002 CodeMirror 6 as the editing surface

The editing surface (drawing text, caret, selection, keyboard and input-method handling, undo, wrapping, scrolling) is CodeMirror 6, used behind our own adapter in `packages/editor`.

**Why:** writing an editing surface is years of browser and operating-system edge cases and is not what makes Rasf different. CodeMirror 6 is MIT licensed, modular, and has bidirectional support designed in: per-line direction, isolated ranges and visual cursor movement.

**Alternatives rejected:** Monaco (large, weak right-to-left support), Ace (older design, line-level direction only), writing our own (effort and stability risk).

**Dependency risk and how it is handled:**
- Versions are pinned; an update is our choice, never forced.
- Dependabot proposes updates and the Arabic regression tests decide whether to accept them.
- Only `packages/editor` imports CodeMirror, so replacing it means rewriting one package.

This supersedes an earlier direction of writing our own editor with no third-party engine.

**Confirmed by M0.** The proof of concept showed per-region direction, shaping and a predictable caret on Chromium, WebKit and Firefox ([poc-results.md](poc-results.md)). One thing changed from the plan above: CodeMirror's direction logic needed fixes, which we carry as a checked patch until they are accepted upstream (D-018).

## D-003 CodeMirror holds the open text

While a file is open, CodeMirror's state is the single in-memory copy of the text. Our code does not keep a second copy.

**Why:** two copies need syncing on every keystroke and two undo histories, which adds bugs for no user benefit.

**What stays ours:** reading bytes into text and writing them back exactly (`core`), direction and validation rules as plain functions over text and positions (`core`, `formats`). None of these use CodeMirror types.

This replaces an earlier requirement that a third-party component must not hold the document model. The rule is now: our logic must not depend on CodeMirror types.

## D-004 Tauri 2 as the desktop shell

The desktop app is a thin Tauri 2 wrapper. Electron is the fallback.

**Why:** small installer, low memory and fast start, because it uses the web engine already on the operating system.

**Risk:** three different web engines (Chromium on Windows, WebKit on macOS and Linux). M0 tests the Arabic fixtures on each. If WebKit fails shaping or caret behaviour, we switch to Electron; the shell is a thin adapter, so the switch is cheap.

**Confirmed by M0.** The window builds and runs on the three systems, installers are under 2 MB and start takes under a second ([m0/desktop-results.md](m0/desktop-results.md)). WebKit passed the automated shaping and caret tests. The hand review of the real window is done on Windows; Linux and macOS follow before release (D-021). Electron stays the fallback if that review fails.

## D-005 Desktop app first

Order of products: desktop app, then web app, then VS Code extension.

**Why:** full file access with no browser limits, and the web demo comes almost free as the test harness.

**How later hosts stay cheap:** the editor talks to its host only through a small host interface (read bytes, write bytes, theme, language). Each product is an adapter implementing that interface.

## D-006 Version 1 is smart source mode for four formats

Version 1 edits the source of JSON, XML, YAML and Markdown, with direction applied per content region. Structured and content-focused modes come after version 1.

**Why:** one mode done well proves the idea; parsers for all four formats already exist, so covering four costs little more than two.

**Extended by D-023:** plain text is also a version 1 format.

## D-007 Package layout and one-way dependencies

```text
packages/core      pure TypeScript: file bytes <-> text, direction rules, Unicode inspection
packages/formats   one module per format
packages/editor    the only package that imports CodeMirror
apps/desktop       the only package that imports Tauri
apps/web           browser demo and test harness
fixtures/          byte-exact test files
```

Dependencies point one way: `core` -> `formats` -> `editor` -> `apps`. CI rejects imports that break this.

A format is a plug-in: a parser plus a table saying which parts are content and which are syntax. Adding a format touches no other package.

**Why:** most Arabic rules can be tested without a browser, and each third-party dependency is confined to one package.

## D-008 Display never changes the file

- Direction, colour and wrapping are applied on screen only.
- No invisible direction characters are ever added automatically; existing ones are preserved and can be inspected.
- Opening and saving a file without edits produces identical bytes, including encoding, byte-order mark and mixed line endings.
- An edit changes only the intended span.

**Why:** files must stay standard and readable by every other tool, and must not create unrelated changes in version control.

## D-009 MIT license

**Why:** simplest permissive license; matches CodeMirror and Tauri.

## D-010 Minimal tooling

npm workspaces, TypeScript in strict mode, Vite, Vitest for logic, Playwright for real-browser tests, GitHub Actions on Windows, macOS and Linux, Dependabot. No UI framework at first. Interface text in English and Arabic from day one, in separate locale files.

**Why:** easy setup for contributors and few moving parts to maintain.

## D-011 Code signing deferred

Early versions may ship unsigned. Signing for Windows and macOS is decided at release time (M4).

**Why:** signing has a yearly cost and is only worth it once there are users.

**Decided at release: D-078.**

## D-012 Line endings after an edit

The file profile records the ending (LF, CRLF or CR) of every line break, so mixed files are written back exactly. When an edit inserts line breaks (Enter, paste):

- Each new line break takes the ending of the line where the edit starts.
- If that line has no ending (it is the last line), it takes the ending of the nearest line above; if there is none, LF.
- Line breaks the edit does not touch keep their ending. The tail of a split or joined line keeps the ending it had.
- New files use LF.

Implemented by `spliceLineEndings` in `packages/core/src/file/line-endings.ts`.

**Why:** an edit changes only the intended span (D-008), and a new line looks like its neighbours.

## D-013 Encoding detection

When the user has not chosen an encoding:

1. A UTF-8, UTF-16 LE or UTF-16 BE byte-order mark decides, if the rest of the file is valid in that encoding.
2. Otherwise, valid UTF-8 is read as UTF-8.
3. Otherwise, the file is read as Windows-1256 (legacy Arabic).

The caller can force an encoding instead; invalid bytes then raise an error. Saving uses the encoding and byte-order mark that were read.

**Why:** every rule is lossless, so any file opens and saves back with identical bytes (D-008), and Windows-1256 is the common legacy encoding for Arabic.

## D-014 Lezer parsers in the format modules

Each format module in `packages/formats` uses the Lezer parser for its format (`@lezer/json`, `@lezer/xml`, `@lezer/yaml`, `@lezer/markdown`) together with a table that maps the parser's node names to content or syntax.

**Why:** Lezer is the parser library CodeMirror uses for colouring. One parse then serves colouring and direction, so the two can never disagree about where content starts. It updates as the user types, copes with broken files, and runs without a browser.

**How it fits the rules:** Lezer is a separate project from CodeMirror (same author, MIT). `formats` still imports no CodeMirror package, and what it gives the editor is plain data: positions and directions. Versions are pinned like every other dependency.

**Alternatives rejected:** independent parsers (every file parsed twice, and two opinions about boundaries); writing our own (far more work, and Markdown and YAML are hard to get right).

## D-015 Direction rules for regions and lines

How the editor decides direction on screen. Full list with examples: [m0/direction-proof.md](m0/direction-proof.md).

- A content region takes the direction of its first strong character (a letter). Digits, punctuation and spaces do not count. No letter: left to right.
- One content node has one direction, even over several lines.
- Quotes, comment markers and indentation stay outside the region.
- An escape, entity, URL or inline code inside content is ignored when choosing the direction. Together with the left-to-right text around it (`C:\\Users`, `&lt;div&gt;`, `\nProject Management`) it forms one left-to-right unit.
- JSON, XML and YAML lines are left to right. In Markdown each top-level block (paragraph, whole list, whole table, quote) takes the direction of its first content. In plain text each line follows its own first strong character.
- The direction is decided once by our own rule and given both to the browser and to CodeMirror, so they cannot disagree.

**Why:** these rules gave correct reading order on all four formats in the proof of concept, and they are simple enough to explain to a user.

**Status:** these rules describe the **Auto** mode, which is the default; D-022 adds the Left and Right modes. Dates, phone numbers and similar tokens inside Arabic text are settled in D-027. XML text mixed with tags, open at the time, is settled in D-031.

**Superseded by D-051:** the order of a text comes from its words, and "one content node has one direction" now means one reading order. What follows is kept as the record of the earlier rule.

**The first letter decides: confirmed.** The scenario pack showed where the rule reads badly: a placeholder or a tag at the start of a value (`{{count}} عناصر`, `%d ملفات`, `<b>تنبيه:</b> …`), and an Arabic sentence that starts with a Latin word (`Windows هو النظام الأكثر استخداماً`). Three rules were compared on the same nine lines drawn by the app: A, as it is; B, placeholders, tags and addresses do not count; C, as B, and a text that starts with a Latin word is right to left when it has more Arabic words than Latin ones. **Decided: A,** the first letter decides, also when it is inside a placeholder or a tag. One rule that never surprises while typing; the Right switch is the remedy for a file that reads badly. B and C were built for the comparison and removed.

## D-016 Direction characters in a file are shown as markers

Invisible direction characters that are already in a file (such as U+200E, U+200F, U+202A to U+202E, U+2066 to U+2069) are shown as visible markers and do not change the layout on screen. They stay in the file untouched and are never added.

**Why:** the reader sees what is really in the file, and the layout follows one rule only (D-015). It also keeps the browser and CodeMirror in agreement, because CodeMirror does not interpret these characters.

**Status:** agreed with one change: **the markers are hidden by default** and can be switched on from the toolbar and the options. Hidden or shown, the characters never change the layout and are never added or removed. Proposed with it: the status bar says when a file contains such characters, so hidden ones are never a surprise.

**Two additions.** A direction mark that stands before every letter of a text decides the order that text reads in (D-051): it is what the writer said. And one command writes such a mark, only when the user asks for it (D-056). Rasf itself still never adds one.

## D-017 Caret, selection and deletion rules

- Left and Right move the caret one character on screen in the arrow's direction.
- Backspace removes what comes before the caret in the text, one diacritic at a time. Delete removes what comes after it; a letter goes together with its diacritics.
- A selection is one continuous stretch of the text, even when it shows as separate pieces on screen. **Superseded by D-053:** on one row a selection is what lies between two places on screen.
- Typed characters are stored in the order typed.

The full table with test ids is [caret.md](caret.md) (the M0 record is [m0/caret-behaviour.md](m0/caret-behaviour.md)). It is the reference for regression tests.

**Why:** this is what Word and browsers do, so it is what users expect, and it is CodeMirror's design, so it needs the least custom code.

Home and End, and which side the caret takes at a boundary, were left open here; they are settled in D-034. The table for arrows is now [caret.md](caret.md).

## D-018 Fixes carried for CodeMirror's direction logic

`scripts/patch-dependencies.mjs` runs after every `npm install` and changes nine small pieces of `@codemirror/view` (version 6.44.2): eight from the proof of concept and a ninth added later (the slash inside a number, as in `3/4` after an Arabic word). They are listed in [m0/caret-behaviour.md](m0/caret-behaviour.md). Without them the caret jumps or gets stuck in ordinary Arabic content: an escape before a Latin word, a dash or emoji, digits in brackets, a line ending in mixed text.

- The script replaces exact text and **fails the install** if that text is not found. A CodeMirror update therefore cannot lose the fixes silently.
- The browser tests in `e2e/arrows.spec.ts` fail without the fixes, on all three engines.
- The patched code carries a marker with the number of the fix set. A copy patched with an older set is reported, with what to do (install the package again), instead of being taken as done.
- The fixes follow the Unicode Bidirectional Algorithm; they are corrections, not Rasf-specific behaviour.

**Why not wait for upstream:** the proof of concept needed a caret that works now. **Risk:** we maintain a patch against a dependency. It is small, checked on every install, and covered by tests.

**To do:** report the problems to the CodeMirror project and remove each fix when a release contains it.

This changes how decision D-002 handles its dependency risk: besides pinning versions, we carry a checked patch.

## D-019 Browser engines tested in CI

Playwright runs in the same CI job as the other checks:

| System | Engines |
|---|---|
| Linux | Chromium, WebKit, Firefox |
| macOS | WebKit (the engine the desktop app uses there) |
| Windows | Chromium (the engine the desktop app uses there) |

**Why:** CI minutes are limited while the repository is private and macOS costs ten times more. All three engines are run locally on Windows before a push.

**Changed by D-028:** until the app is complete on Windows, only the Windows row runs.

## D-020 The desktop window loads the web page and adds its host

The Tauri window shows apps/web's built site unchanged. A small script built from `apps/desktop/src/inject.ts` runs before the page (a Tauri initialization script) and sets `window.rasfHost` to a desktop host; the page uses it instead of the browser host. The same script ties the window title and the close warning to the page.

- The page never imports anything from the desktop app, and no app depends on another app (D-007 stays as it is).
- The Rust side owns the native dialogs and the file system. It reads and writes only files the user picked in its dialogs; the page refers to them by number, never by path. A save writes a temporary file next to the target, then renames it over the target.
- App identifier: `io.github.qunaieer.rasf` (not the project's domain).

**Why:** what ships is exactly what the browser tests check (including the patched CodeMirror, D-018), and the shell stays thin, so a switch to Electron (D-004) would replace one script and the Rust file.

This decision is about how the window is built, not how it looks; the look is D-025.

## D-021 Windows-first testing during development

Until the features are complete, the desktop app is built and reviewed by hand on Windows only. Linux and macOS are built and reviewed at the end, before release.

- **Kept on every push:** the CI workflow, including the browser tests on WebKit (the engine family of macOS and Linux) and Firefox (D-019). They catch engine differences early at no extra effort.
- **Manual only:** the Desktop workflow (Tauri builds, window screenshots and start times on the three systems). It is run by hand once at the end of each milestone, so platform problems surface in batches, and before a release.
- **Moved to M4:** the hand review of the Linux and macOS windows, and judging the macOS screenshots.

**Why:** faster iteration and fewer CI minutes while the repository is private. The main risk, WebKit behaving differently with Arabic caret movement (D-004), stays covered by the automated WebKit tests.

This narrows how M0 check 5 is met: browser engines are tested automatically; the real Tauri window is reviewed by hand on Windows now, and on Linux and macOS before release.

**Changed by D-028:** the "kept on every push" and "once at the end of each milestone" parts no longer apply. Nothing outside Windows is tested until the app is complete on Windows.

## D-022 Content direction modes: Auto, Left, Right

The user chooses how direction is shown, per document, from the toolbar and from the options:

| Mode | What it does |
|---|---|
| **Auto** (default) | The rules of D-015: structure left to right, each content follows its first letter. English reads from the left, Arabic from the right. |
| **Left** | Everything runs left to right, as in an ordinary code editor. |
| **Right** | Everything runs right to left, structure included, as in an ordinary right-to-left text editor. |

- The mode is display only. It is never written into the file (D-008), and switching it leaves the bytes untouched.
- In Right mode, brackets, tags and indentation appear on the right. This is deliberate: Right means the whole line, not only the content.
- The default mode for new documents is a setting (D-036).

**Why:** Auto is right for most files, but a user must always be able to force one direction when a file reads badly, with one click.

**Changed by D-051:** Left and Right move every line to one side and no longer change the order anything reads in. The table above is the first form of the modes.

This replaces four modes sketched earlier (left to right, right to left, automatic, smart): "smart" and "automatic" are one mode, Auto.

## D-023 Plain text is a version 1 format

Plain text (`.txt`, and any file type Rasf does not know) is a supported format in version 1, next to JSON, XML, YAML and Markdown. Each line follows its own first strong character.

**Why:** it already works and is tested, it costs almost nothing, and it is what opens for an unknown file. Extends D-006.

## D-024 Settings in the per-user folder, with a portable mode

- The desktop app keeps its settings in one JSON file in the system's per-user folder: `%APPDATA%` on Windows, `~/Library/Application Support` on macOS, `~/.config` on Linux, each under `io.github.qunaieer.rasf`.
- **Portable mode:** if a settings file sits next to the program, the app uses that one instead and keeps everything it writes in that folder (including the web engine's data folder on Windows). The app can then run from a USB stick and leave nothing behind.
- Settings are read and written by the desktop side through the host interface, not kept in browser storage. They are never written into edited files (D-008).

**Why:** a plain file in the standard place is easy to back up, inspect and reset; portable mode costs little and all three systems can already run the app without installing. Built in M2 (D-036, D-039).

## D-025 Look of the app: modern, quiet, distinctive, chosen from mockups

- The app should look modern and elegant, in the family of VS Code and Cursor, but much simpler: a plain editor, few controls, no crowded menus or tool panels. It should also have a character of its own, not look like a copy.
- The basic layout is agreed: tabs on top, one slim toolbar (open, save, find, the direction switch of D-022, settings), the editor, and a status bar.
- The final design is **chosen from several mockups**, which can be mixed. The mockups are made before any interface is built.
- The options include a theme picker and separate font choices for Arabic and for Latin text, each with its size.

**Why:** choosing from real pictures is faster and safer than describing a look in words.

## D-026 The design is Paper; eight themes; IBM Plex as the default fonts

Chosen from four mockups. The full guide is [design.md](design.md).

- **Design: Paper.** One thin strip on top holds the icon, the tabs, the direction switch in words (Left, Auto, Right), the tools and the window buttons. Fine lines, nothing boxed, one accent colour. A status bar at the bottom. The app's name is not written in the window; its icon sits in the corner (the final icon is D-049).
- **Themes:** all eight from the mockups ship in the theme picker (Paper, Horizon, Signal, Sadu, each light and dark). Paper is the default.
- **Default fonts:** IBM Plex Sans Arabic for Arabic and IBM Plex Mono for Latin text and code, each with its own size setting.
- **Fonts are shipped inside the app,** so it looks the same on every system and loads nothing from the internet: six Arabic and four Latin fonts for the file, and two for the interface, about 0.6 MB together. All are under the SIL Open Font License 1.1, which allows bundling. The list with sizes is in [design.md](design.md).
- **Fields view** (each piece of content shown as a box) is placed first after version 1; D-069 later moved it into version 1.

**Why:** chosen after seeing all four in light and dark. Extends D-025.

## D-027 Technical tokens inside content read as typed

The standard Unicode rules treat digits and symbols as weak, so after an Arabic word they show a date as `01-12-2026` when `2026-12-01` was typed, a phone number with its groups reversed, and `-15` as `15-`. Rasf shows such a token as a small left-to-right island, so it reads exactly as typed. Only the screen changes (D-008).

**The rule:** a run of Latin letters, digits and ASCII symbols with no space in it is a token when it starts or ends with a symbol, or starts with a digit and is not a plain number.

| Reads as typed | Examples |
|---|---|
| Dates, a signed exponent | `2026-12-01`, `1e-5` (a range, `10-20`, was in this row until D-052; a number with its sign, `-15`, `+12`, until D-057) |
| Percentages and amounts with their sign | `95%`, `$1,250.50` |
| Phone numbers | `+966 50 123 4567` (the token goes on through the numbers after it) |
| Times with AM or PM | `10:30 AM` |
| A symbol in front of a Latin word, short code | `.yaml`, `$HOME`, `--save`, `[0-9]+`, `/home/user` |

Left as the Unicode rules lay them out, because they already read correctly:

- Plain numbers: `123.45`, `1,250,000`, `2.15.3`, `192.168.1.100`, `3/4`, `10:30`.
- Latin words and names: `user_name`, `v2.5.json`, `ORD-2026-123`, links and email addresses.
- A number, a space, then a word or a sign (`1,250.50 SAR`, `100 $`), sums written with spaces (`5 + 3 = 8`) and lists of separate numbers: these keep sentence order, right to left.
- **Arabic-Indic digits are Arabic text** and never part of a token: `٩٥٪` and `٠١/١٢/٢٠٢٦` stay as Arabic readers expect them.
- **Brackets and quotes belong to the sentence around them.** `(95%)` is the token `95%` between two brackets of the sentence; `(Python 3.12)`, `[Settings]` and `{userName}` are unchanged. So does the full stop or comma after a token, and a symbol glued to an Arabic letter (the dot in `التقرير.json`).

Where it applies: inside every piece of content that holds a right-to-left character, in all formats and all three modes. In Right mode (D-022) it also applies to content with no Arabic in it, and a signed number in the structure (`-15` as a JSON number) is kept as typed too.

The rule lives in one place, `packages/core/src/direction`, with no browser and no editor types. The expected result for each of the 100 MIX lines is recorded in `packages/formats/test/mix-regions.txt`.

**Why:** chosen on real MIX lines. A date, a phone number or a path that reads backwards is the most common complaint about Arabic text in ordinary editors.

**Also settled with it:**

- **Left mode** keeps each piece of content as its own island, laid out left to right; it does not fall back to one flat line. **Right mode** lays out the whole line right to left, structure included, and the line numbers move to the right.
- **The search for the first strong character stops after 65,536 characters** of a content node or a line; past that the content is taken as left to right. Reviewed and kept: the search ends at the first letter, so only content that starts with that many digits, spaces or symbols reaches the limit, and the limit is what bounds the work per redraw.

## D-028 Windows only until the app is complete on Windows

Until the app is complete on Windows, nothing else is tested: not in CI, and not at the end of a milestone.

- **Tested during development:** the unit tests, and the browser tests on Chromium (the engine of the Windows app), locally and in CI on a Windows runner. The real window is reviewed by hand on Windows.
- **Postponed to one pass before release:** WebKit and Firefox, Linux and macOS, the Desktop workflow on the three systems. The tests stay in the repository and can be run at any time: `npm run test:e2e:all`, and the CI workflow started by hand with "systems: all".
- The code is still written to web standards and nothing Windows-only is added on purpose, so that the later pass is a review and not a rewrite.

**Why:** running three engines and three systems for every round of work took too much time. **Risk accepted:** a problem that only shows on WebKit (the engine of the macOS and Linux windows) is found late, with the others, in one batch. The last run on all three engines before this decision passed.

This changes D-019 and D-021.

## D-029 Encoding warnings, explicit conversions and flags

How the file layer talks to the user. Nothing here changes a file by itself (D-008).

- **Not valid UTF-8.** The file opens as Windows-1256, as D-013 says, which loses nothing. The user is told, with the position of the first byte that is not UTF-8, and can reopen the file in another encoding. A file whose byte-order mark does not match the rest is reported the same way.
- **Reopening in another encoding** reads the same bytes again in the chosen encoding. If they are not valid in it, the user is told where, and the document stays as it was. Reloading after an outside change keeps the chosen encoding.
- **Converting** the encoding or the line endings happens only when the user chooses it. A conversion is an edit like any other: the document becomes unsaved, and Ctrl+Z undoes it. A conversion to an encoding that cannot hold some character is refused, and the first such character is selected.
- **A save that would lose characters** writes nothing. The message names the first character that does not fit and its line, the character is selected, and the user can choose **Save as UTF-8** instead. A `?` or any other replacement is never written.
- **New files** are UTF-8 without a byte-order mark, with LF line breaks.
- **XML declaration.** An `encoding` in the XML declaration that names another encoding than the file is written in is flagged, and so is a Windows-1256 file whose declaration names no encoding (XML tools would read it as UTF-8).
- **Flags** are things that are probably mistakes: the XML declaration above, and the format checks (an Arabic comma or Arabic-Indic digits where JSON expects syntax, tab indentation in YAML). They are reported, never fixed. Until their look is designed with validation (D-041, M3), the app lists them under the editor, each with its line and column; clicking one selects it. There is no mark inside the text yet; the design guide does not allow underlining Arabic. Flags are worked out after a pause in typing and never force the whole file to be parsed: in a large file they cover the part the parser has read, which grows as the user scrolls.

Until the real window is built (M2, D-035), the demo page carries these controls: menus for the encoding and the line endings in its status bar, and its notice bar.

**Why:** every rule keeps the bytes safe, and a change of encoding or line endings is always visible and reversible.

## D-030 Clipboard and undo keep the text exactly as stored

- **Copy and cut** put the selected text on the clipboard in logical order (the order it is stored in, never the order on screen), with every line break written as it is in the file: CRLF in a CRLF file, and each break with its own ending in a file with mixed endings. A copy with nothing selected copies the current line, as in other editors.
- **Paste** inserts the text as received: direction characters, no-break spaces, Arabic-Indic digits, tatweel and every other character stay as they are. Its line breaks take the ending of the line they go into (D-012). Offering a cleanup after pasting from Word, PDF or the web is a separate, later feature (D-042), and it is always an offer.
- **Undo and redo** give back the exact bytes, line endings included. Every change to the file profile (a line break added or removed, a conversion of D-029) is kept in the undo history, so undoing the deletion of a line break restores the ending it had, even in a file with mixed endings.

**Why:** the text is kept "exactly as stored"; D-008 says an edit, and so its undo, changes only the intended bytes.

## D-031 XML: a sentence with tags inside it reads as one sentence

In `<p>هذا نص <b>مهم</b> جدا</p>` the content of `<p>` is one region that reads right to left. The tags inside it travel with their words as small left-to-right units. Before, each piece of text was a region of its own and the pieces sat left to right, so the sentence read out of order.

- An element joins the text of its parent when it is complete, on one line, and has text of the parent beside it on that line. Elements laid out one per line, or separated only by spaces, stay separate.
- The sentence takes the direction of its first letter.
- An element or attribute name written in Arabic is an island of its own; a Latin name is not.
- Nothing in the file changes: a browser or another editor gets the same bytes as before.

The full rules are in [formats.md](formats.md).

**Why:** chosen from a picture of the options. Text with inline tags is common in documents and in translation files, and it must read as the sentence it is. Extends D-015.

## D-032 Markdown: the dialect, one side per block, an option for list items

- **Dialect:** CommonMark plus the GitHub extensions (tables, task lists, strikethrough, plain addresses as links) plus YAML front matter at the top of the file. No footnotes, mathematics, definition lists or wiki links in version 1.
- **One side per block.** A paragraph, a heading, a quote, a whole list and a whole table each start from the side of their first letter. Markers (`#`, `-`, `1.`, `>`) sit at the start of the line, on the right in a right-to-left block. Each piece of text inside still reads in its own direction.
- **Lists:** by default an English item in an Arabic list stays on the list's side, so the markers line up. **An option lets each list item take its own side.** Tables always keep one side, so the column order is the same in every row.
- **Code blocks and front matter always start from the left**, wherever they are. Inline code and addresses are left-to-right units inside their sentence.
- **Front matter** follows the YAML rules, and is recognised only when its closing line is there.

The full rules are in [formats.md](formats.md).

**Why:** chosen from a picture of the options, with the option for list items added. One side per block keeps markers and columns predictable. Extends D-015.

## D-033 Brackets and quotes: matching everywhere, pairing in structure only

- **Matching.** When the caret is next to a bracket, the bracket and its partner get a soft tint behind them (chosen from a picture of the options). This works for brackets of the structure and for brackets inside text, Arabic text included: `( ) [ ] { } « »`. A bracket with no partner gets no mark; marks for mistakes are a later milestone (D-041).
- **Pairing in structure only.** Typing an opening bracket or quote in the structure of a JSON, YAML or XML file also adds the closing one: `{`, `[` and `"` in JSON; those and `'` in YAML; a quote inside an XML tag. The closing character that was added can be typed over, and Backspace removes the pair. **Inside text nothing is ever added:** a sentence gets exactly the characters that were typed, in the order typed (D-017). Markdown and plain text never pair, because all of their content is text.
- **Mirrored, never changed.** Inside right-to-left text a bracket is drawn mirrored by the browser, so `(` opens on the right. The stored character is the one that was typed.
- **Brackets belong to the sentence.** A bracket that is typed, removed, nested or left open never changes the direction of the text around it (D-027 keeps brackets out of the left-to-right islands unless both partners are inside).
- **A string that is not closed yet** is content up to the end of its line, so text does not jump when the closing quote is typed. (The parser splits such a string into one piece per word; the region finder puts it back together.)

**Why:** pairing saves keys where the structure demands a partner and gets in the way inside a sentence, where a lone bracket is often what is meant. This adds one exception to "typed characters only" in D-017: the closing character in the structure.

## D-034 The caret stands where typing lands; a flag; Home and End; the Windows direction keys

Completes D-017. The full reference, with the test ids, is [caret.md](caret.md).

- **The caret stands where typing lands.** Where content in one direction meets structure in the other (the quotes around an Arabic JSON value, the tags around Arabic XML text), one place on screen belongs to two positions in the text. The caret is always put on the inside of the content, at the position whose typing appears where the caret is drawn. Arriving from the left at an Arabic value, a typed letter appears at the caret and Backspace removes the letter next to it. The arrow keys stop at the same places on screen as before, once each. A click, a word movement and Up or Down follow the same rule. A position set by the program keeps its place in the text; only the side it is drawn on is chosen. Selections are untouched.
- **A flag on the caret** points the way the next typed text will grow. It follows the text at the caret (the letter it is attached to, else the content around it, else the line), not the keyboard language, which a web page cannot read before a key is pressed. An indicator of the keyboard language is an idea for the status bar (D-035).
- **Home and End** go to the first and last character of the line as written, so on an Arabic line Home is at the right. In a wrapped line they stop at the edge of the row first.
- **Ctrl + Right Shift and Ctrl + Left Shift** switch the direction mode to Right and Left, as in Windows. Any other key pressed with them cancels the switch. The browser's own change of the `dir` attribute on these keys is undone, because that attribute belongs to the mode (D-022).
- **Deletion** stays as in D-017: Backspace removes one code point, Delete a whole character with its diacritics, both in the order of the text.
- **Keyboard language and input methods** do not move the caret.
- **Kept as it is:** at the edge between two lines of different direction the arrows follow the screen, so Right can go to the line above and Right again come back.

**Why:** chosen from a picture of the options, two of them together: the caret where typing lands, plus a flag; Home and End at the first and last character; the direction keys "same as Windows". The caret inside the content removes the classic surprise of mixed-direction editors, where a letter appears far from the caret. The flag could have shown the typing language; it shows the direction of the text because that is what the page can know, and it is what decides where the letter goes.

Tested on Windows and Chromium only so far (D-028).

## D-035 The window: the strip is the title bar; a small menu and a command box; the status bar; a simple find

Chosen from pictures of the options. The design guide ([design.md](design.md)) holds the result.

- **One strip, which is also the title bar.** After the hand review that ended M1, the top of the window became one row, "like in VS Code", instead of a Windows title bar above Rasf's own strip. On Windows the window has no system frame; the page draws the three window buttons, and the strip is what the window is dragged by. Known cost: the Windows menu that appears when the pointer rests on the maximise button is lost (Win + arrow keys still arrange the window). macOS and Linux keep their system frame until those windows are reviewed (macOS: changed by D-087).
- **Other actions: both a small menu and a command box.** The "…" tool opens a short menu; Ctrl+Shift+P opens a box that lists every action with its shortcut and finds one from a few letters in English or Arabic. One list of commands feeds the menu, the box, the keyboard and the shortcut page.
- **Files open in tabs,** one editor each. A tab shows the file's name, a dot when it has unsaved changes, and says its format in its tooltip and to a screen reader (the format is also the first word of the status bar). Closing a file with unsaved changes asks: Save, Don't save, Cancel. The window counts as unsaved, for its title and for the warning before closing, while any file is. The direction switch belongs to the file in front; a new file starts in the mode chosen in Settings.
- **The status bar** shows the format, the encoding and the line endings (the last two open their conversion actions, D-029), the direction mode, and line and column. "Unsaved", the note about hidden direction characters (D-016) and the count of flags (D-029) appear only when true. It also shows **the keyboard language**: a sign, Arabic or English, learned from the last letter typed, because a page cannot ask the system. Reading it from Windows before any key is typed is work for the desktop side (D-039).
- **Find is simple for now:** the text as typed, upper and lower case alike, next and previous, with the matches marked. Ignoring diacritics, whole words, patterns and replace are left for D-040.
- **Sample files** (the repository's fixtures) are offered in the command box while the app is being built. They are removed or decided before release.

**Why:** each was chosen between pictures. The strip as title bar gives the file one more row and makes the window Rasf's own. Two homes for the other actions serve both hands: the mouse finds a short menu, the keyboard finds everything.

Tested on Windows and Chromium only (D-028); the frameless window was checked in the real desktop window on Windows.

## D-036 Settings: a page with sections; fifteen settings; one JSON text

Completes D-024 on the side of the screen. The storage in a file and the portable mode are the desktop side's work (D-039).

- **The page.** Settings opens in place of the file (D-026), with five sections listed on the leading side: Look, Text, Direction, Editing, Language. This was chosen over one long page. "Reset to defaults" sits under the list.
- **Every setting applies at once,** to the window and to every open file, with no restart. The Text section ends in a preview that is a real editor, so it shows exactly what a file will look like.
- **The settings,** with their defaults: the theme family (Paper) and light, dark or following the system (following); more contrast (off, D-037); the Arabic font and its size (IBM Plex Sans Arabic, 16) and the Latin font and its size (IBM Plex Mono, 15), each from the fonts shipped with the app or any font of the system by name; the line height (1.85); wrapping of long lines (on); the direction mode a file opens in (Auto); showing hidden direction marks (off); Markdown list items on their own side (off, D-032); closing brackets and quotes in the structure (on, D-033); the direction flag on the caret (on, D-034); the interface language (the system's). Ctrl + Plus, Ctrl + Minus and Ctrl + 0 change the two font sizes together.
- **Kept as one plain JSON text.** A missing or damaged text never stops the app: defaults are used, value by value. A value of the wrong kind or out of range falls back to its default or its limit. Keys this version does not know are kept when saving, so a newer version's settings survive an older one. Where the text lives is the host's business: the browser page keeps it in browser storage; a host that offers `settingsBackend` (the desktop app, for the file of D-024) is used instead.
- **A visit with address parameters stores nothing** (`?mode=`, `?theme=` and the others, used by tests and screenshots).
- **Never in the edited file** (D-008): a setting changes what is on screen, not a byte of any file.

**Why:** a small set that matters, each one a choice made in an earlier decision or asked for. Sections give each group room and keep the page from scrolling.

## D-037 Keyboard and accessibility: shortcuts by the place of the key; Tab; names and roles; two promises on contrast

The full account, with the list of shortcuts and how each point is checked, is [accessibility.md](accessibility.md).

- **The shortcuts** are the agreed list. New since M1: Ctrl+Shift+A for Auto (the Windows keys Ctrl + Right Shift and Ctrl + Left Shift stay, D-034); Ctrl+Shift+Z as a second redo beside Ctrl+Y; Ctrl + Plus, Minus and 0 for the size of the text; F1 for the list of shortcuts; Ctrl+Shift+P for all actions; F6 to move between the parts of the window. On macOS, Command takes the place of Ctrl.
- **A shortcut is the place of a key, not its letter,** so every shortcut works the same when the keyboard is set to Arabic.
- **Tab indents in the file.** Esc and then Tab leaves the file; F6 moves between the strip, the file and the status bar.
- **Every action has a keyboard path:** its own shortcut, or the command box.
- **Every control has a name and a role,** in both languages; a test fails when one has none. Meaning is never carried by colour alone.
- **Contrast, two promises.** (1) The interface can be read in every theme: at least 4.5 to 1 for its text and for the labels of buttons, 3 to 1 for the accent as a shape. Designed colours that fell a little short are adjusted in code by the smallest step that is enough; in three themes the label on an accent button became dark instead of white. (2) "More contrast", a switch in Settings that is also on whenever the system asks for more contrast, gives every text of the file at least 4.5 to 1, structure and line numbers included.
- **By default the structure of a file stays faint,** as in the chosen design (D-026: content is ink, structure is pencil). So without the switch, brackets, quotes, comments and line numbers do not reach 4.5 to 1. WCAG accepts a switch to a presentation with enough contrast. **Settled:** "More contrast" stays off by default.
- **Not checked here:** a real screen reader. A test cannot listen, so the check with NVDA is part of the hand review that ends M2. VoiceOver and Orca are checked in the review of the macOS and Linux windows.

**Why:** the shortcuts were chosen as a list; the rest is what keyboard use and accessibility need, done without changing the chosen design.

Tested on Windows and Chromium only (D-028).

## D-038 The interface in English and Arabic: one word per thing, numbers as 123, the window mirrored

- **Every text of the interface is in the locale files** (`apps/web/src/locales/en.ts`, `ar.ts`; the desktop app's own questions in `apps/desktop/src/locales.ts`). No text is written in code. A test fails when a key is missing in one language, when a place for a value differs, or when an Arabic text has no Arabic in it; a browser test walks every part of the Arabic window and fails if an English word is left.
- **One word per thing.** The repeated words are agreed: فتح، حفظ، حفظ باسم، ملف جديد، إغلاق، بحث، الإعدادات، تبويب، الاتجاه، يسار، تلقائي، يمين، علامات الاتجاه المخفية، على الشاشة فقط، الترميز، نهايات الأسطر، غير محفوظ، المظهر، فاتح، داكن، الخط العربي، الخط اللاتيني، ارتفاع السطر، التفاف الأسطر الطويلة، اختصارات لوحة المفاتيح، استعادة الإعدادات الأصلية، إعادة التحميل، تنبيهات. A test holds the locale files to them.
- **The whole text, side by side, is [wording.md](wording.md),** written from the locale files by `npm run wording` and checked by `npm run lint`. It is what a reviewer reads; a wording is changed in the locale file, never in that sheet.
- **Numbers in the Arabic interface are written 123.** The digits inside a file are never touched.
- **Not translated:** the names of keys (Ctrl, Shift, Esc), of encodings and line endings (UTF-8, CRLF), of formats that are names (JSON, XML, YAML, Markdown; "Plain text" is translated), and of fonts. Each language is named in itself (English, العربية). A shortcut is always written left to right.
- **The Arabic window is the English one mirrored:** the icon at the right, tabs from the right, the status bar, the menus, Settings, questions. Two things are not mirrored: the file, which keeps its own direction rules whatever the language (D-015, D-022), and the direction switch, where Left is always on the left (D-026).
- **Which language:** the system's on the first start (Arabic if the system is Arabic, English otherwise), then the choice made in Settings; "Reset to defaults" follows the system again.
- **A failure to read or write a file** is said in the interface language from the host's reason (not there, refused, failed). Any other error is shown as it is rather than hidden.

**Why:** the design guide's rule that the same thing has the same name everywhere.

**Reviewed:** the Arabic text was read in full and found good.

## D-039 Files and storage on the desktop: one copy, safe saving, recovery, recent files, portable mode

Completes D-020 and D-024.

- **Where the app keeps its own things.** One folder per user: `%APPDATA%\io.github.qunaieer.rasf` on Windows (`~/Library/Application Support/...` on macOS, `~/.config/...` on Linux). In it: `settings.json` (the settings text, written exactly as the page gives it), `recent.json`, `window.json` and the `recovery` folder. The settings text that the web engine kept in earlier builds is taken over on the first start.
- **Portable mode.** When a file named `rasf-settings.json` sits next to the program, it is the settings file, and everything else goes into a `rasf-data` folder beside it, the web engine's data included. Nothing is written to the user's folders. An empty `rasf-settings.json` is enough to switch it on.
- **One running copy.** Opening a file while Rasf runs (from the system's "Open with", or by starting it again) shows the file in the running window and brings that window forward (Tauri's single-instance plugin).
- **Which files the page may reach (D-020 kept):** only files the user chose: in the dialogs, by dropping them on the window, by opening them with Rasf from the system, or from the recent files. The page refers to a file by a number, never by its path. The same file always has the same number, so opening it again shows its tab. The recent files are kept by the desktop side, not in the settings text, so the page can never add a path to them.
- **Safe saving.** The bytes are written to a new temporary file next to the file and flushed to the disk; only then does it take the file's place. A failed or interrupted save leaves the old file as it was. On Windows the swap keeps the file's attributes, permissions, creation time and other data streams; elsewhere the permissions are copied, and the file's owning user where the system allows. A link is followed: the file it points to is saved, the link stays. A read-only file is refused before anything is written; when such a file is opened the window says so, and saving asks for another place. Not kept: hard links (the saved file becomes a file of its own).
- **Outside changes.** When another program changes an open file, the notice offers **Reload**, **Keep mine** and **Compare**. Compare shows the two versions side by side, read-only, with the changed lines marked by colour and a sign, and a few unchanged lines around each change; Keep mine and Reload are on that page too. The two versions stand line against line (a replaced line beside the line that replaced it, with the words that differ tinted more strongly), and Arabic reads as it does in the file.
- **Recovery after a crash.** While a file has unsaved changes, a copy is kept in the `recovery` folder a moment after typing stops; never in the user's file. Saving the file, closing its tab or closing the window normally removes the copy. If copies are left at the next start, the window asks "Restore unsaved changes?" with the files named. Restore puts each back in a tab: a file's work goes back as unsaved changes of that file, one undo away from the version on the disk.
- **Closing the window** asks one question for all unsaved files: Save all, Don't save, Cancel. Closing a single tab still asks per file (D-035).
- **New actions:** Save all (Ctrl+Alt+S), reopen the closed tab (Ctrl+Shift+T), New JSON, XML, YAML or Markdown file (in the command box; saving suggests the format's ending), Compare with the file on disk, the recent files and clearing them (command box). The empty window lists the recent files.
- **File associations, offered and never forced.** After installing, the Windows installer asks whether to add Rasf to the "Open with" menu of JSON, XML, YAML, Markdown and text files. Yes adds Rasf as one choice among others; it never becomes the default program, and a silent install adds nothing. Uninstalling removes it.
- **The window** comes back at its size and place (on a screen that is still there), maximised if it was; the middle window button says Restore while the window is maximised. **The keyboard's language** in the status bar is read from Windows while the window has the focus, before any key is typed.

**Why:** the choices to ask after a crash and to build Compare plainly first, and the rules of D-008 (the user's file is touched only by Save) and D-020 (the page never reaches a file the user did not choose).

## D-040 Search that understands Arabic: exact by default, options to fold, replace as one step

Extends the simple find of D-035.

- **Exact by default.** Every Arabic option is off until the user turns it on. Latin letters match without regard to case unless "Match case" is on (as the simple find did).
- **Options,** under the find row: match case; whole word; with attached prefixes (only with whole word); regular expression; ignore diacritics (harakat, tanween, shadda, sukun, dagger alef, Quranic marks); ignore tatweel; Alef forms as one (أ إ آ ٱ as ا); Hamza forms as one (ؤ as و, ئ as ي); Teh marbuta as Heh and Alef maksura as Yeh. The options apply to a regular expression too.
- **Whole words** know Arabic: a word is letters, marks, digits and tatweel; a mark after a letter never splits a word. **Attached prefixes:** و or ف, then ب ك or ل, then ال, or و/ف with لل; the match is the word itself, without the prefix, so replace keeps the prefix.
- **The stored text is never changed by searching.** The search runs on a folded copy and maps every match back, so a match covers whole letters with their marks.
- **Replace** puts the replacement in place of the match only. With a regular expression, $1, $<name>, $& and $$ work as in JavaScript. **Replace all is one edit:** one undo takes it back. Ctrl+H opens the replace row.
- **Speed:** 10 MB of Arabic with every option on is searched in well under 1.5 seconds; at most 5,000 matches are marked, and the count says "5000+".
- **Look:** first built plainly from the design guide (text buttons for Options and Replace, a row of check boxes, a row for replace), then designed as below.

**Look, as designed (chosen from pictures):** one compact row. Match case, whole word and pattern are three small switches inside the field; the options about Arabic letters are switches in a small menu behind a button that says how many are on; Replace opens a second row.

**Why:** the requirements for search, with the choices that keep the stored text untouched and every option visible and off by default.

## D-041 Validation: errors from the parser, Arabic warnings with fixes, marks without underline

Extends the flags of D-029.

- **Two kinds.** An **error**: the file does not follow the format's syntax, from the parser that also gives direction (D-014): text that is not expected, or something missing (a comma, a bracket, a quote; in XML a missing or mismatched close tag). A **warning** (a "flag"): probably a mistake, most often a keyboard left in Arabic.
- **The warnings:** an Arabic comma or semicolon where the format needs a Western one; Arabic-Indic digits (and the Arabic decimal and thousands signs) used as a number; typographic quotes (“ ” « » ‘ ’) used as string quotes, in JSON and around XML attribute values; a tab in YAML indentation; the XML declaration disagreeing with the real encoding (D-029). Markdown and plain text have no syntax errors.
- **A short list.** On a line with a warning, the parser's errors are not listed (the warning says what is wrong). Errors that a warning causes further on are left out: up to 1 MB the file is parsed once more with the warnings' fixes applied, and only the errors still there are kept. Elsewhere only the first error of each line is kept.
- **Fixes:** a warning offers a fix (a comma for ،, 0-9 for Arabic-Indic digits, both straight quotes for a pair of typographic ones, two spaces for each tab, the right name in the XML declaration). A fix is applied only when the user clicks it, only at that place, and one undo takes it back. Errors offer no fix: only the user knows what was meant.
- **On screen:** a faint background on the exact characters, red for errors and amber for warnings, and a sign beside the line number (× for an error, ! for a warning), so colour never carries the meaning alone. **No underline:** the design guide never underlines Arabic. The status bar counts both ("Errors: 1 · Flags: 2"); a click lists them, each with its sign, its line and column, its message in the interface language, and its Fix.
- **The words stay out of the way** (chosen from pictures): what is wrong, and "Fix" when there is a fix, are written beside the line only on the line the caret is on. At most two things are written out per line; more are counted. There is one button, Fix, and no "keep" or "ignore": only the structure of a file is ever flagged, never its text, so there is nothing a user would want to keep flagged-but-silenced. **Ctrl+.** fixes the first thing on the caret's line that has a fix. A fix is offered only while the flagged characters are exactly where they were found; after an edit the file is checked again a moment later.
- **A broken file can always be saved.** Validation never blocks saving.
- **Added later: an invisible character between the tokens of a JSON file** (a no-break space, a zero-width space, a byte-order mark, a direction mark) is a warning that names the character, with a fix: a space for a space that is not the space, removal for the others. Before, it was an error whose message put the character between quotes, where it cannot be seen. Inside a string such characters are text and are never flagged. Also: a closed string that stands where the parser did not expect one (the key after an Arabic comma) is text up to its closing quote only, so what follows it on its line is still checked.

**Why:** the requirements for validation, the choice of plain marks first and the final look from mockups, and D-008 (nothing changes the file unless the user chooses).

## D-042 Pasted text: inserted as received; a quiet offer to clean it or fit it to the format

Keeps D-030 (paste inserts exactly what was received).

- **The offer.** After a paste that brought hidden direction marks, other invisible characters (zero-width space, word joiner, byte-order mark, soft hyphen), no-break spaces, curly quotes (“ ” „ ‘ ’ ‚), old presentation forms of Arabic letters, or unusual line breaks (line and paragraph separators, next line, vertical tab, form feed), a quiet row appears under the file: "Clean pasted text". It lists what was found, with a count and a tick box each, and a Clean button. **Ticked when it opens:** everything found except curly quotes, which are normal punctuation in prose. Arabic « », diacritics and the zero-width non-joiner are never touched.
- **Fit to the format** (in version 1, as an offer). When the paste landed inside a JSON string, or in XML text or an attribute value, and would break it, the same row offers "Fit to JSON" (quotes, backslashes and line breaks escaped) or "Fit to XML" (& < > as entities, quotes too in an attribute; entities already there are kept). Never automatic.
- **Only the pasted text changes,** and each choice is one undo step. The row goes away at the next edit, when another file is shown, or when dismissed.
- **A setting** turns the offer off (Settings, Editing: "Offer to clean pasted text", on by default).
- **Look:** first built plainly, then designed as below.

**Look, as designed (chosen from pictures):** one row above the status bar; the kinds found are in the row itself, each a word to switch on or off, then "Clean". Nothing has to be opened first.

**Why:** text copied from Word, PDF or chat apps is the most common source of hidden characters in Arabic files; the offer makes them visible without ever changing a file behind the user's back.

## D-043 Invisible characters: one switch, name tags or signs, a list, removal only on request

Extends D-016 from direction characters to every invisible character Rasf knows: direction marks, embeddings, overrides, isolates and their closers; the two joiners; the zero-width space and the word joiner; the no-break, narrow no-break and figure spaces; a byte-order mark inside the text; the soft hyphen. The table is `packages/core/src/invisible.ts`, shared with the paste cleaning (D-042).

- **One switch** shows or hides the markers of all of them, on screen only. It is in Settings, in the "…" menu, in the command box and in the list. Hidden, a direction character takes no room and has no effect on the layout (D-016); the others are left to do their ordinary work.
- **How a shown character looks: a small name tag** with its short name (RLM, ZWNJ, NBSP), chosen from pictures, **with a setting for small signs instead** (an arrow, a dot, a bar). Settings shows the two looks side by side on a sample line.
- **Pointing at a marker** opens a small card: the character's name, its code, what it does in plain words, and two actions, "Remove this one" and "Remove all like it". The same card opens from the list ("Show me"), so the keyboard reaches it too.
- **The status bar** says how many invisible characters the file holds, also while they are hidden, and how many are to check. A click opens **the list** above the status bar: each kind with its count and explanation, "Show next", "Remove all"; and "Remove all in the selection" and "Remove all" for the file.
- **Characters that can mislead** are marked in red, with a sign, and listed first: every override (the letters after it are drawn in an order that is not theirs), and every embedding, isolate or closer with no partner on its line.
- **Joiners are explained as normal** where they are part of the spelling (a non-joiner between two letters, as Persian needs; a joiner between letters or inside an emoji). Such a joiner is never offered for removal in bulk.
- **Nothing is ever removed without being asked.** Each removal is one undo step. Showing, hiding and looking never change the file (D-008).
- **The caret and hidden direction characters.** While markers are hidden, the arrow keys pass over a direction character instead of stopping on a place that looks the same, and Backspace and Delete remove the visible character beyond it and leave it where it is. Shown, each marker is a place the caret stops and a character the keys remove. Other invisible characters (joiners, spaces) behave as ordinary characters, because people type them on purpose.

**Why:** hidden characters cause real damage (a file name that reads as a PDF and runs as a program; a search that finds nothing; a key that does not match), and people cannot fix what they cannot see or name. Name tags need no learning; signs are quieter for people who know them.

**Known limit:** a shown marker stands between its neighbours, so Arabic letters beside it may be drawn unjoined while markers are shown. Tested on Windows and Chromium only (D-028).

## D-044 Markdown preview: drawn from the editor's own parse tree, no HTML from the file, nothing fetched unless asked

The preview is a page beside the source (chosen from pictures: "like a page"): a centred column in a text face, larger than the source. A sixth tool shows and hides it; the tool is there only while a Markdown file is in front. The choice is remembered.

- **No new library.** The preview is made from the same parse tree the editor already has (`packages/formats/src/preview.ts` gives it as plain data, without a browser; `apps/web/src/app/preview.ts` draws it). The source and the preview therefore never disagree about what a line is, and every piece of the preview knows where it came from in the file. A separate Markdown-to-HTML library was not taken: it would parse the file a second time with rules of its own, give back HTML text that then has to be cleaned, and keep no link to the source.
- **Direction.** Each block gets its side from the same rule as the source (D-015, D-032), and the Auto, Left and Right switch (D-022) and the list option apply to it too. Code blocks, the front matter, code inside a line, key names and picture addresses always read from the left. `<div dir="rtl">` (also `p`, `section`, `article`, `span`) alone on a line sets the side of the blocks inside it, as people write for other Markdown tools.
- **Raw HTML is never passed on.** Elements are created one by one and text is put in as text; nothing from the file is ever read as HTML, so nothing in a file can run. A few harmless tags inside a line are understood (`b`, `strong`, `i`, `em`, `s`, `del`, `u`, `sub`, `sup`, `kbd`, `code`, `mark`, `span`, `br`); other tags inside a line are dropped and their text kept; a block of HTML is shown as its source in a quiet box; comments are left out.
- **Nothing is fetched unless asked.** A picture on the internet is a placeholder with its description, its address and a "Show picture" button that says which site it comes from; only that picture is then fetched, without a referrer, and it stays shown while the file is edited. A picture written into the file itself (a `data:` address) is shown at once, because showing it fetches nothing. A picture stored beside the file is a placeholder that says so: showing it needs the host to read that file (left for the desktop work, D-065). The desktop app's content policy now allows pictures from `https:` addresses, for this button only; no other part of the app creates a picture from a file's content.
- **Links are shown, never followed.** A link has its address in its tooltip and no destination; a click on it, as anywhere in the preview, puts the caret at the matching place in the source.
- **The two sides move together.** Scrolling either side scrolls the other (the side the user last touched leads). A click in the preview moves the caret to the matching place in the source and puts the keyboard there; selecting text in the preview to copy it does not. A thin bar in the preview's margin marks the block the caret is in, on the side that block starts from (made fainter and set apart by D-089). F6 reaches the preview, and Escape goes back to the source.
- **Look.** The preview takes its colours from the theme. Arabic is set in the user's Arabic font, the rest of the text in the interface serif, and code in the user's Latin font; its sizes follow the size settings (one pixel larger than the larger of the two for text). **Emphasis does not slant Arabic letters** (an Arabic font has no slanted face, and a slant made by the browser reads badly): emphasised text gets a faint line under it, and Latin letters are also slanted.
- **Large files.** After a change only the blocks that differ are made again; the blocks before and after stay as they are. The preview is drawn again after a pause in typing (0.12 s, plus 0.5 s per megabyte), so typing never waits for it (at once when drawing is quick, D-089). Above 1,500 blocks the browser lays out only the blocks near what is visible. Measured on a 1 MB file on Windows and Chromium: shown in about half a second, a keystroke takes about 30 ms as without the preview, and the redraw after a pause takes about 0.15 s.
- **Shortcut:** Ctrl+Shift+M (in a browser tab the browser itself may take this key; the tool and the command box still work).

**Known limits:** footnotes, mathematics and other syntax outside the dialect of D-032 show as written. Pictures beside the file are not shown, and links cannot be opened from the preview yet; both need a host method. The split is half and half and cannot be dragged. Tested on Windows and Chromium only (D-028).

## D-045 Five theme families, Rasf the default; a clear colour for every kind of token; colours a user can change; Geist Mono

A round of design changes, chosen from pictures. Supersedes parts of D-026: the list of themes, the default theme, the default Latin font, and the rule that structure steps back.

- **Five families, each light and dark.** **Rasf**, the default, from the colours of the app icon: a deep navy frame in both versions, the icon's blues, amber for what is found. **Paper**, as before. **Khuzama** (lavender): the purple of the flower, the green of its stem. **Sadu:** the red, the black and the beige of undyed wool of the weaving, with a narrow woven band under the strip (made to be accurate; a first attempt, a red frame with a green accent, was rejected). **Desert:** the red sand of the dunes, from a picture of them, toned for long reading; the first two attempts (an orange frame with a line of dunes, then pale sand with a blue accent) were rejected as ugly or too close to Paper (Desert was later replaced by Diriyah, D-068). Horizon and Signal are gone; a stored setting that names one falls back to Rasf.
- **A theme changes everything:** the frame, the file, menus, the command box, questions, lists, the find row, Settings, the preview. All of them read the same theme object; nothing in the window has a colour of its own.
- **Every kind of token has its own clear colour,** none dim: keys, numbers, the words true, false and null, tag names, attribute names, comments, punctuation; Markdown headings, links and code. Each reaches 4.5 to 1 against its background in every theme; the code strengthens a designed colour by the smallest step that is enough, and a test checks all ten themes. Line numbers are marks, not text, and may be fainter.
- **Text values are in the plain text colour:** most of an Arabic file is text between quotes, and it reads best as ordinary text.
- **A user can change the colours,** in Settings, kind by kind: keys, text values, numbers, the words, tag names, attribute names, comments, punctuation. **Each theme keeps its own colours,** so a colour picked on a light background is never used on a dark one. Stored in the settings file as `tokenColours`, by theme; only plain `#rrggbb` values are accepted. The editor applies them as style properties on itself, over the theme's rules.
- **"More contrast"** now raises line numbers to 4.5 to 1 and every colour of the file's text, the user's own included, to 7 to 1.
- **The default Latin font is Geist Mono** (chosen from samples drawn with the app's own font files). The curly bracket of IBM Plex Mono was disliked; the font stays in the list.
- **An ornament** is part of a theme's data: a small SVG picture repeated under the strip. Only Sadu has one. It holds shapes and colours only; a test checks that nothing in it can load or run.

**Why:** themes that are distinct and carry something of their name; colours "not dim, good contrast, easy to read"; and the freedom to choose.

**Lesson recorded:** the first font sample was drawn with a web copy of IBM Plex Mono, whose bracket differs from the copy the app ships. Samples are drawn by the app itself from now on.

## D-046 Settings is a sheet beside the file; theme tiles; a Colours part

Supersedes two parts of D-036: Settings as a page in place of the file, and the theme picker of eight cards. The settings themselves, and how they are stored, are as D-036 says.

- **A sheet beside the file** (chosen over a dialog in the middle and a small panel under the button). The file keeps its place and is made narrower, so nothing of it is covered or dimmed, and it follows every change at once: a theme, a font, a size, the contrast, a colour. The file can be edited while the sheet is open. In a window 760 px wide or less there is no room for both, and the sheet lies over the file.
- **Its parts** are named in a row at its top: Look, Colours, Text, Direction, Editing, Language. One part shows at a time; the sheet remembers which.
- **Themes:** five tiles in one row, each a small picture of a window in the family's colours (its frame, then lines in the colours of keys, text, numbers and words), drawn in the scheme now in use. Under them one choice: Light, Dark, or As the system. This replaces eight cards and the "Follow the system" switch.
- **Colours** (D-045): one row per kind of token, with a sample in its colour; dots for the theme's own colour (the first) and the colours the theme uses for the other kinds; a last dot with a plus opens the system's colour picker for any other colour. A note says when a colour is hard to read on the theme's background; the choice stays the user's. "Back to the theme's colours" clears the rows for the theme shown.
- **The sample of text** under Text shows only while no file is open: with a file open, the file is the sample.
- **Keyboard and screen reader:** the sheet is a dialog with a name, not a modal one. Ctrl+Comma and the Settings tool open and close it; the focus goes into it when it opens; Esc closes it while the keyboard is in it; F6 stops at it. The arrow keys move inside each group of choices and along a row of colour dots.

**Why:** a change should be seen where it applies, in the file, while it is made.

## D-047 Folding: collapse what is between brackets and tags, on screen only

- **What can be collapsed:** what is between the brackets of a JSON object or array; between the opening and closing tag of an XML element; under a YAML key or list item, and inside YAML's own brackets; in Markdown, what is under a heading (up to the next heading of the same level or a higher one), a block of code, a list item with several lines, a quote, the front matter. Each format says so as data (`folds` in its module); plain text has nothing to collapse.
- **How:** a small arrow beside the line number, between the numbers and the text. **The arrows are always visible** (chosen from pictures). A collapsed stretch shows a small "…" mark; a click on the mark or the arrow opens it.
- **Keyboard:** Ctrl+Shift+[ collapses what the caret's line opens, Ctrl+Shift+] opens it; Ctrl+Alt+[ collapses everything, Ctrl+Alt+] opens everything. All four are in the command box and the list of shortcuts.
- **On screen only.** The text is never changed; what is collapsed is still searched, checked and saved; folds are not stored (D-008).
- **The caret steps over a collapsed stretch** as over one character. Going into one on purpose (a search that finds a match there, "show me" in a list) opens it.
- **Nothing wrong is hidden:** a line that hides a flagged line shows that line's sign beside its number.
- **Right mode:** the arrows are on the right with the line numbers, and a collapsed arrow points to the left, the way the line runs.

**Why:** long files with deep structure are common in the formats Rasf opens; collapsing a part is how people keep their place.

**Tested on Windows and Chromium only (D-028).** A 1 MB file folds at once.

## D-048 The app is named Rasf (رصف); its first name was Jiha (جهة)

The app was renamed before any release: **Rasf**, in Arabic **رصف**, a word for laying things in order, side by side. Until then it was Jiha (جهة).

- **Everything carries the new name:** the interface in both languages, the packages (`@rasf/core`, `@rasf/formats`, `@rasf/editor`, `@rasf/web`, `@rasf/desktop`), the editor's class (`RasfEditor`), the page's test hook (`window.rasf`), style classes and properties (`rasf-…`, `--rasf-…`), the key the settings are stored under in a browser (`rasf.settings`), the environment variables of the scripts (`RASF_…`), the desktop program (`rasf-desktop`, the product name Rasf, the identifier `io.github.qunaieer.rasf`, `rasf-settings.json` and `rasf-data` for portable mode), the default theme family (`rasf`), the docs, and the repository on GitHub (`qunaieer/rasf`).
- **The docs were rewritten to the new name throughout,** the records of earlier decisions included: they read as if the app had always been called Rasf. This entry is where the change is recorded.
- **Nothing is carried over from the old name,** because nothing was released: settings stored under the old key or in the old folder of the desktop app (`io.github.qunaieer.jiha`) are not read.
- **The rule about the domain stands:** the project's domain name is not put in the code.

## D-049 The icon of two arrows; the default theme in its colours; where the icon stands alone and where on its ground

With the new name (D-048) came a new icon and a palette. Supersedes, in D-045, the colours of the default family (which were the navy and blues of the icon before this one); the rest of D-045 stands.

- **The icon** is two arrows turning into each other, teal and amber, as two vector drawings in `assets/icon`: `rasf-icon.svg` on its ground of very dark teal, and `rasf-symbol.svg`, the arrows alone. `npm run icon` makes every other file from them.
- **On its ground:** the taskbar and the window of the desktop app, the installer, the browser tab, and the empty window, where the icon stands as the app's sign.
- **In the corner of the strip** the arrows stand alone wherever the frame of the theme is dark enough to be their ground: both of their colours reach 3 to 1 against it. That is every dark theme, and the light versions of the default and of Sadu, whose frames are dark. On the three light frames (Paper, Khuzama and Desert, light; Diriyah since D-068) the arrows would be pale, so there the icon is shown on its own ground. This was chosen over deeper tones for the arrows, which would not be the icon's colours, and over leaving them pale. The rule is worked out from the theme's colours, so a later theme needs nothing said about it.
- **Its size in the corner is 34 px** in the 55 px strip: clear and large, "but not too large", as in VS Code.
- **The default theme takes the icon's colours** (the icon's palette: the ground `#0B2027`, the teal `#2DD4BF`, the amber `#F5C76B`, and `#F2F8F6`, `#D9E5E3`, `#0F766E`, `#064E4B` for the interface). Light: the frame is the icon's ground, the file nearly white with a breath of mint, the accent and the keys the deep teal `#0F766E`, what is found in the amber. Dark: the icon's ground itself, with the bright teal for the accent and keys and the amber for attribute names.

**Why:** the icon and the app should be recognisably one thing, and the icon should be seen clearly on every theme without changing its colours.

## D-050 Units: islands only where they are needed; tags and paths are units; Arabic names inside a unit are islands

From what the scenario pack found (`scenarios/README.md`, findings 2, 3, 5, 8 and 9). Extends D-027 and D-031. On screen only (D-008).

- **In text shown left to right, a unit that starts with a Latin letter is not an island.** An island is, for the text around it, a neutral thing and no longer a letter. So in `C++ و C# و F# و .NET و Node.js`, and in `The word <em>مرحبا</em> means hello, and <em>شكراً</em> means thanks.`, the Arabic words on the two sides of an island joined into one right-to-left run and changed places. Such a unit already reads as typed in left-to-right text, so it is left alone there; its escapes keep their colour. **A unit that starts with a digit or a sign keeps its island** (`2026-12-01`, `-15`, `1e-5`): after an Arabic word its digits would otherwise be laid out with that word. In text shown right to left nothing changes: every unit is an island.
- **A tag written inside text is a unit,** from its `<` to its `>`: `اضغط <b>حفظ</b>` in a JSON or YAML value, in plain text, in a CDATA section. Before, its angle brackets were given to the sentence (as brackets are, D-027) and mirrored, and a closing tag was drawn `<b/>`. A tag here is `<`, an optional `/`, a Latin name, and what follows up to `>` with no right-to-left character in it.
- **A path or an address that holds Arabic names is one unit:** it starts with a drive (`C:\`), a scheme (`https://`) or a root (`/home/…`) and goes on to the next white space; closing punctuation at its end belongs to the sentence. A path with a space in a name ends at the space; nothing in the text says where such a path ends.
- **Every right-to-left name inside a unit is an island of its own:** a folder of a path, the name of an Arabic tag or attribute, the value of an attribute. So the names keep the order they were typed in (`/home/sara/مستندات/تقرير.pdf` shows «مستندات» before «تقرير»), and what follows a name is not pulled into its right-to-left run (in `<xliff:g id="name" example="سارة">%1$s</xliff:g>` the placeholder is no longer torn). A name goes from its first right-to-left character to its last, so `رقم-الطلب` is one island; names are separated by white space and by `/ \ ? & = # < >`; what is between two quotes is one name, spaces included.
- **The caret** is untouched: the arrow keys, Home and End, clicks and selection pass every test they passed before (343 browser tests).

The rules are code in `packages/core/src/direction` (`units.ts`, `tokens.ts`). Of the 100 MIX lines, two changed (`packages/formats/test/mix-regions.txt`): `<div>` is a unit, and `C:\Reports\التقرير` is a unit with a name in it.

**Why:** each was a way known editors scatter mixed text (W3C, "Working with source code in RTL scripts"; Unicode Standard Annex 9, HL4), found in real files of the pack: a translation file, an Android strings file, a list of programming languages.

**Tested on Windows and Chromium only (D-028).**

## D-051 Reading order comes from the words of a text; the side of a line is separate

Part 1 of the scenarios, tried by hand, showed two things wrong with what D-015 and D-022 said. This decision replaces "the first letter decides" (D-015, confirmed shortly before) and what the Left and Right modes do (D-022). On screen only (D-008).

**Two different things, which were one before:**

- **The order a text reads in.** It comes from the text and from nothing else.
- **The side of the window a line starts from.**

**The order:**

- A text that starts with a right-to-left letter reads right to left.
- A text that starts with a left-to-right letter reads right to left when more of its words are right to left than left to right; otherwise left to right. **Which Latin words are counted changed in D-061: a name (a word with a capital letter or a digit) is not.** `Windows هو النظام الأكثر استخداماً.` and `PDF و Word و Excel كلها مدعومة.` are Arabic sentences and read as such. `The word مرحبا means hello.` is an English one.
- A word is what stands between two white spaces, of the script of its first letter. Numbers and signs are not words. Neither are placeholders (`{{count}}`, `{name}`, `%d`, `%1$s`), tags written in the text (`<b>`), and addresses (links, paths, e-mail addresses), nor what the format marks as inline syntax (escapes, entities, inline code). So `{{count}} عناصر` and `<b>تنبيه:</b> لا يمكن التراجع` read right to left.
- A direction mark that stands before every letter decides (U+200E, U+200F, U+061C): the writer said so.
- No letter: left to right. Only the first 4,096 characters of a text are read (it was 65,536 when only the first letter was looked for).
- **The rule is not the same both ways, on purpose.** A text that starts in Arabic stays Arabic however many Latin words follow: `نفّذ npm install --save` is an Arabic line with a command in it, and counting words would have turned it over. The price: an English sentence that starts with an Arabic word (`مرحبا is the first word of this English sentence.`) reads right to left, as it did before. The first is common in Arabic technical writing and the second is rare.
- **While a text is typed its order can change,** when it starts with a Latin word: `Windows هو` is left to right, and the next Arabic word turns it. A text that starts in Arabic never changes.

**The side:**

- **Auto:** a line of plain text or a block of Markdown starts from the side of its own order. The lines of JSON, XML and YAML are structure and start from the left; the rule above is applied to each piece of text between the quotes or the tags, never to the line.
- **Left:** every line starts from the left. **Right:** every line starts from the right. **Neither changes the order anything reads in.** Before, Left laid every line and every value out left to right and Right right to left, which scrambled every sentence of the other language, as scenarios 1.1 to 1.4, 1.8 and 1.20 showed.
- In JSON, XML and YAML, Right still mirrors the structure (brackets, tags and indentation on the right, the line numbers too, as D-022 decided), and every value keeps its own order. Left is the same as Auto there.
- In Markdown, code blocks and the front matter stay as they are in every mode.
- The Markdown preview follows: its blocks keep their order and are moved to the side of the mode.
- **A line moved to a side starts exactly where the other lines of that side start** (no extra room at the start of a moved line).

**How it was chosen:** eleven lines were drawn by the app under three rules, and B, "by most of the words", was chosen. A JSON line with an English key and Arabic content does not move: the rule is applied to the value. One line of that picture is not as drawn there: the English sentence that starts with an Arabic word stays right to left, for the reason above.

**In the code:** `packages/core/src/direction/natural.ts` (`readingOrder`, `technicalSpans`, `sideOf`); a `Block` has a `direction` and a `side`. The caret asks whether the text just outside a value runs the other way, not only the line: in a mirrored line a Latin value between Latin names runs on with them, and its ends are ordinary positions.

Of the 100 MIX lines one changed: `Project Management نظام إدارة المشاريع` reads right to left.

**Tested on Windows and Chromium only (D-028).**

## D-052 A range reads in sentence order; a sign stays left of Arabic-Indic digits; a path with a spaced file name

From a review of scenarios 1.8, 1.9 and 1.17. Changes three lines of D-027 and one of D-050. On screen only (D-008).

- **A range in Arabic text reads from the right.** D-027 listed `10-20` with the dates, "reads as typed". Tried by hand it read wrong: an Arabic reader reads the line from the right and meets 20 first, "from 20 to 10". Now the two numbers of a range are each a unit of their own and the hyphen stays with the sentence: 10 on the right, the hyphen, 20 on its left. The same for two times (`8:00-16:00`), two years (`2024-2025`), a score (`3-1`), two percentages (`10%-20%`).
  - A range is two numbers or two times joined by a hyphen, standing alone: after a space, an opening bracket or a quote, and before a space, a closing bracket, a quote or the punctuation that ends a sentence.
  - **Not ranges, and still read as typed:** a date (`2026-12-05`), an ISBN, a phone number; a number written with a leading zero (`05-12`, `011-4567890`), which belongs to a date, a phone number or a code; a sum written without spaces (`5-3=2`); a range of a regular expression (`[0-9]+`).
  - In text read from the left nothing changes: the range reads as typed there.
- **Superseded by D-057 (the sign is on the right, with both kinds of digits).** As first decided: **A sign before Arabic-Indic digits stays on their left** (`-٥`, `+٤٠`), as it does with Western digits, by the rule "the sign is on the left of the number, with either kind of digits". D-027 said Arabic-Indic digits are never part of a token; they still are not, except with a sign in front. The unit is the sign and the number; a percent sign after it (`-١٥٪`) stays with the sentence and so is drawn on the left, as in `٩٥٪`.
- **A path whose file name has spaces** (`C:\Users\سارة\Documents\تقرير نهائي.docx`) is one unit. D-050 ended a path at the first space, because nothing in the text says where such a path ends. One case is now taken: the last name read has no extension, and within three more words there is one. A name that already has an extension ends the path (`انسخ C:\مجلد\أ.txt إلى ملف.doc`).
- **Inside a path a name with spaces is one island,** read from the right: «تقرير نهائي» between `Documents\` and `.docx`. Outside a path a space still ends a name (the names of a tag).

Of the 100 MIX lines two changed: `من 10-20 مستخدم` (two units), and `C:\Reports\التقرير (2026).md`, which is one path now.

**Why:** remarks from the review, each on a real line of `scenarios/files/text/mixed-lines.txt`. **Tested on Windows and Chromium only (D-028).**

## D-053 Selection follows the mouse: what is swept is what is selected, always one joined shape

Replaces the third line of D-017. After Part 1 of the scenarios was tried, selecting in mixed lines was found to be "one of the hardest problems", needing "a thorough, smooth and intuitive solution". Chosen from a picture of the options.

**What was wrong.** A selection was one stretch of the text, as in every editor and browser. In a line of two directions one stretch is drawn in pieces. Measured in the app: dragging from the start of an Arabic sentence into the middle of `Photoshop` highlighted "Photo", which the mouse had not reached, and left "shop", which it had passed over; in Left mode a drag over a whole line left the Arabic words at its left end unselected.

**The rule now:**

- **On one row, a selection is what lies between two places on screen:** where the mouse was pressed and where it is now. The highlight grows and shrinks with the mouse, with no jump and no gap. Shift with the Left and Right arrows, with Ctrl and those arrows, and Shift with a click do the same: the far end of the selection moves as the caret would, and what is between the two ends on screen is selected.
- **In the text such a selection may be several pieces** (the Arabic words, then `shop`). They are one selection:
  - **Copy and cut take the pieces in the order they are read,** with nothing between them (D-030 otherwise unchanged: as stored, with the file's own line endings).
  - **Typing, Enter or a paste over them removes them all and writes once,** where the caret stands: the end the mouse was let go at. Backspace and Delete remove them all. One undo brings everything back.
  - Such a selection cannot be dragged to another place; only one piece would move.
- **Over several rows the same, row by row:** the first row from its place to the row's end, the rows between whole, the last row from its start to its place. "End" and "start" are those of each row's own direction: the end of an Arabic row is on the left. So the highlight is always one joined shape. (A selection over several rows was first left "as written". Pictures then showed a drag that starts in the middle of `Visual Studio Code` and goes down selecting `Code` and the Arabic after it, with `Visual Studio` unselected between them, and it was changed.)
- **Shift with Home, End, Up, Down, Page Up and Page Down, and with Ctrl and Home or End, the same:** what is on screen between where the selection started and where the caret went. In `"title": "المملكة",` with the caret after the first letter, Shift + End selects that letter, the closing quote and the comma: what is drawn between the caret and the end of the line.
- **A letter is never selected without its marks.**
- **A double click** still selects a word. **A triple click selects the line from its first character to its last, without the line break,** so the highlight does not run on to the next line.
- **There is one caret.** The editor's own feature of several carets (Ctrl with a click, and its keys) is off: a second range exists only as a piece of one selection. An arrow key pressed on a selection leaves the caret at the selection's end on that side of the screen.

**The drawing is our own** (`packages/editor/src/selection-layer.ts`). The editor's own drawing of a selection takes one direction for the whole view. With lines of both directions in one file it drew a Latin word at the start of an Arabic line with no width (a double click on `PDF` selected it and showed nothing), put the room beside the text on the wrong side, and ran a stripe across the window between two rows. Now:

- a selection made between two places is drawn from those two places, as one shape;
- any other selection (a double click, a triple click, a found text, everything) is drawn piece by piece, every row by its own direction, and pieces that touch on a row are joined;
- a row of the selection is as tall as its line, so the rows touch;
- one line is the caret's line, and one caret is drawn, however many pieces the selection has.

**In the code:** `packages/editor/src/selection.ts`. The pieces are several ranges of the editor's selection; a filter on every change keeps the rules above, so that no command can leave several carets behind. The page's test hook gives `selectedPieces` and `selectedText`.

**Tested on Windows and Chromium only (D-028):** `e2e/selection.spec.ts`, forty-three tests. The wide ones drag along nineteen lines of `scenarios/files/text/mixed-lines.txt` in the three modes, and along lines of the JSON, XML, YAML and Markdown files in Auto and Right, and check each time that the highlight is one piece from one place to the other and holds exactly the characters drawn in it; others drag over several lines, across the rows of a wrapped line, double click every word and triple click the line.

## D-054 Two rows on top: the strip, and the tabs alone; arrows for crowded tabs

With many files open, the tools and the tabs need a row each, and crowded tabs should not shrink but be moved through with two arrows, "as in browsers and VS Code". Chosen from three pictures made with the real app.

- **The strip (first row, 46 px):** the icon in the leading corner, then the tools (Open, Save, Find, Preview for a Markdown file, Settings, "…"). At the other end the direction switch, the digits switch (D-055) and the window buttons. The empty middle is where the window is dragged. It is still the title bar (D-035).
- **The tabs (second row, 40 px):** the open files and "+". Nothing else.
- **Tabs keep their width** (a very long name is cut at 320 px). When they do not fit, an arrow at each end of the row moves through them by most of a row; an arrow is faint while there is nothing more that way. The wheel moves the row too. Choosing a file brings its tab into view. The arrows are not stops for the Tab key: Ctrl+Tab and the arrow keys on a tab already reach every file.
- **In the Arabic window** everything is mirrored, the arrows too.
- **The menu of "…"** opens under its button towards the middle of the window, now that the button is no longer at the far end.
- **A narrow window:** the tools other than "…" give way first (below 480 px, or below 640 px where the row also holds the window buttons). Every action is still in the menu.
- The order of the Tab key follows the rows: the tools, the direction switch, the digits switch, the tab in front, "+", the file.

This changes D-026 ("one thin strip on top holds the icon, the tabs, the direction switch, the tools and the window buttons") and the earlier height of the strip (55 px for one row). `docs/design.md` is updated.

**Why:** one row left room for two or three tabs once the tools, the switch and the window buttons had theirs. **Tested on Windows and Chromium only (D-028):** `e2e/tabs.spec.ts`.

## D-055 A switch for the digits that typing gives

An Arabic keyboard gives Western digits on one system and Arabic-Indic digits on another, changing that in the system is awkward, and the editor should offer it directly. Its look was chosen with the strip (three states in sight).

- **A three-way switch in the strip,** after the direction switch and built like it: `123`, a keyboard (as the keyboard gives them, the default), `١٢٣`. `123` is on the left and `١٢٣` on the right in both interface languages. The arrow keys move inside it. It is also in Settings (Editing) and in the command box.
- **It changes a digit as it is typed, and nothing else.** With `١٢٣`, a typed 0 to 9 is written ٠ to ٩. With `123`, a typed ٠ to ٩ (or a Persian ۰ to ۹) is written 0 to 9. The decimal separator, the percent sign and every other character are written as typed.
- **It never changes what is already in the file,** nor what is pasted or dropped. Changing digits that are there is the work of the cleaning tools (D-042), on the user's word (D-008).
- **Where a format needs Western digits, a digit is left as the keyboard gives it,** so the switch cannot break a file: in JSON everywhere outside a string (a digit there is a number); in XML inside a tag, except in the value of an attribute. In YAML, Markdown and plain text every typed digit follows the switch; in YAML that makes an unquoted number a piece of text, which is what was asked for.
- **It is a setting of the window** (`typedDigits`), kept with the others, the same for every open file. Unlike the direction mode it is not about one file but about the keyboard.
- It does nothing while a text is being composed by an input method.

**Why:** "sometimes it is hard to switch in the system, so we want it at hand in the editor itself".

**In the code:** `packages/core/src/digits.ts` (the conversion), `packages/editor/src/digits.ts` (typing), `westernDigits` in a format's module. **Tested on Windows and Chromium only (D-028):** `e2e/digits.spec.ts`.

## D-056 A command writes the direction of a text into the file, on the user's word

**The worry behind it:** what is edited must show the same when the file is opened elsewhere, "not arranged only in the editor's window". The answer has two halves:

- **Rasf changes nothing in a file to show it** (D-008). The text is stored in the order it was typed, which is what every program expects; nothing is lost or rearranged.
- **But a text file carries no direction.** Each program decides for itself how to lay a line out. A browser follows the `dir` written in the page; Notepad, a chat program, and a browser with `dir="auto"` go by the first letter, so they show `Windows هو النظام الأكثر استخداماً.` from the left, with its words out of order, where Rasf shows it right (D-051). No editor can change what another program does with the same bytes. The standard remedy is in the file itself: a direction mark before the text.

**The command, "Write the direction of this text into the file"** (Ctrl+Shift+D, the "…" menu, the command box):

- It writes one right-to-left mark (U+200F) before the first character of the text the caret is in, or a left-to-right mark (U+200E) when that text reads left to right. In plain text and Markdown the text is the line, after its indentation and its list marker; in JSON, XML and YAML it is the string or the text the caret is in, so the mark goes inside the quotes. With the caret in the structure nothing is written, and the notice row says so.
- Two more commands in the command box ask for one mark or the other, whatever the order the text is shown in. A mark that is there and says the opposite is replaced.
- **It is an edit like any other:** the file becomes unsaved, one undo takes it back, and the notice row says what was written and why. Asked twice, nothing more is written.
- **The mark is an invisible character like those of D-043:** counted in the status bar, listed and removable in the list of invisible characters, drawn as a marker when markers are shown.
- Inside a JSON, XML or YAML value the mark is part of the value. That is what the standards recommend for a translated string that starts with a placeholder or a Latin word, but it is a change to the data, which is why it is never done unasked.

**Not done:** a warning on every line that another program would lay out differently. In a translation file that is most lines; the command is there when it is wanted.

**Tested on Windows and Chromium only (D-028):** `e2e/direction-mark.spec.ts`.

## D-057 In Arabic text the sign of a number is drawn on its right

It turns round a row of D-027 and a line of D-052.

**How it came about.** D-027 made a number with its sign (`-15`, `+12`) a unit that reads as typed, so the sign was on the left of the digits. In the review of Part 1 the sign was reported wrong and said to belong "on the left of the number"; it was on the left already, so only Arabic-Indic digits were changed (D-052). A later remark said "the minus and the plus are still on the left of the numbers", with a picture in which they were on the left. The two remarks could not both be meant, so the same six lines were drawn by the app both ways, and the choice was: **on the right.**

**The rule:** in text read from the right, a number with its sign and nothing more (`-5`, `+40`, `-1,250.50`, `-٥`) is left to the Unicode rules. They draw the sign on the right of the digits, where a reader from the right meets it first. It is also what other programs show for Arabic text.

- **A percent sign stays after its digits,** as in `95%`: of `-15%` the unit is `15%`, and the minus alone is the sentence's.
- **Not touched:** the plus that opens a phone number (`+966 50 123 4567` is one unit and reads as typed), dates, ranges (D-052), an amount with its currency sign (`$1,250.50`), an option (`--save`).
- **In text read from the left** a number keeps its sign in front, as typed. So does a number of the structure in a mirrored JSON line (Right mode): it is syntax, not a sentence.

Of the 100 MIX lines two changed: `درجة الحرارة -15` and `معدل النمو +12` have no unit now.

**Tested on Windows and Chromium only (D-028).**

## D-058 Home, End and a click beside the text go to the two ends of the line on screen

Changes the third point of D-034.

**What was seen**, on lines of `scenarios/files/text/mixed-lines.txt`: End in `نظام 11 Windows` stopped at the right end of "Windows", "neither at the start of the line nor at its end"; End in `int x = 5; // عدد العناصر` stopped at the left end of the Arabic words. Both were the last character as written (D-034), which is drawn in the middle of the line when the line ends with a word of the other direction.

**The rule:**

- **Home puts the caret at the start of the line on screen and End at its end,** as the line reads: a line read from the right starts at its right end and ends at its left end. It does not matter what the line starts or ends with, nor which side the lines are moved to (D-051): the three modes give the same.
- In the text these are still the first and the last position of the line. A position at the end of a line can be drawn in two places when the line ends with a word of the other direction: at the end of that word, or at the end of the line. Home and End take the place of the line.
- **A letter typed there appears where its own direction puts it.** After End in `نظام 11 Windows`, an Arabic letter appears at the caret, at the left end; a Latin letter joins "Windows", and the caret follows it.
- **In JSON, XML and YAML too.** In `مفتاح: قيمة` Home is at the left end of the line, which reads from the left, not inside the Arabic key. (A click on a value still puts the caret inside the value, D-034.)
- **A click or a drag beside the text of a line,** in the room on either side, takes the end of the line on that side of the screen. The editor itself went by the direction of the whole view there: beside a left-aligned Arabic line, a point on the left was taken for the START of the line. So a drag down the left edge of left-aligned Arabic lines left its last line out.
- **Shift with Home and End** selects up to those ends (D-053).
- In a wrapped line Home and End stop at the start and the end of the row first, as before.

**One of the four examples reported is as it should be:** in Right mode, Home in `t("مرحبا", "عالم")` goes to the left end. That line reads from the left (it starts with a Latin letter and has as many Latin words as Arabic ones), so its start is its left end wherever it is moved to. Another could not be made to happen: End in `أحمد, Sara, محمد, John, فاطمة` goes to the left end, the end of the line, in the three modes.

**Tested on Windows and Chromium only (D-028):** `e2e/caret.spec.ts`, the reported lines in the three modes.

## D-059 A setting for what decides the side of a line in Auto

The rule for the side is one of the user's settings, the default being what was agreed, with other clear choices beside it.

**Settings, Direction, "In Auto, a line starts from":**

| Choice | What it does |
|---|---|
| **The side it reads from** (default) | D-051: a line that reads from the right starts from the right, also when it begins with a Latin word, a number or a sign. |
| **The right only if it begins with an Arabic letter** | The rule proposed in the review of Part 1: right when the first character of the line is an Arabic letter, or a number that an Arabic letter follows (`2026 كان`, `100% من`); left for everything else: a Latin letter, a sign, a bracket, a quote. |

- **Only the side moves.** The order a text reads in comes from the text under both choices (D-051): with the second, `Windows هو النظام الأكثر استخداماً.` starts from the left and still reads from the right. Each choice is shown in Settings on the same three sample lines.
- **In Auto only.** Left and Right decide the side themselves. JSON, XML and YAML are not touched: their lines are structure.
- **In Markdown** the first character is that of the text of a block, after the marker of a heading, a list item or a quote; the preview follows.
- It is a setting of the window (`autoSide`), the same for every file, kept with the others.

**Why a setting and not one rule:** the second rule was option C when the rule of D-051 (option B) was chosen; both were then wanted at hand. Two rules that differ only in where a line is put, never in how it reads, can live side by side without confusing what a text says.

**Tested on Windows and Chromium only (D-028).**

## D-060 A switch for the language that typing gives; the flag on the caret shows it

Changes the flag of D-034.

**The request:** "usually in editors the user selects either English or Arabic and must change it explicitly each time, but here we need 3 modes: auto (the default), same as the numbering: if the cursor is in an English word the user automatically writes in English, if it is in an Arabic word it will automatically write in Arabic; strict Arabic; strict English." And for the flag: "by the language that will be written, not by the text it is over, to be clearer for the user and more practical."

**The switch** is in the strip, between the direction switch and the digits switch, with three choices. English is on the left and Arabic on the right in both interface languages. It is also in Settings (Editing) and in the command box, and it is a setting of the window (`typingLanguage`), the same for every file.

| Choice | What a letter key writes |
|---|---|
| **English** (`EN`) | Latin letters, whatever language the keyboard of Windows is set to |
| **By the place of the caret** (the default, a caret) | Inside a word, the language of that word. Where the caret touches no word, what the keyboard gives, as in every program |
| **Arabic** (`ع`) | Arabic letters, whatever language the keyboard of Windows is set to |

- **"Inside a word"** means: the letter just before the caret (its marks are passed over) is a letter of that language; or no letter stands before the caret and the one just after it is. So the end of a word still belongs to the word, and so does its start after a space.
- **Where the caret touches no word** (after a space, in an empty line, beside a number or a sign) the keyboard of Windows decides, as it is. This was chosen of the two options shown (the other was to keep the language of the last word).
- **A change of the keyboard's language by the writer's own hand wins.** After Alt+Shift in the middle of typing (`ال`, then English for `API`, then Arabic again for `ات`) the keyboard decides, also inside a word, until the caret is moved somewhere else. Without this the editor would overrule the one thing the writer did on purpose. It counts only when something was typed since the caret last moved: a keyboard left in the other language from before is not such a change.
- **The whole keyboard follows, not only the letters.** A key is known by its place on the keyboard, and what is written is what the Arabic (101) keyboard or the US keyboard of Windows has at that place, with and without Shift: inside an Arabic word on a keyboard set to English the key of `,` writes `و`, as it would after a change of language by hand. Caps Lock gives capitals when English is written.
- **A key is written anew only when the keyboard is plainly in the other language:** it gave what the other language's keyboard has at that place, or a letter of the other language. A keyboard already in the wanted language is never overruled, whatever its layout (a French or a Persian one keeps its own letters).
- **Never touched:** digits, the space, Enter and every key that writes the same in both; shortcuts with Ctrl, Alt or the Windows key; text from an input method, a dead key or the touch keyboard; a paste.
- **What the editor writes for a key is typing:** the digits switch (D-055), the pairing of brackets and quotes (D-033), a selection of several pieces (D-053) and undo treat it as a typed character.
- **The language of the keyboard in Windows is never changed.** The mark of it in the status bar still says what Windows is set to. (Superseded by D-098: the mark shows the language typing gives.)

**The flag on the caret** now points the way of the language that the next letter will be in: left for Arabic, right for English. That is the switch when it is on Arabic or on English; by the caret, the word the caret touches, or else the keyboard as last seen (in a pressed key, or as the desktop program reports it). Only when nothing of this is known yet (no word at the caret and no key pressed since the window opened) it falls back on the text at the caret, as in D-034.

**Why:** in mixed text the writer changes the keyboard's language every time the caret goes into a word of the other language, and types the wrong letters when that is forgotten. The word under the caret already says which language is meant. A flag that shows the language to be typed answers the question the writer has before pressing a key; the direction of the text under the caret can be seen in the text itself.

**Known limits.** The two keyboards are the Arabic (101) and the US keyboards of Windows; a letter of another Arabic-script or Latin keyboard is not produced. "English" stands for every Latin-script language. A word in a third script (Greek, Cyrillic) counts as English.

**Tested on Windows and Chromium only (D-028):** `packages/core/test/typing.test.ts`, `e2e/typing.spec.ts`. A keyboard set to Arabic is played in the tests by a key event that carries the Arabic letter; the real change of language in Windows was not tried in these tests.

## D-061 In the reading order a Latin name is not an English word

From a remark on scenario 1.24; chosen from a picture of the options. Changes one line of D-051. On screen only (D-008).

**What was wrong.** `iPhone 17 Pro الجديد` is an Arabic phrase ("the new iPhone 17 Pro"). D-051 counted the words: two Latin against one Arabic, so it was laid out left to right, and an Arabic reader met «الجديد» first.

**The rule now.** In a text that starts with a left-to-right letter the words are still counted, but:

- **A Latin word that holds a capital letter or a digit is a name, and is not counted:** `iPhone`, `Pro`, `S25`, `PDF`, `Office`, `Node.js`. So `iPhone 17 Pro الجديد`, `Samsung Galaxy S25 Ultra باللون الأسود` and `Microsoft Office 365 مجاناً` read right to left.
- **A name is told by its shape alone.** There is no list of names and nothing is guessed. Written in small letters (`iphone 17 pro الجديد`) the same words are counted as words.
- **A name right before an English word in small letters is part of an English phrase, and is counted:** `Welcome to`, `The word`, `Arabic content`. A number between the two does not part them (`Python 3 is`). Without this an English sentence with a three-word Arabic name in it (`Welcome to المملكة العربية السعودية today`) would have turned over. This line was added while writing the rule; the eight lines of the picture read the same with and without it.
- Everything else of D-051 stands: a text that starts with an Arabic letter stays Arabic; as many of each means left to right; placeholders, tags and addresses are not words.

**What changed on screen.** A short label of one capitalised word and Arabic (`System (النظام)`, `PDF ملف`) now reads right to left; it was a tie before. A list of names joined by an Arabic "and" (`C++ و C# و F# و .NET و Node.js`, scenario 1.15) reads right to left: `C++` first, on the right. Of the 100 MIX lines none changed.

**In the code:** `readingOrder` in `packages/core/src/direction/natural.ts`.

**Why:** «آيفون الجديد وليس الجديد آيفون». In Arabic writing a foreign name inside a sentence is common and an English sentence around one Arabic word is rare; and a name is the one kind of Latin word that says nothing about the language of the sentence it stands in.

**Tested on Windows and Chromium only (D-028):** `packages/core/test/direction-engine.test.ts`, `packages/formats/test/regions.test.ts`.

## D-062 An element on one line is one unit, drawn as it is written; XML in Right is moved

From remarks on scenarios 1.28 to 1.32, a line of `article.xml` and a picture of typing in Right mode; chosen from a picture of the options. Changes how D-031 and D-050 draw tags, and what D-051 says Right does in XML. On screen only (D-008): a browser or another editor gets the same bytes.

**What was wrong.**

- Inside an Arabic sentence each tag was a unit of its own, in sentence order: `<b>الشروط</b>` was drawn `</b>الشروط<b>`. That is the order an Arabic reader meets them in, and it is what D-031 chose. Seen in real files it read as closed before it was opened: "the opening and the closing are the wrong way round".
- A tag joined the Latin text touching it into one unit. In `9:00 AM<br/>وينتهي` the tag stood on the far side of the time, and a space typed between the two parted them, so the tag jumped to the other side.
- In Right mode the lines of XML ran right to left with nothing to hold a tag together: `<string name="welcome">` lost its `<`, `dir="rtl"` was drawn `"rtl"=... dir`, and a typed `<` was drawn `>`.

**The rule now.**

- **An element whose two tags are on one line is one left-to-right unit,** inside text read from the right: the opening tag on the left, the closing tag on the right, as it is written in every editor. A JSON or YAML value, plain text, a CDATA section, a Markdown paragraph, XML text.
- **What the element holds is, when it reads right to left, one island inside that unit,** spaces included, with its own units (a date, a placeholder, another element). Text that reads left to right (`<u>JSON</u>`) or has no letter (`<xliff:g id="n">%1$s</xliff:g>`) needs none. One element and nothing else inside another (`<b><i>نص</i></b>`) is one unit with one island.
- **The sentence keeps its order.** `اضغط <b>حفظ</b> ثم افتح` still reads from the right; only the piece from `<b>` to `</b>` is laid out left to right.
- **A tag whose partner is not on its line stays a unit by itself,** as before. So does a tag that closes itself (`<br/>`). In XML an element that goes over a line break is not part of a sentence at all (D-031).
- **A tag or an element never joins what is beside it.** The pieces of a sentence stand in the order they are written in, with or without spaces between them: `9:00 AM`, then `<br/>`. Before, a unit took the Latin text touching it. The price: an English phrase with a tag in it, inside text read from the right (`second line <b>x</b>` on a later line of an Arabic paragraph), is laid out piece by piece from the right.
- **The caret.** What an element holds takes typing at its two ends, as a value between quotes does (D-034): a click at its left end on screen, on the letter or on the tag beside it, is the end of its text. The arrow keys stop once at every place on screen, the same places both ways (cases CB-14 to CB-18 in `docs/caret.md`). Where a tag touches a number or another tag, one place on screen belongs to more than one position and the arrows give it to one of them; every position is still reached, one way or the other.
- **In text read from the left nothing changes** (D-050): tags are not islands there.

**XML in Right mode.** Every line reads exactly as in Auto and starts from the right; its indentation is on the right, and the line numbers too. Nothing is mirrored: a tag reads one way only. JSON and YAML still mirror their structure in Right (D-022, D-051); a format says which of the two it does (`rightMode` in its module).

**In the code:** `findUnits`, `pairTags` and `insideElement` in `packages/core/src/direction/units.ts`; the XML tree gives its elements through `collect` in `packages/formats/src/regions.ts`; a region may be `inner`; `packages/editor/src/direction.ts` (`innerMark`, the indentation of a moved line) and `caret.ts` (`nested`).

**Why:** the remark on 1.28: «المفروض الفتح والإغلاق يكون بالعكس». People who edit these files read a pair of tags from the left in every other tool; the sentence around it is what must read from the right.

**Tested on Windows and Chromium only (D-028):** `packages/core/test/direction-engine.test.ts`, `packages/formats/test/xml.test.ts`, `e2e/elements.spec.ts`, `e2e/arrows.spec.ts`.

## D-063 Home is the edge on the side a line starts from, End the other edge

From remarks on scenarios 2.3, 2.6 and 2.8. Changes the first point of D-058.

**What was wrong.** D-058 put Home at the start of the line "as the line reads": on an Arabic line at its right end, wherever the line was. In Left mode that line stands at the left edge of the window and Home went to its far end; in Right mode an English line did the same the other way round. Home and End were reported "reversed" on a line moved by hand, and selecting "from the start of the line" started from the wrong end. D-058 had answered one such example ("as it should be"); tried by hand it was not.

**The rule now.**

- **Home goes to the edge of the line on the side its lines start from, End to the other edge.** In Left mode Home is always the left edge and End the right edge; in Right mode Home is the right edge; in Auto the side is the line's own (the right for a line read from the right, or what the setting of D-059 says). What order the text reads in does not matter, nor what the line starts or ends with.
- In the text these are still the two ends of the line. On a line moved to the other side Home is therefore its last position: an Arabic line in Left mode has its end on the left.
- **Shift with Home and End** selects from the caret to those edges: what is between the two places on screen (D-053).
- **In a wrapped line** they stop at the edge of the row first. **Pressed again there,** Home goes on to the first row of the line and End to its last row, at the same edge. Before, the second press did nothing (the remark on 2.8); D-058 only said they stop at the row first.
- A click or a drag beside the text is as in D-058. Measured again for this decision: on moved lines a drag selects exactly what the mouse passes over, in the three modes; what was seen in 2.6 was the selection made from Home.

**In the code:** `lineEdgeHead` in `packages/editor/src/caret.ts`; `lineSide` in `direction.ts` says which side a line on screen starts from.

**Why:** Home must always go to the start of the line, on the right when the lines are on the right and on the left when they are on the left, and End to its end, whatever the direction. The edge the lines are flush with is what the eye takes for their start.

**Tested on Windows and Chromium only (D-028):** `e2e/caret.spec.ts`.

## D-064 Markdown: the marker of a line follows the side; code and the front matter go to the right in Right

From remarks on scenarios 1.42, 1.43, 1.48 and 1.49 and on Part 1, section E. Changes D-032 and two lines of D-051. On screen only (D-008).

**What was wrong.** D-051 made Left and Right move every line and reorder nothing. In Markdown that kept the marker with the order of its text: in Left an Arabic heading stood at the left edge with its `#` on the right of its words, away from the start of the line; in Right an English heading had its `##` on the left of its words. And code blocks and the front matter stayed on the left in Right mode, "still on the left" after the user asked for the right.

**The rule now.**

- **The marker of a heading, a list item, a task and a quote is the first thing of its line, on the side the line starts from:** on the left in Left, on the right in Right, and in Auto on the side of the block's own text (D-051, D-059). `#` and `-` must always be the first thing, on the right when the lines are on the right and on the left when they are on the left.
- **The text after the marker keeps its order.** It is a piece of content of its own: an Arabic heading in Left mode is `#`, then its words reading from the right. Nothing is reordered inside a text (D-051).
- **A table follows the side too:** its first column is on the side the lines start from, in every row.
- **In Right mode code blocks start from the right.** Each line of code still reads from the left, and the indentation of the code is on the right. **The front matter is mirrored** as a YAML file is in Right mode (D-022): its keys on the right. In Left and in Auto both start from the left, as before. Even code must go to the right when Right is pressed; the front matter must follow the alignment.
- **The option "Markdown lists: each item on its own side" is removed,** with its setting and its code (not needed). A whole list has one side, from its first item. A stored setting of that name is ignored.

**A space at the end of a line stays in its text.** Found while making this: white space at the very end of a line is laid out by the browser in the direction of the line, wherever it was typed (rule L1 of the Unicode bidirectional algorithm). After an Arabic text in a line that runs the other way, a typed space appeared at the far end of the line and the caret jumped there until the next letter was typed. That was already so for an Arabic YAML value without quotes at the end of its line; with the rule above it would have been so for every Arabic heading and item in Left mode. Two changes, both on screen only:

- White space after a piece of content, up to the end of its line, belongs to that content (for the parser a YAML value ends at its last letter).
- The style sheet draws a mark of the line's own direction after every line that is not empty, so the space is no longer the last thing of the line. The mark is not in the document: it is not selected, not copied and never saved.

**In the code:** `findBlocks` in `packages/formats/src/regions.ts` (a block's `direction` is the direction its lines run in; `order` is the order of its text, where that differs; `mirroredBlocks` in a format module); `emitRun` there for the white space; `packages/editor/src/theme.ts` for the mark. The editor's own code did not change: a line takes the direction of its block, as before.

**The preview** still shows every block on the side of the mode with its text in its own order; its lists, tables and code are the work of D-065.

**Why:** a marker is structure, like the key of a JSON line: it says what the line is, and the eye looks for it at the edge the lines are flush with. Code and the front matter were kept on the left to protect them from being reordered; moved as they are (code) or mirrored as their own format is (YAML), nothing in them is reordered.

**Tested on Windows and Chromium only (D-028):** `packages/formats/test/markdown.test.ts`, `packages/formats/test/modes.test.ts`, `e2e/markdown.spec.ts`, `e2e/modes.spec.ts`, `e2e/scenarios.spec.ts`.

## D-065 Markdown preview: three looks, the side for everything, links that open, pictures beside the file

From remarks on Part 1, section E, and choices made from pictures. Changes four points of D-044; the rest of D-044 stands (no library, nothing from the file read as HTML, nothing fetched from the internet unless asked, the two sides move together).

**Three looks, a setting.** The preview should be "beautiful, attractive, modern and easy to read", in the colours of the interface, with one colour kept as a choice. Two coloured looks were drawn; all three are choices, Calm the default.

- **Calm** (the default): headings in the theme's colour for headings, a short line under the title; a table with a line between its columns, a tinted heading row and striped rows; a code block in a frame with the name of its language on it; ticked and unticked boxes; a shaded quote; the front matter as a small table of keys and values.
- **Rich:** a line under the title and a bar beside the other headings; a code block in the colours of the window's frame (dark on a light theme); a heading row of a table filled with the accent; numbers of a list in circles; the front matter as a card with its title and its tags.
- **One colour:** as before this decision, with the two things below.
- The setting is `previewLook` (`calm`, `rich`, `plain`), in Settings under Look. Every look takes its colours from the theme; a test checks headings, links, code and table headings at 4.5 to 1 in the ten themes, for Calm and Rich.
- **In every look the front matter is read as keys and values** when it is a plain list of them, each on one line (`title: عنوان`, `tags: [a, b]`); each value in its own order, the items of a list in brackets each by itself. Anything more (a value over several lines, a list with dashes, a nested map) is shown as written.

**Everything follows the side.** D-044 moved each block to the side of the mode by aligning its text. A list then had its text on the left and its markers still on the right, a table kept its column order, and code never moved. Now, as in the source (D-064): the markers of a list, the bar of a quote and the columns of a table stand on the side their block starts from; every text (a paragraph, a heading, the text of an item, a cell) reads in its own order and starts from that side; **a cell of a table reads in the order of its own text,** as in the source. In Right mode a code block starts from the right, each line still reading from the left with its indentation on the right, and the front matter has its keys on the right. In Auto and in Left, code and the front matter start from the left.

**A click on a link opens it.** Only a web address (`http`, `https`) or an e-mail address, in the system's browser or mail program; Enter on a link does the same. A link to anything else (a file beside this one, a place in the page, a script) is only shown, and a click on it is a click on the page: the caret goes to its place in the source. D-044 said links are shown and never followed; the page itself still goes nowhere, and a link still has no destination of its own in the page.

- In the desktop app the address is handed to the system as one argument of a program that opens addresses; no shell reads it, and the Rust side checks again that it is a web or an e-mail address with no space or quote in it (`apps/desktop/src-tauri/src/outside.rs`). No plugin was added.
- In a browser tab it opens a new tab that knows nothing of this page.

**A picture stored beside the file is shown at once in the desktop app** (D-044 left it for the desktop work). The page names the open file by its number and gives the address as written in the file (`images/logo.png`); it still never sends a whole path of its own (D-020). The Rust side looks from the folder of that file, reads only a file with the ending of a picture, up to 24 MB, and gives its bytes; the page shows them as a `data:` address, which the content policy already allows. A picture that is not there says so. In a browser tab the page cannot read beside a file; the placeholder says the picture is shown in the desktop app. **A picture on the internet still waits for its button:** opening a file never makes the app call a site.

**In the code:** `packages/formats/src/preview.ts` (the front matter as entries, the order of a cell); `apps/web/src/app/preview.ts` (sides, code on the right, the front matter, links, pictures; `PreviewHost`); `apps/web/src/style.css` (the looks); `openLink` and `readPicture` on the page's host.

**Known limits.** A link to another file is not opened in Rasf, and a link to a heading does not scroll to it. A picture beside a file that was changed on disk is read again only when the preview is opened again. The real opening of a link by Windows and the reading of a real picture file were built and unit-tested (`cargo test`), and played in the browser tests through a stand-in for the desktop host; they were not clicked by hand in the real window.

**Tested on Windows and Chromium only (D-028):** `packages/formats/test/preview.test.ts`, `e2e/preview.spec.ts`, `e2e/desktop-files.spec.ts`, and the Rust tests of `outside.rs`.

## D-066 The desktop window opens with the files of the last session

Before this the app did not open as it was closed, with its tabs: D-039 kept the window's place, the recent files, and unsaved work after a crash only. Extends D-039.

- **What comes back:** the files that were open, in the order of their tabs, with the one that was in front in front. Each is read from the disk as it is at that moment: if another program changed it while the app was closed, the new content is what opens.
- **Each file comes back as it was looked at:** in its direction mode (Auto, Left, Right), with the caret where it was (or at the end, when the file is shorter now).
- **What does not come back:** a tab that was closed; a file that is no longer there (left out, and nothing is said; superseded by D-096: its tab stays, struck through); a new file that was never saved, which has no place on the disk. Unsaved work is not kept by this: closing the window still asks about it (D-039), and after a crash the recovery of D-039 puts it back, into the tab this decision reopened.
- **A file opened from outside at the same start** ("Open with", a file given to a second start) opens after them and ends in front.
- **A setting turns it off** ("Open the files of the last session at start", in Settings under Editing, on by default). It is shown only where the host keeps a session: the desktop app. A browser tab cannot reopen a file by itself, and has neither the feature nor the setting.
- **The page still never holds a path (D-020).** It tells the host which of its open files are open, by their numbers, with a short text of its own for each (the mode and the caret). The Rust side looks the paths up and keeps them in `session.json`, beside `recent.json`; at the next start it gives back numbers. The list is written a moment after it changes and once more when the window closes, so a crash loses at most the last second.

**In the code:** `apps/web/src/app/session.ts` (`#reopenLast`, `changed`); `lastSession` on the page's host; `save_session` and `load_session` in `apps/desktop/src-tauri/src/lib.rs`, the file in `storage.rs`.

**Why:** people leave a set of files open for days; finding them again one by one each morning is work the app can do.

**Not tried by hand in the real window:** closing and starting the desktop app. The Rust side is unit-tested (`cargo test`), and the page is tested through a stand-in for the desktop host, where a reload of the page is a new start.

**Tested on Windows and Chromium only (D-028):** `e2e/desktop-files.spec.ts`, the Rust tests of `storage.rs`.

## D-067 The strip's three switches are three groups of the same build

The remark that led to it: "the tools need to be better ordered; now they are not clear or obvious to the user; we need more consistency in the icons and their sizes, and to make what they do easier to understand". Chosen from three pictures made with the real app: A, with the chosen item made quieter. "A line under it" was tried first, then "a lighter ground, without a line under it". Changes the look that D-054, D-055 and D-060 gave the switches; what each switch does is as they say.

- **Three groups of one build.** The side the lines start from, the typing language, the digits: each is a soft block that holds a sign saying what the group is about (lines set to one side, a keyboard, a number sign), then three choices of the same height and type size.
- **The middle choice reads "Auto" in all three:** each line on its own side; the language of the word the caret is in; digits as the keyboard gives them. The outer choices read `Left` and `Right`, `EN` and `ع`, `123` and `١٢٣`.
- **The choice made is clear and quiet:** the full colour of the text on a ground a little lighter than its group. No line under it, no weight.
- **The choices keep their places on screen in both interface languages** (Left on the left, `ع` and `١٢٣` on the right), as before. The sign leads its group: on the left in the English window, on the right in the Arabic one.
- **Sizes:** one size for the icons of the tools (21 px), one for the signs of the groups (18 px). Every tool and every choice says its name when pointed at, a tool with its shortcut; a sign says the name of its group.
- **A narrow window folds the groups into buttons,** one after the other while the strip does not fit: the digits first, then the typing language, the direction last. A folded group is one button with its sign and the choice made; it opens a menu of the three choices, each with a line that says what it does. Narrower still, the folded buttons show their sign alone. The tools give way after that, as D-054 says.
- **Keyboard and screen reader as before:** each group is a radio group, the arrow keys move inside it; a folded group is a button that opens a menu.

**In the code:** `apps/web/src/app/app.ts` (`StripSwitch`, `#fitStrip`, `#openSwitch`), `.switches` and `.seg` in `apps/web/src/style.css`, `hint` on a menu item in `overlays.ts`.

**Why:** the three switches were drawn three ways (words with a line, letters, small pictures), so nothing said they were the same kind of thing, and a small picture alone did not say what it switched.

**Tested on Windows and Chromium only (D-028):** `e2e/strip.spec.ts`.

## D-068 The Diriyah theme takes the place of Desert

The request: "I want to change the Desert theme into one that speaks of the mud houses of Najd (see the picture); propose several designs, like the pattern of the Sadu theme (the line), but it must be very beautiful; propose several fitting names too". Four designs were built in the app itself, each light and dark: the stepped crowns, plain triangles, the wall with its openings, the painted door. Chosen: **A, the stepped crowns**, and of five names **Diriyah (الدرعية)**. Changes the list of families of D-045.

- **The frame is the mud wall** (`#c9a16e`; deeper since D-070), and under the strip runs a row of the white stepped crowns that top a Najdi roofline, as on the edge of a roof: the family's ornament, as the woven band is Sadu's. **The file is the white of gypsum** (`#faf4e8`).
- **The accent is the green of the palms.** Keys and tags take the colour of baked clay, numbers and links the blue of the painted doors, attribute names and code an ochre.
- **By night** the same wall in the dark, the crowns pale, the accent the light of a lamp.
- **It takes Desert's place** in the picker, fifth. A stored choice of Desert opens as Diriyah. Colours a user had picked for kinds of token in Desert are not carried over: they were picked on other backgrounds.
- The app icon stands on its own ground in the light version (a light frame) and alone in the dark one, by the rule of D-049.

**In the code:** `diriyahLight`, `diriyahDark` and `crowns` in `packages/editor/src/themes.ts`; `RENAMED` in `apps/web/src/app/settings.ts`.

**Tested on Windows and Chromium only (D-028):** `packages/editor/test/look.test.ts` (the contrast promises hold for it as for every theme), `apps/web/test/settings.test.ts`, `e2e/themes.spec.ts`.

## D-069 The Fields view: every value is a box in its place

Moved into version 1, before the content-focused mode (D-071). The idea, from early on: each piece of content shown as a box, like a field in a form, and typed in like a plain field. Display only, as D-008 asks.

**How it was chosen.** Two shapes were drawn from the lines of the real editor, for JSON and for XML: A, a form with the keys in one column; B, the file as it is, with a box around each value. The verdict: "A is beautiful but hard to apply in files with many attributes on one line, such as XML and HTML; so B is closer, but it must be smooth and clear, and the boxes need not always be very long; how do we make the width of the boxes fit each entry?" Three rules for the width were then drawn; the one built is "as wide as its text". Two remarks on the first build changed what a field is: "make all the fields fillable, not some of them" (numbers and truth values had no box), and, on a sentence with tags inside it, "there is more than one field in this picture, not one".

- **For JSON, YAML and XML.** A tool in the strip (two boxes, shown only for these formats), a command and Ctrl+Shift+L turn it on and off. Off by default. It is a setting of the window (`showFields`), the same for every such file, remembered.
- **Every value is a field, whatever it holds:** a JSON string, number, true, false or null; a YAML scalar, in quotes or not, and the lines of a block; the value of an XML attribute; every piece of text between two XML tags, and the inside of a CDATA section. A key, a tag, a comment and blank layout are not.
- **A sentence with tags inside it is several fields:** each piece of text between two tags, the text of each tag inside it and each attribute of those tags is a field of its own. The tags stand between the boxes as they are written, and the sentence still reads in its own order: the boxes are inside the sentence's island.
- **The place of a value that is not there is a field too:** between the two quotes of `""`, between the two tags of an element with nothing in it, and after the colon of a key with nothing after it (JSON `"id": ,`, YAML `title:`). It is drawn as an empty box, and the caret stands inside it. In YAML the first text typed after a bare colon is written after a space.
- **A box is as wide as its text,** with a least width (five characters) so that a short one can be seen and pointed at. It grows while it is typed in. When it is wider than what is left of its line it takes a row of its own, and at the width of the line its text wraps inside it. The quotes around a value stay where they are, fainter.
- **The box the caret is in stands out:** its edge in the accent colour and a soft ring. The others have a hairline edge and the faintest tint.
- **Typing happens inside a box only.** A key, a paste, a cut, a drop or Backspace anywhere else writes nothing: the structure of the file cannot be broken from this view. When text was typed or pasted outside a box, a notice says so once ("In the Fields view you type inside the boxes only. To change anything else, switch the view off."). Backspace at the start of a box and Delete at its end stop there, with no notice.
- **What would end a value is written in its escaped form:** in a JSON string and in a YAML string in double quotes, a quote, a backslash and a line break are written `\"`, `\\` and `\n`; in YAML single quotes a quote is doubled; in the value of an XML attribute its own quote and `<` are written as entities; in XML text `<` is written `&lt;` (a tag is structure, and is typed in the source). In a value on one line without quotes, a pasted line break becomes a space. Text being composed by an input method is left as it comes.
- **The keys:** Tab goes to the next field and selects its text, Shift+Tab to the previous; Enter goes to the next (it never breaks a line here). Typing over a selected field replaces it, as in a form. Home and End stop at the two ends of the field's text, and go on to the edge of the line when pressed again. Ctrl+A selects the text of the field, and the whole file when pressed again.
- **Tools are not typing:** replace in the find row, a fix of a flag, the command that writes a direction mark, undo and redo work everywhere, as with the view off.
- **Direction, the caret and selection inside a box are those of the source.** A box whose text is one island (a JSON string, an Arabic value) is that island with a frame; a box inside a sentence is a frame inside the sentence's island. Nothing about direction is decided again for the view, and the three modes move the lines with their boxes.
- **The file is never changed by the view** (D-008): open, turn it on, save gives the same bytes.

**Left for later:** the heavier "structured editing" (a tree, adding and removing keys from the view), and a box for a YAML list item with nothing after its dash and for a hole in a JSON list (`[1, , 3]`). Text made only of character references (`&#1605;&#1585;`) has no box: it holds no text node.

**In the code:** `fields` in a format's module and `findFields` in `packages/formats/src/fields.ts` (what is a field; no browser); `packages/editor/src/fields.ts` (the guard on typing, the escapes, the keys); the boxes are drawn with the regions in `packages/editor/src/direction.ts` (`withFrame`, `plainField`, `EmptyField`); the look in `theme.ts`; `toggleFields` in the app.

**Why B and not a form:** a form needs one value per line. A line of XML with four attributes has four values, and a form would have to tear the line apart; with boxes in place every file keeps its shape and the view is the same for all three formats.

**Not tried by hand in the real desktop window.** **Tested on Windows and Chromium only (D-028):** `packages/formats/test/fields.test.ts`, `e2e/fields.spec.ts`, and the view was run over every ready JSON, XML and YAML file of the scenario pack (no error, the same bytes).

## D-070 Diriyah: a deeper wall, larger crowns, the texture of mud plaster

Changes the look that D-068 gave the theme. On seeing it in the app, with a photo of a mud citadel in full sun: "make the brown darker, close to this; can a mud effect be added as a texture? Show me options before adding it; and the stepped triangles would be better larger, to be clear: now they are very small." Options were drawn in the app: three walls with crowns of two sizes, and four textures (grains, straw, courses, the sweep of a hand). Chosen: **the second wall, with the straw texture**.

- **The wall is a deeper brown** (`#b5804a`, from `#c9a16e`), close to the sunlit mud of the photo. The words on the strip are nearly black-brown (`#1a0e06`) so that they keep the contrast every theme promises (5.5 to 1 for the quieter words).
- **The crowns are twice as large:** 18 px high, each 36 px wide, so the steps can be counted. They are drawn with no ground of their own: the wall shows between them.
- **The frame has the texture of mud plaster with chopped straw:** short pale strokes every way and a few dark grains, faint. It is on the frame only (the strip, the row of tabs, the band, the status bar); the file, the settings sheet and every page keep a plain ground, so nothing is harder to read.
- **A theme may now carry a texture** (`window.texture`), as it may carry a band: a small picture, repeated. It is data: the places of the strokes come from a small generator with a fixed start, so it is the same picture every time and holds nothing but strokes and grains.
- **The dark version** has the same crowns and the same plaster at half its strength.

**In the code:** `strawPlaster` and `crowns` in `packages/editor/src/themes.ts`; `--chrome-texture` in `apps/web/src/app/app.ts` and on `.app` in `style.css`; the band has no ground of its own any more.

**Tested on Windows and Chromium only (D-028):** `packages/editor/test/look.test.ts`, `e2e/themes.spec.ts`.

## D-071 The content-focused mode waits until after version 1

The content-focused mode was to follow the Fields view (D-069), which mattered more. After the Fields view was built, the opening questions of the focused mode were asked with mockups made from what the app draws: for Markdown a quiet source, live writing (the document drawn in one pane, the marks coming back on the caret's line) or a document with a formatting row; for data files, the Fields view as it is or the content alone. The answer: **"Do not build the focus mode now; after the first version."**

Settled for when it is built:

- **Data files keep the Fields view as it is** (D-069): the brackets, quotes and commas stay in their places. The "content alone" variant is not wanted.
- **It is turned on as proposed:** one "Focus" tool in the strip, beside the Fields tool, off by default.
- **The shape for Markdown is not chosen yet.** The proposal, to be decided then: live writing, with a row of formatting buttons that write the marks for a beginner; the file stays the truth and nothing about direction is decided twice.

So it waits until after version 1.

## D-072 Typing language: beside a sign or a digit, the words around it decide

Changes one line of D-060 ("where the caret touches no word ... beside a number or a sign, the keyboard of Windows decides").

**The remark,** with a picture: in the sentence `الشرط if (a > d && c > b) يُكتب هنا كما هو.`, with the switch on Auto and the keyboard in Arabic, a letter typed right after `>` came out Arabic, "although what is before it and what is after it is English. The rule must be more exact." Two rules were offered; the first was chosen.

- **Beside a sign or a digit:** when the caret touches no word, and the character just before it or just after it is a sign or a digit, the editor looks at the nearest letter before the caret and the nearest letter after it on the same line. When both are of one language, that language is written, whatever the keyboard is set to. So `if (a >| d)` takes an English letter, and `كلمة،| أخرى` an Arabic one.
- **Otherwise the keyboard decides, as before:** when the two sides differ (`"name": |"أحمد"`), when a side has no letter (the end of a line), and between two words with only white space between them. That last case is left to the keyboard on purpose: it is where a writer puts a word of the other language into a sentence. The rule not chosen followed the neighbours there too.
- Everything else of D-060 stands: inside a word the word decides; a change of the keyboard by the writer's own hand while typing wins; the flag on the caret shows the language that will be written, by this rule too.

**In the code:** `aroundLanguage` in `packages/core/src/typing.ts`; `decided` in `packages/editor/src/typing.ts`. **Tested on Windows and Chromium only (D-028):** `packages/core/test/typing.test.ts`, `e2e/typing.spec.ts`.

## D-073 Settings is a window in the middle, with a live example beside the options

Replaces D-046 ("Settings is a sheet beside the file") and its Colours part; what the settings are, and how they are kept, is as D-036 says.

**In the last design review before the release,** with pictures of every section of the sheet, the settings were found "ugly and very bad"; they were to be distinctive, clear and easy to use, even for a new user. Twelve points came with it; those about Settings are below, each as it was built. The window was drawn first inside the app; of the two places for the example, **beside the options** was chosen.

- **A window in the middle of the app,** over the file, with what is behind it dimmed. A press beside it, Escape or its close button closes it. The Tab key stays inside it.
- **The list of its sections is on the side:** Look, Text, Direction, Editing, Language; then, apart at the foot of the list, Help and About (D-074). Each has a small sign. The section in front has its name and one line about it on top of the options.
- **A live example beside the options** shows the effect of every choice at once ("the settings that need a preview show their effect directly in an example"). It is a real editor on a small file of a kind one chooses (JSON, XML, Markdown, plain text), so the theme, more contrast, the colours of the text, the fonts and their sizes, the line height, wrapping, the side of the lines and the invisible characters are seen exactly as a file shows them. It can be typed in, to try the settings of typing. For Markdown the document is drawn under its source, in the chosen look of the preview. Each section opens on the example that shows it best (lines of text for Direction). The open files follow every change as before, behind the window.
- **The colours of the text are in Look,** not in a section of their own: a line for each kind of token with its name, how it looks, and one swatch of its colour. A press on the swatch opens the palette of that kind under its line; one palette at a time; Escape closes the palette, not the window. Each theme still keeps its own colours.
- **Corners are rounded a little,** never into pills ("not very soft, only a little"): choices are joined buttons in one frame, 5 to 7 px. Rows are even: what a setting is, and at most one short line about it, on the leading side; its control on the other.
- **Direction is said plainly, each setting with an example of what it does:** the side of the lines in new files, with three lines drawn where each would start; the line that begins with an English word, as two cards that each show that one line; the invisible characters, with a line that shows them by name, as a sign, or not at all.
- **Short texts.** The long explanations of the typing language and of the side rule are gone from Settings; what a new user needs is in Help.
- **A font is a card written in its own face.** The field for "another font on this computer" is removed. (A field under the cards came back with D-092.)
- **The two switches of typing read as in the strip:** `EN`, Auto, `ع`; and `123`, Auto, `١٢٣`. Auto is the default of both (for the digits: as the keyboard gives them, named Auto here too).
- **"Restore the original settings" keeps the language of the window:** the one who presses it reads it in that language, and chose it.
- **A narrow window:** the example gives way first (below 940 px); below 680 px the window fills the app and its sections become a row on top.

**In the code:** `apps/web/src/app/settings-page.ts`; `showSettings` and the backdrop `#sheet` in `app.ts`; the styles under "Settings: a window in the middle" in `style.css`; `SettingsStore.reset`.

**Why a window and not the sheet:** the sheet was chosen (D-046) so that the file itself showed every change. In use it was narrow: options wrapped, long hints stood beside short controls, and the colours needed a section of their own. The example beside the options gives back what the sheet was for, and shows kinds of file the open file may not be.

**Tested on Windows and Chromium only (D-028):** `e2e/settings.spec.ts`, `apps/web/test/settings.test.ts`. Not tried by hand in the real desktop window.

## D-074 Help, About Rasf, and the language asked for at the first start

Points 9, 11 and 12 of the same review. Drawn first inside the app.

- **Help** ("do we need a Help entry in the menu, for a window that explains the main things Rasf does? I think yes, and it should be easy and direct"): a section of the settings window, last but one in its list, and an entry in the menu of "…" and in the command box. One line that says what Rasf is, then fourteen short cards in three groups (Reading, Writing, Tools): each has a sign in a soft square of the accent colour, what the thing is, where it is, and its shortcut when it has one. No long text. The first build had eight plain cards; on seeing it: "some features are not mentioned, such as selection and switching between Arabic and English digits; show the Help page in a more beautiful way", and both were done.
- **About Rasf,** last in the list and in the menu, in the middle of its page and in large type ("centre it and make the type larger"): the official logo, the name, the slogan **لترصف السطور رصفاً** (in Arabic in both languages; superseded by D-080), one line that says what the app is, the version, and the licence. The version was a placeholder, `0.1.0`, until D-076 gave it one source.
- **At the first start the app asks for the language of the window,** once: a small window with the logo, the question in both languages at once (the app does not know yet which one its reader reads), two buttons, and a line that says it can be changed later in Settings. The language of the system is the one in front; Enter or Escape takes it. The answer is kept with the settings, so the question never comes again. "The first start" means that nothing was stored yet; a visit with an address that says what to show (the tests, a link to a sample) is never asked.

**In the code:** `apps/web/src/app/first-run.ts`; `fresh` on the settings store; the Help and About sections of `settings-page.ts`; the commands `window.help` and `window.about`.

**Tested on Windows and Chromium only (D-028):** `e2e/settings.spec.ts`.

## D-075 The app's identifier stays `io.github.qunaieer.rasf`

The identifier names the folders where every user's settings and cache are kept, and it is part of the installers; after a release, changing it would send every user's settings back to the defaults, so it was settled before the first one.

- **It stays `io.github.qunaieer.rasf`.** `io.github.rasf` was considered. Read as an address, that identifier names the GitHub account `rasf`, which is not the project's (the name was free, so anyone could take it), and creating an organisation of that name was not preferred. The current one names the account that holds the repository, which cannot be taken.
- Nothing changes in the code, the installer hooks or D-024, D-039 and D-048.

**Why:** an identifier must belong to the project for as long as the app exists; this one does.

## D-076 Version numbers, and how a release is made

How versions are numbered, now and after the launch, and how work on `main` becomes a new version for users.

- **Semantic versions,** `MAJOR.MINOR.PATCH`: the last number for fixes, the middle one for something new, the first when something that worked stops working. Test versions carry a label: the versions before the launch are **`1.0.0-beta.1`, `1.0.0-beta.2`, …**, then **`1.0.0`**. `0.9.x` was considered; a version below 1 says "still changing, may break what you rely on", and many projects stay there for years for that reason. `1.0.0-beta.N` says more exactly what these are: test versions of the first release, which is what the scope of version 1 now is.
- **The version is written in one place:** the root `package.json`. `tauri.conf.json` points there, and the page reads it for About (`apps/web/src/version.ts`, which replaced the placeholder of D-074). `Cargo.toml` and the workspaces' own `package.json` keep `0.0.0`.
- **A release is made from a tag** `v<version>` on `main`: the Release workflow builds the three systems and fills a **draft** release, which is then published by hand. The steps, the files and the key are in [releasing.md](releasing.md).
- **The files:** a Windows installer per user (no administrator rights, Arabic or English by the system's language, the "Open with" question of D-039 in both), a portable Windows zip (D-024; no longer published, D-084), a dmg for Apple silicon and one for Intel, a deb, an rpm and an AppImage, `SHA256SUMS.txt`, and the updater's files. Every installer carries `LICENSE.txt` and `THIRD-PARTY-NOTICES.txt` (the fonts' SIL Open Font License among them).
- **macOS and Linux offer Rasf in "Open with"** for the same types as Windows, never as the default program (`tauri.macos.conf.json`, `tauri.linux.conf.json`).
- **Uninstalling keeps the user's settings** unless they tick "Delete the application data" in the Windows uninstaller.

**Why:** the scheme is the common one, so users and tools read it without explanation, and the draft keeps the last word with a person before anything is published.

## D-077 New versions: asked once, looked for every three days, offered in a bar

- **Asked once,** at the first start, as a second step after the language, in the language just chosen, with this wording and nothing else: **«تمكين رصف من البحث عن الإصدارات الجديدة دورياً؟»** (English: "Let Rasf look for new versions from time to time?"), **نعم / لا**. Escape is No. A user of an earlier version, whose settings exist, is asked at their next start. Settings > Editing has the same choice; restoring the original settings keeps the answer.
- **How often:** at start, when three days or more have passed since the last look (every three days or a week is enough; every day is not needed).
- **What is sent:** a plain request for a fixed file, `latest.json` of the newest published release on GitHub; nothing about the user or their files.
- **A new version** is announced in a bar over the file (chosen from pictures): "A new version of Rasf is ready: 1.0.1" with **What's new** (the release page), **Update and restart**, **Later** (until the next look). Before installing, unsaved files are asked about exactly as when the window closes.
- **The download is checked** against the update key's public half before it is installed; a failed download or a wrong signature changes nothing, and the bar says the update did not succeed.
- **Portable copies are never updated in place:** their bar says a new version is out and offers the download page.
- **About** has "Look for a new version", which also says when there is none or when the look failed.
- **A build without the key has no updater** (local builds, `tauri dev`); the key is given to the Release workflow only (releasing.md).

**In the code:** `apps/desktop/src-tauri/src/updates.rs`, the `updates` of the desktop host, `apps/web/src/app/updates.ts`, `askUpdates` in `first-run.ts`, `checkUpdates` and `updatesCheckedAt` in the settings. **Tested:** `e2e/updates.spec.ts` with the fake host; the real updater was tried with a local build signed with a test key.

## D-078 Code signing: not for the first releases; free signing after going public

The facts gathered (prices at the time of the decision):

| Option | Cost | Notes |
|---|---|---|
| No signing | free | Windows SmartScreen shows "Windows protected your PC" until "More info" > "Run anyway"; macOS blocks the first start until the user allows it in System Settings > Privacy & Security |
| SignPath Foundation | free for open source | needs a public repository, an OSI licence and a release already out; the certificate names SignPath Foundation as publisher |
| Azure Artifact Signing (was Trusted Signing) | about 10 US dollars a month | for individuals, only in the United States and Canada as far as known |
| A bought certificate (OV) | about 200 to 500 US dollars a year | with a hardware token |
| Apple Developer Program (macOS notarisation) | 99 US dollars a year | |

**Decided:** the first releases ship unsigned. The user guide shows the warnings and how to check a download against `SHA256SUMS.txt`. After the repository is public, the project applies to SignPath Foundation for the Windows builds. macOS stays unsigned for now. Updates are signed in any case, with their own key (D-077).

**The macOS bundle is signed ad hoc** (added after the first releases): a signature with no certificate, so the bundle's signature is valid. Without it, macOS on Apple silicon said a downloaded Rasf "is damaged and can't be opened", with no Open Anyway in Privacy & Security. Ad hoc signing does not remove the warning; only the Apple Developer Program does.

**Why:** no cost before there are users; the free programme needs a public repository.

**What users see,** described in the user guide ([guide](guide/), "If a warning appears"): on Windows, SmartScreen's "Windows protected your PC" with More info and Run anyway; on macOS, the app cannot be opened until it is allowed in System Settings > Privacy & Security. Starting a downloaded copy from a command line shows Windows' older "Open File - Security Warning" with "Unknown Publisher". Windows did not show SmartScreen for a copy only marked as downloaded on a development machine, so its picture is taken from the first draft release downloaded from GitHub.

## D-079 No GitHub Actions while the repository is private

Changes D-010 and D-028 for the time the repository is private. Ended by D-083.

- **The CI workflow is turned off** (`gh workflow disable CI`). The Desktop and Release workflows run only when started by hand or by a version tag, and are not started until the repository is public.
- **Tests run locally on Windows:** `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:e2e`, and `npm run test:e2e:all` (WebKit and Firefox are installed) before a round of work ends.
- **What waits for the repository to be public:** the macOS build and its screenshots (no Mac is at hand), the Release workflow, and the Desktop workflow on macOS and Linux. Windows installers for testing are built locally; Linux is built on an Ubuntu machine.
- **When the repository is public:** `gh workflow enable CI`; Actions are free for public repositories.

**Why:** the 2,000 minutes a month that GitHub gives a private repository were nearly used up (a minute on macOS counts ten, on Windows two), and a push of `main` started CI each time.

## D-080 The slogan: «رصفٌ يليق بالعربية»

The slogan of D-074, «لترصف السطور رصفاً», is changed to **«رصفٌ يليق بالعربية»** ("an arrangement worthy of Arabic"), in every place it fits. It stays Arabic in both interface languages.

- **Where:** About Rasf in the app; under the name at the top of the README; under the title of the user guide, in both languages; the scenario guide; and the landing page (D-081).
- **In the code:** `about.slogan` in `apps/web/src/locales/ar.ts` and `en.ts` (the same Arabic text in both).

## D-081 The site: one night page in the colours of the identity

The landing page was chosen from pictures, in four rounds: first three different designs, then three in the direction of the night design, then three layouts of the one called «شفق» ("aurora"), then the same page in three other typefaces.

- **The design:** the first layout of the third round. A dark page; the headline is the slogan beside the app's window, tilted, with two small cards floating over it; a tilted band of the formats; then "why", the features each beside its picture, the downloads, and three small cards for the guide, open source and About. (The "why" part and the layout of the features are superseded by D-085.)
- **Colours:** those of the identity only: teal `#2dd4bf`, amber `#f5c76b`, navy `#0b2027`. No other accent.
- **Typefaces:** the original pair stays, Noto Kufi Arabic for headings and Readex Pro for text (Alexandria, Zain and El Messiri were compared, and the original kept). The fonts are served by the site itself; it calls no font service.
- **The window shown** is from the light theme. The three small themes are Paper, Khuzama and Sadu, light, under the words «تصاميم واجهة مستوحاة من ألوان السعودية», with the names of all five.
- **Words:** the formats are not listed in the text; the band is enough, and its words are equal (one face, one colour). Plain wording, no stock phrases; simplicity first, the main features shown clearly.
- **Downloads:** the button that stands out is the one of the visitor's own system, found in the browser; the other two are small links. Every link opens the newest release: the page asks the releases API for the file of each download, and until it answers, or if it does not, the link is the page of the newest release.
- **The guide** is its own page, made from `docs/guide/ar.md` and `en.md` when the site is built: a light sheet in the colours of the default theme (the light paper of Rasf inside its dark window).
- **English:** the same page mirrored. Its headline is "An editor worthy of Arabic", with the Arabic slogan under it (D-080).
- **Where it lives:** `site/`, built by `npm run site` into `site/dist`. Static: no server, no cookies (a cookieless visit counter was added by D-086). Published with GitHub Pages when the repository is public; the Site workflow is there but starts by hand only (D-079; it publishes on every change since D-086). The project's domain name is not in the code: every link inside the site is relative.

**Why:** the site is built from the guide and the window pictures already in the repository, so it cannot drift from the app.

**The content** stands as built.

## D-082 WebKit and Firefox: one place has one answer, and what is accepted

Selection, caret and direction are the same on WebKit (the engine of the macOS and Linux windows) and Firefox as on Chromium. Two causes were in the app, and the rest was in how the tests measured.

**In the app**

- **One place, one answer** (`coordsOf` in `packages/editor/src/rows.ts`). WebKit measures a letter inside a joined word as a box rounded outward to whole pixels, so the boxes of two neighbours overlap and the same place comes out a pixel apart, depending on whether it is asked from the letter before it or the letter after. A selection is what lies between two places on screen (D-053), and that pixel left a letter out (Shift+End from inside an Arabic word, a drag that ended inside one) or drew the edge of the highlight beside the caret. Now every measurement in the editor goes through `coordsOf`: asked from after, a place gives the answer from before when the two are within a pixel on the same row. Where two directions meet, the two sides are far apart and each keeps its own.
- **A pixel at the edges.** A character is in a selection when both its edges are between the two places; an edge may lie up to a pixel outside (it was half a pixel). Where a word of the other direction begins, WebKit's rounded box and the place beside it can be most of a pixel apart.
- **Firefox: typing over a field chosen with Tab** (`typeOverSelection` in `fields.ts`). With the text of a box selected, Firefox removed the box and everything before it on the line when a letter was typed; the guard of the Fields view saw an edit outside the field and refused it, so nothing was written. On Firefox the editor now writes the letter over the selection itself, through the same handlers as any typed text, before the browser touches the page.

**In the tests** (no change to what they demand on Chromium, beyond the pixel)

- A paste is given through `pasteText`: Chromium and Firefox take it from the clipboard; WebKit does not let a test page write there, and Ctrl+V pasted whatever the machine's clipboard held, so it is given the paste event with the text in it.
- The highlight is read after the frame that draws it, not after a fixed wait: WebKit showed the selection of the last mouse move but one.
- Places are compared within a pixel, rows are told apart by a few pixels and not by equal tops (Firefox draws the caret a fraction higher beside a Latin letter), and the order of a text on screen is compared over the letters that have a place of their own in both drawings (inside a joined pair such as lam and alef one letter has no width, and WebKit gives it none in one mode and a pixel in another).

**Accepted differences**

| Difference | Engine | Why it is accepted |
|---|---|---|
| Keys that arrive with no pause at all while a line is drawn again can land at the start of the line (TYPE-08). | WebKit | Known since M0 (poc-results.md). A person does not type without a pause; with 25 ms between keys it does not happen. Checked by hand in the real macOS and Linux windows. |
| At the very pixel where a word of the other direction ends at the end of its line, a click takes the end of the word on one engine and the end of the line on another. | WebKit against Chromium | The two are drawn at the same place, and what is selected is the same text. |
| A place can be drawn a pixel to the side of where Chromium draws it. | WebKit | The rounding above; nothing reads differently. |
| Reading the clipboard after a copy or a cut is not tested (SEL-09, OP-020, OP-021). | WebKit | The engine does not let a test page read the clipboard. Copy and cut are tried by hand in the real macOS and Linux windows. |
| A click is tried only on letters at least six pixels wide (three on the other engines). | WebKit | It gives the mouse whole pixels and measures letters to whole pixels: a quarter of the way into a letter four pixels wide is not on the side that was aimed at. A person aims at a letter, not at a quarter of it. |
| In a file of one megabyte with the preview open, a typed letter may take up to four seconds in the test (0.4 on the other engines). | WebKit as the tests drive it on Windows | That build is several times slower than the WebKit of a real macOS or Linux window. The speed there is looked at in the real macOS and Linux windows. |

**Why:** the engine of the macOS and Linux windows is WebKit, and what was wrong there was wrong for everyone who would use those windows. The fixes are at the one point where the editor asks where a place is, so that no part of it needs to know the engine; the one fix that does know its engine (Firefox, Fields) is the one that works around that engine's own editing.

## D-083 Going public: the source is public from version 1.0.0-beta.1

Changes D-079: the repository is public, so GitHub Actions run again.

- **The source is public from version 1.0.0-beta.1.** Development happens in this repository.
- **GitHub's free services for public projects** carry the site (GitHub Pages, D-081) and the release builds on the three systems (GitHub Actions, D-076). Free code signing for open source becomes possible (D-078).

## D-084 Version 1 publishes no portable zip

**Superseded by D-091:** the portable zip is published again.

Changes D-076: a release no longer carries `Rasf_<v>_x64_portable.zip`. The site, the guide and `releasing.md` offer the Windows installer only.

- **The portable mode itself stays in the app** (D-024, D-039): a `rasf-settings.json` beside the program still keeps everything in that folder. Only the published zip is dropped.
- **The site describes Rasf as a text editor** that respects Arabic: any text file opens (unknown endings as plain text), and JSON, XML, YAML and Markdown are the formats it knows best.

**Why:** the first version keeps to one Windows download; a portable copy can come back later without a change to the app.

## D-085 The features of the landing page: one tile each, the comparison first

Supersedes, in D-081, the separate "why" part and the features "each beside its picture". Three layouts were drawn from the built page (nine cards of one size; tiles of different sizes; one line for each feature), and the tiles were chosen.

- **The comparison is a feature.** The same line in an ordinary editor and in Rasf is the first tile of the features, across the whole width, under the words that were the heading of "why". The menu entry "Why Rasf" jumps to it.
- **One tile for each feature,** with a small picture: a piece of the real window where there is one (the switches of the strip, the Fields view, the hidden characters), and otherwise the feature drawn in a line of text (a selection in one piece, a search that finds a word with its diacritics, a line the format rejects and the same line after the fix).
- **Size follows what a tile shows, not a ranking kept apart from the list.** Selection and the keyboard, the two that matter most in daily editing, take half a row each; the Fields view takes two thirds because its picture needs the room; the two features about hidden characters share one row and are no larger than the others. Before, those two each took a full row with a large picture while selection and the keyboard were small cards.
- **The themes** close the section, in a tile across the whole width.
- **Narrower screens:** under 1100 pixels the two tiles of the last row put the picture above the words; under 900 pixels there is one tile to a row.
- **The other systems under the main button** are a phrase ("macOS and Linux"), not names side by side, and the Arabic names of the systems in the downloads are in the display face (the Latin serif has no Arabic letters, so the browser was drawing them in a fallback face).

## D-086 The site counts visits without cookies, and is published on every change

Changes D-081 ("no tracking"): the site may load a visit counter. The app itself stays without any tracking.

- **The counter is Umami** (its hosted service): no cookies, no personal data, Do Not Track respected, so no consent banner is needed. It counts visits, where they came from (search, social networks, other sites; links shared in messaging apps carry a `utm_source` tag, since such apps send no referrer), countries, devices, and clicks on the download, guide and repository links.
- **Nothing about it is in the code but the hook.** The build reads the website id from `RASF_ANALYTICS` and the site's address from `RASF_SITE_URL` (repository variables); without them no counter is loaded and no sitemap is written. A local build counts nothing.
- **Search engines** get `robots.txt` and, with the address, `sitemap.xml`. What people searched for is read in Google Search Console, outside the site.
- **The number of downloads** of each file comes from the GitHub releases themselves.
- **The Site workflow publishes on every push to `main`** that changes the site or the guide.

**Why:** knowing how people find the site and which downloads they choose helps decide what to improve, and a cookieless counter keeps the promise that Rasf respects its users.

## D-087 On macOS too the strip is the title bar

Changes D-035 for macOS, after the first review of the macOS window: the system title bar above the strip made the top two rows.

- **The title bar is hidden** (`TitleBarStyle::Overlay`, the title hidden). The system's three buttons stay, drawn by macOS over the left end of the strip at its middle height, and keep their own behaviour (full screen, the window menu).
- **The strip keeps that corner free** whatever the language: 78 pixels at its left end. The window is dragged by the strip, as on Windows.
- **Linux keeps its system frame** for now.

**Why:** the window should look the same on Windows and macOS: one row at the top, the file given the room.

## D-088 On Linux the interface's Arabic is IBM Plex Sans Arabic

The interface writes Arabic in Noto Naskh Arabic. On Linux the window's engine (WebKitGTK) draws that face badly at the interface's small sizes: dots out of place and thin letters. WebView2 on Windows and WebKit on macOS draw it well. Found in the first review of the Linux window.

- **On Linux only,** the interface takes its Arabic from IBM Plex Sans Arabic (the default Arabic font of the text, D-026), which the same engine draws cleanly. Windows and macOS keep Noto Naskh.
- **The desktop host says so** (`sansInterfaceArabic`); the page then uses the other face. The text of a file is not affected: it always uses the fonts chosen in Settings.

**Why:** chosen between pictures of the two ways: keep the Naskh look where it is drawn well, and a clean interface on Linux.

## D-089 The preview follows typing at once when it can; the caret's bar is faint

Changes two details of D-044.

- **When the preview is drawn again.** It was always drawn after a pause in typing (0.12 s, plus 0.5 s per megabyte), so every change showed a moment late. Now the preview keeps how long its last drawing took, the browser's layout included. If that was at most 12 ms and the file has at most 200,000 characters, a change is drawn at once. Otherwise it waits for the pause as before. A slow computer, or a large file, keeps the pause by itself, so typing still never waits for the preview.
- **The bar beside the block the caret is in** stands 22 pixels from its block (it was 12, which put it against the text and the list markers) and is drawn at 30 % of the accent colour (it was 75 %). It only says where the caret is; it is not part of the page.

**Why:** in a small file the delay was the only thing between typing and seeing the result, and drawing again costs a few milliseconds there. The bar was strong enough to read as part of the content.

## D-090 A look for a new version from About is followed under its button

Changes D-077 for a look the user asks for.

- **"Look for a new version" in Settings > About** has room around it and the accent colour. Pressed, it waits while the look is under way.
- **What happens is shown right under it,** in a small panel: that Rasf is looking (a dotted ring, not a spinner: the design has no animation longer than a blink), "You have the newest version" with a tick, that the look failed, or the new version with "Update and restart" and "What's new" in place. A portable copy gets "Download page" there instead.
- **The bar over the file stays away** while this is shown. When Settings closes, a new version that was found is announced in the bar as before; "nothing new" and a failed look are not.
- **A version number is drawn left to right** inside an Arabic sentence, in the panel and in the bar ("1.0.0-beta.4", never "beta.4-1.0.0").

**Why:** what the look found used to appear in the bar behind the Settings window, so the user had to close Settings and find it to update.

## D-091 The portable zip is published again

Changes D-084 back: every release carries `Rasf_<v>_x64_portable.zip` beside the Windows installer, made by the release script as before D-084: `Rasf.exe`, an empty `rasf-settings.json` that turns portable mode on (D-024), and the licence texts. The site offers it under the Windows download, and the guide says how to use it and how to remove it.

- A portable copy is still not updated in place (D-077): it is told about a new version and sent to the download page.

**Why:** users asked for a copy that runs from a folder or a USB stick without installing, and the portable mode was already in the app; only the published file was missing.

## D-092 A font on this device can be named in Settings

Changes one point of D-073, which had removed the field for another font. The settings file always took any font of the system by name (D-036); Settings showed only the fonts that come with Rasf, so a user could not find their own.

- **Under the cards of the Arabic font and of the Latin font,** a field "A font on this device": the user types the font's name and presses Enter or leaves the field. Where the system lets the page list its fonts (Chromium asks the user once), the names are offered as one types; elsewhere the name is typed.
- **The name is shown in its own face** beside the field, with a line that says whether the device has it ("Installed on this device", or "Not on this device: a fallback font is used"). A page cannot ask the system, so this is seen by measuring a sample in that font against two generic fonts.
- **With a font of the device chosen, no card is chosen;** choosing a card again empties the field.
- **The text of files only.** The interface keeps its own fonts. A font without Arabic letters still shows Arabic, from the fallback fonts (D-026). The file never changes (D-008).

**Why:** users asked for their own fonts, and the editor already drew any installed font; only the way to choose it was missing.

**Tested on Windows and Chromium only (D-028):** `e2e/settings.spec.ts`.

## D-093 What is new in a version is read inside Rasf

Changes D-077 and D-090 for "What's new". It opened the release page on GitHub in the browser: outside the app, English first, with many file names that do not matter to someone who only wants to update.

- **`latest.json` carries the release notes** (`docs/releases/<version>.md`, both languages), not a link to them; the release script puts them there. A version without notes keeps the link.
- **The panel under "Look for a new version"** in Settings > About shows, with the new version, its summary line and its list of changes in the language of the window. Bold and code are drawn as such; nothing in the notes is turned into HTML. The second button is then **Details**, which opens the full release page.
- **"What's new" in the bar over the file** opens that panel in Settings, where "Update and restart" is beside the notes.
- Versions before this one read the new `latest.json` as before: they do not use the notes.

**Why:** the user reads what changed, in their language, where they decide to update.

## D-094 The fonts of the device are a list to choose from

Completes D-092: the name of a font no longer has to be known and typed.

- **The desktop app reads the installed fonts** from the system's font folders (`apps/desktop/src-tauri/src/fonts.rs`, with the `fontdb` and `ttf-parser` crates, pure Rust on the three systems). Each family is listed once, with whether one of its faces has the Arabic letter beh. The list is read once per run, away from the window's thread; on Windows it takes well under a tenth of a second.
- **The field "A font on this device" opens that list** under it, each font written in its own face with its name under it. Typing narrows the list; the arrow keys and Enter choose, a click chooses, Escape closes the list and not Settings. A name typed and left is still taken as it is.
- **The list of the Arabic font has only fonts with Arabic letters.** The list of the Latin font has every font.
- **Only names the window's engine draws by that name are offered.** A few fonts are known to the engine under other names (on Windows, for example, "Segoe UI Variable" and "Sitka", which it splits into several families); they would only fall back, so they are left out. Measured on one Windows computer: 188 of 211 families kept.
- **The web version** has no such list; where the browser lets the page list the fonts (Chromium, after asking the user), those are offered, otherwise the name is typed.

**Why:** a person picks a font by how it looks, not by its exact name; and an Arabic font that has no Arabic letters is no choice at all.

**Tested on Windows and Chromium only (D-028):** `e2e/settings.spec.ts`, the Rust tests in `fonts.rs`. The build on macOS and Linux is checked by the Desktop workflow on GitHub.

## D-095 The full guide opens the guide page of the site

"The full user guide" in Settings > Help opened the guide's Markdown file on GitHub. It now opens the guide page of the site, in the language of the window (`guide/` for Arabic, `en/guide/` for English), in the system's browser.

- **The address is the repository's Pages address** (`qunaieer.github.io/rasf/…`), which GitHub sends on to the site wherever it is published. The rule of D-048 stands: the project's domain name is not in the code.
- **The button looks like the main action of a page of Settings,** as "Look for a new version" in About (D-090): room around it and the accent colour.

**Why:** the site's guide is the one written for readers, with its pictures and its layout; the Markdown file on GitHub is the source.

## D-096 The last session opens straight to the file in front; a file not found keeps its tab

D-066 read the files of the last session one after another and showed each as it came, so the window ran through every tab before it settled. A file that was gone was left out without a word. Supersedes those two points of D-066; the rest of it stands.

- **All the tabs are there at once,** in their order, from the list the host kept. No file is read for that.
- **The file in front is read first and shown:** the file the app was started with ("Open with" from the system), else the one that was in front at the last close, else the last tab. No other file is shown on the way.
- **The others are read after it, one by one, behind it.** What is shown does not change. A tab clicked before its file is read shows it as soon as it is read.
- **A file that cannot be read keeps its tab,** its name struck through and "(not found)" said to screen readers. Its page says the file is not in its place, with its name and folder, and offers **Try again** and **Close tab**. It stays in the session until it is read or closed. Save does nothing for it.
- **The host no longer asks the disk at the start** whether each file is there. A network drive that does not answer cannot hold the window up; the page finds out when it reads the file.
- **The host gives the files the app was started with before the session is shown** (`takeOpenedFiles`), so the page knows which file goes in front.

**In the code:** `apps/web/src/app/session.ts` (`#reopenLast`, `load`); `placeWaiting`, `restored` and `#renderWaiting` in `apps/web/src/app/app.ts`; `Waiting` in `apps/web/src/app/doc.ts`; `session_files` in `apps/desktop/src-tauri/src/storage.rs`.

**Why:** with many tabs the start flickered through all of them, and the more tabs, the longer it took before the file wanted was there. A file on a drive that is not connected yet is not gone: leaving it out lost it from the session.

## D-097 The Markdown preview lines up row by row with the source, and the two ends meet

The preview scrolled with the source (D-044) by lining up each block at the top level, and inside a block it guessed the place by the count of characters. In a long table or list, rows with long text in the source and short ones on the page (or the opposite) moved the two sides apart by several rows. At the end of the file the preview jumped to its own end, which has empty room below it, so its last part rose to the top while the source showed it at the bottom.

- **Each row, item, paragraph, heading, quote, code block and front matter entry lines up with its own line** in the source, not only each block.
- **Between two such places each side goes by its own height on the screen,** not by the count of characters. A line that wraps over many lines in the source counts for its height.
- **Over the last screen of the source the preview moves a little further,** so the two reach their ends together, each with its last line at the bottom, with no jump. Scrolling the preview does the same the other way.
- Heights are measured when needed, two places at a time, and never kept: pictures and wrapping change them.

**In the code:** `#marksOf`, `#offsetOf`, `#positionOf`, `#followSource` and `#followPreview` in `apps/web/src/app/preview.ts`; `heightAt`, `positionAtHeight` and `scrollToHeight` on the editor in `packages/editor/src/editor.ts`.

**Why:** a preview that drifts from the source cannot be read beside it; long tables are where Markdown files are hardest to read in the source.

## D-098 The sign in the status bar shows the language typing gives

D-060 kept the sign in the status bar (`ع` or `EN`) on the language Windows is set to, while the flag on the caret showed the language that will be written. In "by the place of the caret" the two differ inside a word of the other language, and the sign said English while Arabic was being written. Supersedes that line of D-060; the rest of it stands.

- **The sign shows the language the next typed letter will be in,** the same as the flag on the caret: the switch when it is on Arabic or on English; by the place of the caret, the word the caret touches (or the words around a sign or a digit, D-072); elsewhere the keyboard of the system, as Windows reports it or as the last letter typed shows it.
- **It changes as the caret moves** and as the text at the caret changes. After the writer changes the keyboard by hand while typing (D-060), it follows the keyboard, as typing does.
- **Its name for screen readers** says so: "Typing gives Arabic", "Typing gives English".
- The language Windows is set to is still shown by Windows itself, in the taskbar.

**In the code:** `#renderKeyboard` in `apps/web/src/app/app.ts`; `typedLanguage` on the editor (`packages/editor/src/editor.ts`, from `typing.ts`).

**Why:** the sign answers the question the writer has before pressing a key: in which language will this come out. With the switch on "by the place of the caret" that is not the language of the keyboard.

## D-099 A fourth choice for the language typing gives: the system's keyboard

The switch of D-060 had three choices: English, by the place of the caret, Arabic. A writer who wants the keyboard of the system to decide every letter, as in other programs, and to change it with Alt+Shift, had none. Completes D-060.

- **`System` (`النظام`)** is the fourth choice, after Arabic, in the strip (chosen from three pictures: a fourth word; the group's keyboard sign as the choice; the choice in Settings only), in Settings (Editing) and in the command box.
- **With it no key is written anew:** what the keyboard gives is written. The flag on the caret and the sign in the status bar (D-098) show the keyboard's language.
- The typing group of the strip has four choices; the two others keep three, with Auto second in all three (D-067).

**In the code:** `TypingLanguage` and `TYPING_LANGUAGES` in `packages/core/src/typing.ts`; `decided` in `packages/editor/src/typing.ts`.

**Why:** the editor's help with the language should be a choice, not a rule: some writers switch the keyboard themselves and want nothing changed.

## D-100 "Copy with direction": a copy that carries a direction mark before each line that needs one

**The problem.** A line that is Arabic but starts with a Latin word (`Agent المربي، يربي ال Agents الصغيرات.`) reads right in Rasf (D-051). Copied (as stored, D-030) and pasted into a program that takes the direction of each line from its first letter, it is laid out from the left with its words out of order. D-056 answers this for a file, by writing a mark into it. A text that is only being sent somewhere needs the mark in what is pasted, not in the file.

**The command, "Copy with direction" (`نسخ مع الاتجاه`)**, Ctrl+Shift+C, in the "…" menu and the command box:

- It puts the selection on the clipboard with one direction mark before each line whose first letter would give another order than the one Rasf shows: the Arabic letter mark (U+061C) before a line that reads from the right, the left-to-right mark (U+200E) before one that reads from the left.
- **A line needs no mark** when its first letter already gives its order (a mark that is in the text counts as its first letter), or when it has no letter: a mark before a number would change how the number is laid out.
- **The order a line is given.** In plain text and Markdown, the order its text reads in (D-051), so the mark goes before the marker of a heading, an item or a quote; a line of code reads from the left. In JSON, XML and YAML a line holds structure and reads from the left; only a line that is all text (the text of an element on its own line, a line of a block of text in YAML) takes the order of that text. The Left, Auto and Right switch is not asked: it moves lines on screen and says nothing about the order a text reads in.
- **Otherwise it is a copy like any other** (D-030, D-053): the pieces of a selection follow each other, line breaks are written as the file has them, and with nothing selected the line of the caret is copied, here without its break.
- **Nothing is written to the file** (D-008), and plain copy and cut are unchanged. The notice row says how many marks the copy carries, and leaves by itself after three seconds: it asks for nothing, and a notice to dismiss after every copy is in the way.

**Why U+061C and not U+200F.** Tried in direct messages on X in December 2026, with lines that start with a Latin word:

| Before each line | Android app | Web |
|---|---|---|
| nothing | out of order | out of order |
| U+200F | out of order | out of order |
| U+061C | right order, right side | right order, left side |
| U+202B … U+202C | out of order | out of order |
| U+2067 … U+2069 | right order, left side | right order, left side |

U+200F and the embedding marks seem to be removed when a message is sent; U+061C is kept. The web page keeps every message on the left whatever its text, which no character in the text changes. D-056 keeps U+200F: it is the mark the standards name for a file, and a file is not sent through such a service.

**Known limits:**

- The order of a value inside a line of structure (`"title": "PDF هو التنسيق"`) cannot be said by one mark before the line; it would take a pair of marks inside the value, which is a change to the data. Left alone.
- After U+061C, a number that stands before the first letter of the line is laid out as a number in Arabic text is (a range such as `3-5` shows its ends the other way round).
- Whether the clipboard should also carry a rich form with the direction written in it, for editors that take one, is not decided.
- Rasf had no menu of its own on a right click when this was decided; D-101 adds one, with this command in it.

**Not done:** rearranging the text so that it looks right where everything is laid out from the left. It reads right in one place only, breaks where a line wraps, and is out of order wherever else it is pasted.

**In the code:** `directionMarkFor` in `packages/core/src/copy.ts`; `copyWithDirection` in `packages/editor/src/copy.ts`; `writeClipboard` in `apps/web/src/app/dom.ts`. **Tested on Windows and Chromium only (D-028):** `e2e/copy-direction.spec.ts`.

## D-101 A menu of Rasf's own on a right click in the text

A right click in the text showed the menu of the web engine, where Rasf cannot put an action of its own. A writer who has just selected a text looks there for "Copy with direction" (D-100).

- **A right click in the text opens a small menu of Rasf's own,** built as the "…" menu of the strip is: **Cut, Copy, Copy with direction, Paste,** a line, **Select all,** each with its shortcut.
- **It opens with its corner on the pointer:** to the right of it, or to the left in an interface that reads from the right; above it where there is no room below. The menu key and Shift+F10 open it at the caret. Arrows move in it, Enter chooses, Escape closes it; the keyboard goes back to the text.
- **Each action does what its key does.** Cut and Copy ask the browser to cut or copy and the editor answers as it answers Ctrl+X and Ctrl+C: the same text on the clipboard (D-030), the line of the caret when nothing is selected. Paste hands the editor the text as a paste, so the offer after a paste (D-042) is made as usual.
- **Paste has to read the clipboard.** The desktop window is allowed to on Windows and Linux (`enable_clipboard_access`); on macOS the system may ask. In a browser the user is asked once. Where it is refused, the notice row says to paste with Ctrl+V.
- **Outside the text the menu of the system stays:** the find row, Settings, the Markdown preview, the pages.

**Not in it:** the actions of the "…" menu and of the command box. The menu holds what is done to the text under the pointer; the rest is one key away (Ctrl+Shift+P).

**Why not keep the system's menu:** it cannot be added to. Little is lost with it: spell checking is off in the text (a file of data is not prose), and its other items are the four that are kept.

**In the code:** `MenuPoint` in `apps/web/src/app/overlays.ts`; `#openTextMenu`, `clip` and `pasteFromMenu` in `apps/web/src/app/app.ts`; `copy`, `cut`, `paste` and `selectAll` on the editor. **Tested on Windows and Chromium only (D-028):** `e2e/text-menu.spec.ts`.

## Milestones

| Milestone | Content |
|---|---|
| M0 Validation | Repository setup, CI, fixtures, proof of concept and its results |
| M1 Editing core | File integrity, direction rules for the four formats, highlighting |
| M2 Desktop app | Window, open/save, tabs, menus, English and Arabic interface |
| M3 Arabic tools | Invisible-character inspector, Arabic-aware search, validation |
| M4 Release | Installers, updates, user documentation |

### M0 pass/fail checks

1. **Reading:** Arabic content reads right to left and syntax stays left to right, in all four formats.
2. **Shaping:** letters stay joined across colour boundaries and with diacritics.
3. **Caret and selection:** arrows, click, selection and delete are predictable at direction boundaries.
4. **Round trip:** open then save with no edits gives identical bytes.
5. **Engines:** checks 1-3 hold on Chromium and WebKit, and in the real Tauri window.
6. **Speed:** 1 MB and 10 MB files open and type without noticeable delay.

**Verdict: M0 passed. Go.** The result of each check, per engine, is in [poc-results.md](poc-results.md).
