// Every action of the window: its name in the interface language, its
// shortcut, whether it can run now, and what it does. The small menu, the
// command box, the list of shortcuts and the keyboard all read this one list.

import { CR, CRLF, LF, type Encoding, type LineEnding } from '@rasf/editor';
import type { Messages } from '../locales/index.ts';
import type { App } from './app.ts';
import { fill } from './dom.ts';
import { shortcutLabel } from './keys.ts';

export type Group = keyof Messages['groups'];

export interface Command {
  readonly id: string;
  readonly group: Group;
  readonly title: string;
  /** Shortcuts the window listens for, as "Mod+Shift+KeyS". */
  readonly keys?: readonly string[];
  /** A shortcut that the editor itself handles, as people read it. */
  readonly keyLabel?: string;
  readonly enabled: boolean;
  run(): void;
}

/** The formats offered as "New … file" (plain text is "New file"). */
const NEW_FORMATS = ['json', 'xml', 'yaml', 'markdown'] as const;

export const ENCODING_NAMES: Record<Encoding, string> = {
  'utf-8': 'UTF-8',
  'utf-16le': 'UTF-16 LE',
  'utf-16be': 'UTF-16 BE',
  'windows-1256': 'Windows-1256',
};

/** Choices for converting: each encoding with and without a byte-order mark. */
export const CONVERSIONS: readonly { id: string; encoding: Encoding; bom: boolean }[] = [
  { id: 'utf-8', encoding: 'utf-8', bom: false },
  { id: 'utf-8-bom', encoding: 'utf-8', bom: true },
  { id: 'utf-16le-bom', encoding: 'utf-16le', bom: true },
  { id: 'utf-16be-bom', encoding: 'utf-16be', bom: true },
  { id: 'utf-16le', encoding: 'utf-16le', bom: false },
  { id: 'utf-16be', encoding: 'utf-16be', bom: false },
  { id: 'windows-1256', encoding: 'windows-1256', bom: false },
];

export const ENDINGS: readonly { id: string; ending: LineEnding }[] = [
  { id: 'LF', ending: LF },
  { id: 'CRLF', ending: CRLF },
  { id: 'CR', ending: CR },
];

/** The commands as they stand now. `withSamples` adds one per sample file. */
export function buildCommands(app: App, messages: Messages, withSamples: boolean): Command[] {
  const c = messages.commands;
  const doc = app.active;
  const has = doc !== undefined;
  const editor = doc?.editor;
  const marks = app.settings.value.showInvisibles;
  const list: Command[] = [
    {
      id: 'file.new',
      group: 'file',
      title: c.newFile,
      keys: ['Mod+KeyN'],
      enabled: true,
      run: () => app.newFile(),
    },
    {
      id: 'file.open',
      group: 'file',
      title: c.openFile,
      keys: ['Mod+KeyO'],
      enabled: true,
      run: () => app.run(() => app.openFile()),
    },
    {
      id: 'file.save',
      group: 'file',
      title: c.save,
      keys: ['Mod+KeyS'],
      enabled: has,
      run: () => app.run(() => app.save()),
    },
    {
      id: 'file.saveAs',
      group: 'file',
      title: c.saveAs,
      keys: ['Mod+Shift+KeyS'],
      enabled: has,
      run: () => app.run(() => app.save(true)),
    },
    {
      id: 'file.saveAll',
      group: 'file',
      title: c.saveAll,
      keys: ['Mod+Alt+KeyS'],
      enabled: app.docs.some((other) => other.editor.status.unsaved),
      run: () => app.run(() => app.session.saveAll()),
    },
    ...NEW_FORMATS.map((format): Command => ({
      id: `file.new.${format}`,
      group: 'file',
      title: fill(c.newFileOf, { format: messages.formats[format] }),
      enabled: true,
      run: () => app.newFileOf(format),
    })),
    {
      id: 'tab.reopen',
      group: 'tabs',
      title: c.reopenClosed,
      keys: ['Mod+Shift+KeyT'],
      enabled: app.session.canReopenClosed,
      run: () => app.run(() => app.session.reopenClosed()),
    },
    {
      id: 'file.compare',
      group: 'file',
      title: c.compare,
      enabled: has && doc.editor.file !== undefined,
      run: () => {
        if (doc) app.run(() => app.showComparison(doc));
      },
    },
    ...app.session.recent.map((entry): Command => ({
      id: `recent.${entry.index}`,
      group: 'file',
      title: fill(c.openRecent, { name: entry.name }),
      enabled: true,
      run: () => app.run(() => app.session.openRecent(entry)),
    })),
    {
      id: 'recent.clear',
      group: 'file',
      title: c.clearRecent,
      enabled: app.session.recent.length > 0,
      run: () => app.run(() => app.session.clearRecent()),
    },
    {
      id: 'file.close',
      group: 'file',
      title: c.closeTab,
      keys: ['Mod+KeyW'],
      enabled: has,
      run: () => app.run(() => app.closeDoc()),
    },
    {
      id: 'file.reload',
      group: 'file',
      title: c.reload,
      enabled: has && doc.fileId !== undefined,
      run: () => {
        if (doc) app.run(() => doc.editor.reload());
      },
    },
    {
      id: 'tab.next',
      group: 'tabs',
      title: c.nextTab,
      keys: ['Ctrl+Tab', 'Mod+PageDown'],
      enabled: app.docs.length > 1,
      run: () => app.stepTab(1),
    },
    {
      id: 'tab.previous',
      group: 'tabs',
      title: c.previousTab,
      keys: ['Ctrl+Shift+Tab', 'Mod+PageUp'],
      enabled: app.docs.length > 1,
      run: () => app.stepTab(-1),
    },
    {
      id: 'tab.back',
      group: 'tabs',
      title: c.moveTabBack,
      keys: ['Mod+Shift+PageUp'],
      enabled: app.docs.length > 1,
      run: () => {
        if (doc) app.moveDoc(doc, app.docs.indexOf(doc) - 1);
      },
    },
    {
      id: 'tab.forward',
      group: 'tabs',
      title: c.moveTabForward,
      keys: ['Mod+Shift+PageDown'],
      enabled: app.docs.length > 1,
      run: () => {
        if (doc) app.moveDoc(doc, app.docs.indexOf(doc) + 1);
      },
    },
    ...(Object.keys(ENCODING_NAMES) as Encoding[]).map((encoding): Command => ({
      id: `reopen.${encoding}`,
      group: 'thisFile',
      title: fill(c.reopenAs, { encoding: ENCODING_NAMES[encoding] }),
      enabled: has && doc.editor.canReopen,
      run: () => app.reopen(encoding),
    })),
    ...CONVERSIONS.map((choice): Command => ({
      id: `convert.${choice.id}`,
      group: 'thisFile',
      title: fill(c.convertTo, {
        encoding: app.encodingName(choice.encoding, choice.bom, messages),
      }),
      enabled: has,
      run: () => app.convert(choice.encoding, choice.bom),
    })),
    ...ENDINGS.map((choice): Command => ({
      id: `endings.${choice.id}`,
      group: 'thisFile',
      title: fill(c.endingsTo, { ending: choice.id }),
      enabled: has,
      run: () => {
        editor?.convertLineEndings(choice.ending);
        editor?.focus();
      },
    })),
    {
      id: 'direction.write',
      group: 'thisFile',
      title: c.directionWrite,
      keys: ['Mod+Shift+KeyD'],
      enabled: has,
      run: () => app.writeDirection(),
    },
    {
      id: 'direction.write.rtl',
      group: 'thisFile',
      title: c.directionWriteRtl,
      enabled: has,
      run: () => app.writeDirection('rtl'),
    },
    {
      id: 'direction.write.ltr',
      group: 'thisFile',
      title: c.directionWriteLtr,
      enabled: has,
      run: () => app.writeDirection('ltr'),
    },
    {
      id: 'direction.copy',
      group: 'editing',
      title: c.copyWithDirection,
      keys: ['Mod+Shift+KeyC'],
      enabled: has,
      run: () => void app.copyWithDirection(),
    },
    {
      id: 'typing.caret',
      group: 'direction',
      title: c.typingCaret,
      enabled: app.settings.value.typingLanguage !== 'caret',
      run: () => app.setTypingLanguage('caret'),
    },
    {
      id: 'typing.arabic',
      group: 'direction',
      title: c.typingArabic,
      enabled: app.settings.value.typingLanguage !== 'arabic',
      run: () => app.setTypingLanguage('arabic'),
    },
    {
      id: 'typing.english',
      group: 'direction',
      title: c.typingEnglish,
      enabled: app.settings.value.typingLanguage !== 'english',
      run: () => app.setTypingLanguage('english'),
    },
    {
      id: 'typing.system',
      group: 'direction',
      title: c.typingSystem,
      enabled: app.settings.value.typingLanguage !== 'system',
      run: () => app.setTypingLanguage('system'),
    },
    {
      id: 'digits.western',
      group: 'direction',
      title: c.digitsWestern,
      enabled: app.settings.value.typedDigits !== 'western',
      run: () => app.setTypedDigits('western'),
    },
    {
      id: 'digits.keyboard',
      group: 'direction',
      title: c.digitsKeyboard,
      enabled: app.settings.value.typedDigits !== 'keyboard',
      run: () => app.setTypedDigits('keyboard'),
    },
    {
      id: 'digits.arabic',
      group: 'direction',
      title: c.digitsArabic,
      enabled: app.settings.value.typedDigits !== 'arabic',
      run: () => app.setTypedDigits('arabic'),
    },
    {
      id: 'direction.left',
      group: 'direction',
      title: c.directionLeft,
      keyLabel: 'Ctrl + Left Shift',
      enabled: has,
      run: () => app.setDirection('left'),
    },
    {
      id: 'direction.auto',
      group: 'direction',
      title: c.directionAuto,
      keys: ['Mod+Shift+KeyA'],
      enabled: has,
      run: () => app.setDirection('auto'),
    },
    {
      id: 'direction.right',
      group: 'direction',
      title: c.directionRight,
      keyLabel: 'Ctrl + Right Shift',
      enabled: has,
      run: () => app.setDirection('right'),
    },
    {
      id: 'direction.marks',
      group: 'direction',
      title: marks ? c.hideMarks : c.showMarks,
      enabled: true,
      run: () => app.toggleMarks(),
    },
    {
      id: 'fold.here',
      group: 'editing',
      title: c.foldHere,
      keys: ['Mod+Shift+BracketLeft'],
      enabled: has,
      run: () => editor?.fold(),
    },
    {
      id: 'fold.open',
      group: 'editing',
      title: c.unfoldHere,
      keys: ['Mod+Shift+BracketRight'],
      enabled: has,
      run: () => editor?.unfold(),
    },
    {
      id: 'fold.all',
      group: 'editing',
      title: c.foldAll,
      keys: ['Mod+Alt+BracketLeft'],
      enabled: has,
      run: () => editor?.foldAll(),
    },
    {
      id: 'fold.openAll',
      group: 'editing',
      title: c.unfoldAll,
      keys: ['Mod+Alt+BracketRight'],
      enabled: has,
      run: () => editor?.unfoldAll(),
    },
    {
      id: 'flags.fixHere',
      group: 'editing',
      title: c.fixHere,
      keys: ['Mod+Period'],
      enabled: editor?.flagsAtCaret().some((flag) => flag.fix && flag.fix.length > 0) ?? false,
      run: () => app.fixHere(),
    },
    {
      id: 'preview.toggle',
      group: 'thisFile',
      title: app.settings.value.showPreview ? c.hidePreview : c.showPreview,
      keys: ['Mod+Shift+KeyM'],
      enabled: editor?.status.format.id === 'markdown',
      run: () => app.togglePreview(),
    },
    {
      id: 'fields.toggle',
      group: 'thisFile',
      title: app.settings.value.showFields ? c.hideFields : c.showFields,
      keys: ['Mod+Shift+KeyL'],
      enabled: editor?.hasFields ?? false,
      run: () => app.toggleFields(),
    },
    {
      id: 'invisible.list',
      group: 'thisFile',
      title: c.invisibleList,
      enabled: has && doc.invisible.total > 0,
      run: () => app.toggleInspector(true),
    },
    {
      id: 'invisible.removeSelection',
      group: 'thisFile',
      title: c.invisibleRemoveSelection,
      enabled:
        has && doc.invisible.total > 0 && editor?.selection.anchor !== editor?.selection.head,
      run: () => {
        if (!editor) return;
        const { anchor, head } = editor.selection;
        editor.removeInvisibles({ from: Math.min(anchor, head), to: Math.max(anchor, head) });
        app.recountInvisible();
        editor.focus();
      },
    },
    {
      id: 'invisible.removeAll',
      group: 'thisFile',
      title: c.invisibleRemoveAll,
      enabled: has && doc.invisible.total > 0,
      run: () => {
        editor?.removeInvisibles();
        app.recountInvisible();
        editor?.focus();
      },
    },
    {
      id: 'find.open',
      group: 'find',
      title: c.find,
      keys: ['Mod+KeyF'],
      enabled: has,
      run: () => app.openFind(),
    },
    {
      id: 'find.replace',
      group: 'find',
      title: c.replace,
      keys: ['Mod+KeyH'],
      enabled: has,
      run: () => app.openFind(true),
    },
    {
      id: 'find.next',
      group: 'find',
      title: c.findNext,
      keys: ['F3'],
      enabled: has,
      run: () => app.stepFind(1),
    },
    {
      id: 'find.previous',
      group: 'find',
      title: c.findPrevious,
      keys: ['Shift+F3'],
      enabled: has,
      run: () => app.stepFind(-1),
    },
    {
      id: 'edit.undo',
      group: 'editing',
      title: c.undo,
      keyLabel: shortcutLabel('Mod+KeyZ'),
      enabled: has,
      run: () => {
        editor?.undo();
        editor?.focus();
      },
    },
    {
      id: 'edit.redo',
      group: 'editing',
      title: c.redo,
      keyLabel: `${shortcutLabel('Mod+KeyY')} · ${shortcutLabel('Mod+Shift+KeyZ')}`,
      enabled: has,
      run: () => {
        editor?.redo();
        editor?.focus();
      },
    },
    {
      id: 'size.larger',
      group: 'textSize',
      title: c.larger,
      keys: ['Mod+Equal', 'Mod+Shift+Equal', 'Mod+NumpadAdd'],
      enabled: true,
      run: () => app.resize(1),
    },
    {
      id: 'size.smaller',
      group: 'textSize',
      title: c.smaller,
      keys: ['Mod+Minus', 'Mod+NumpadSubtract'],
      enabled: true,
      run: () => app.resize(-1),
    },
    {
      id: 'size.normal',
      group: 'textSize',
      title: c.normalSize,
      keys: ['Mod+Digit0', 'Mod+Numpad0'],
      enabled: true,
      run: () => app.resize(0),
    },
    {
      id: 'window.settings',
      group: 'window',
      title: c.settings,
      keys: ['Mod+Comma'],
      enabled: true,
      run: () => app.toggleSettings(),
    },
    {
      id: 'window.shortcuts',
      group: 'window',
      title: c.shortcuts,
      keys: ['F1'],
      enabled: true,
      run: () => app.showPage(app.page === 'shortcuts' ? 'none' : 'shortcuts'),
    },
    {
      id: 'window.help',
      group: 'window',
      title: c.help,
      enabled: true,
      run: () => app.showSettings('help'),
    },
    {
      id: 'window.about',
      group: 'window',
      title: c.about,
      enabled: true,
      run: () => app.showSettings('about'),
    },
    {
      id: 'window.commands',
      group: 'window',
      title: c.commands,
      keys: ['Mod+Shift+KeyP'],
      enabled: true,
      run: () => app.openCommands(),
    },
    {
      id: 'window.next',
      group: 'window',
      title: c.focusNext,
      keys: ['F6'],
      enabled: true,
      run: () => app.cycleFocus(1),
    },
    {
      id: 'window.previous',
      group: 'window',
      title: c.focusPrevious,
      keys: ['Shift+F6'],
      enabled: true,
      run: () => app.cycleFocus(-1),
    },
  ];
  if (withSamples) {
    for (const sample of app.samples) {
      list.push({
        id: `sample.${sample.path}`,
        group: 'samples',
        title: fill(c.sample, { name: sample.path }),
        enabled: true,
        run: () => app.run(() => app.loadSample(sample.path, true)),
      });
    }
  }
  return list;
}
