# Rasf user guide

<span dir="rtl" lang="ar"><i>رصفٌ يليق بالعربية</i></span>

**Rasf** is a text editor that respects how Arabic works. It opens JSON, XML, YAML, Markdown and other text files, and makes the Arabic in them easy to read and edit. This guide gets you started in five minutes.

[العربية](ar.md)

## Contents

1. [Installing](#installing)
2. [The first start](#the-first-start)
3. [The side of the lines: Left, Auto, Right](#the-side-of-the-lines-left-auto-right)
4. [What Rasf never changes in your file](#what-rasf-never-changes-in-your-file)
5. [Copying Arabic into other apps](#copying-arabic-into-other-apps)
6. [Typing language and digits](#typing-language-and-digits)
7. [The Fields view](#the-fields-view)
8. [Invisible characters](#invisible-characters)
9. [Arabic-aware search](#arabic-aware-search)
10. [Encodings and line endings](#encodings-and-line-endings)
11. [Warnings and fixes](#warnings-and-fixes)
12. [Markdown preview](#markdown-preview)
13. [Settings and updates](#settings-and-updates)
14. [Useful shortcuts](#useful-shortcuts)
15. [Known limits](#known-limits)

## Installing

Download the file for your system from the [releases page](https://github.com/qunaieer/rasf/releases/latest).

| System | File | How |
|---|---|---|
| Windows | `Rasf_…_x64-setup.exe` | Run it. It needs no administrator rights and installs for your account only. At the end it asks whether to add Rasf to the "Open with" menu; your default programs stay as they are. |
| Windows, portable | `Rasf_…_x64_portable.zip` | Unzip it into any folder or onto a USB stick and run `Rasf.exe`. Everything it keeps stays in that folder; nothing is left on the computer. |
| macOS | `Rasf_…_aarch64.dmg` (Apple silicon), `Rasf_…_x64.dmg` (Intel) | Open it and drag Rasf into Applications. |
| Linux | `.deb` (Ubuntu, Debian), `.rpm` (Fedora), `.AppImage` (any distribution) | Install the package with your system's tool, or make the AppImage executable and run it. |

### If a warning appears

Rasf is in beta and not yet signed with a certificate, so the system warns you the first time:

- **Windows:** "Windows protected your PC". Choose **More info**, then **Run anyway**.
- **macOS:** it says the app cannot be opened. Open **System Settings > Privacy & Security**, scroll to the message about Rasf, and choose **Open Anyway**.
  - If it says instead that Rasf "is damaged and can't be opened", the file is fine: macOS says this about some apps downloaded from the internet. Drag Rasf to Applications, open Terminal and run `xattr -cr /Applications/Rasf.app` once, then open Rasf again. The command removes the mark "downloaded from the internet" from Rasf only.

### Checking a download

Every release has a file named `SHA256SUMS.txt` with the fingerprint of each file. Compute the fingerprint of what you downloaded and compare it with the line that carries its name; if they match, the file is exactly as published.

- Windows (PowerShell): `Get-FileHash .\Rasf_…_x64-setup.exe`
- macOS: `shasum -a 256 Rasf_…_aarch64.dmg`
- Linux: `sha256sum Rasf_…_amd64.deb`

### Uninstalling

- **Windows:** from **Settings > Apps**. Your settings stay unless you tick "Delete the application data".
- **macOS:** delete Rasf from Applications.
- **Linux:** remove the package with your system's tool.
- **Portable:** delete the folder.

## The first start

Rasf asks two questions, once:

1. **The interface language:** Arabic or English.
2. **"Let Rasf look for new versions from time to time?"** Yes or No. You can change both later in Settings.

Then open a file with <kbd>Ctrl</kbd>+<kbd>O</kbd>, drop it on the window, or choose "Open with > Rasf" in your file manager.

![The Rasf window with an Arabic JSON file](images/en-window.png)

## The side of the lines: Left, Auto, Right

In ordinary editors, Arabic text inside JSON or XML shows reversed or scattered, because the format's marks (brackets, quotes, tags) mix with the letters. Rasf gives **every text its own direction**, and the syntax stays left to right.

In the strip at the top you choose **which side the lines start from**:

| Mode | What it does |
|---|---|
| **Left** | Every line starts on the left, as in a code editor. |
| **Auto** | Each line starts on the side of its text: an Arabic line on the right, an English line on the left. |
| **Right** | Every line starts on the right, as in an Arabic document. |

![One file in the three modes: Left, Auto, Right](images/en-modes.png)

The three modes change **the display only**: they never reorder a text and never write anything into the file.

## What Rasf never changes in your file

Direction, colour and wrapping are **on the screen only**.

- Rasf never adds invisible direction characters to make text look right.
- Open a file and save it without editing: it stays **byte for byte** as it was.
- Invisible characters already in your file stay as they are, unless you ask to remove them.

**Why it matters:** JSON, XML, YAML and many other files are read by other programs. If an editor added one invisible character to make the display nicer, the value would change: a key that no longer matches, a test that fails, a translation that shows oddly in the app.

## Copying Arabic into other apps

Some apps (a chat app, a plain text box on a web page) take the direction of each line from its first letter. A line such as `English والعربية يجتمعان في سطر واحد.` is an Arabic sentence, but it starts with a Latin word, so such an app lays it out from the left, with its words out of order.

- Select the text, right-click it and choose **Copy with direction**, or press <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>C</kbd>. With nothing selected, the line of the caret is copied.
- The copy carries one invisible direction mark before each line that needs it. Paste it as usual.
- Your file is not changed, and ordinary copy (<kbd>Ctrl</kbd>+<kbd>C</kbd>) still gives the text exactly as it is in the file.

Use it for text that people will read. For text that goes into another file or program, use ordinary copy: the marks are characters, and would become part of the data.

An app that keeps all its lines on one side, or removes such marks, is beyond what a copy can do.

## Typing language and digits

- **Typing language:** in Auto, a key types the language of the word the caret is in, so you need not switch the keyboard each time. You can also fix it in the strip: **EN** or **ع**, or choose **System** to let the keyboard decide every letter, as in other programs. A small flag on the caret, and the sign in the status bar, show the language of the next letter.
- **Digits:** one click in the strip chooses what you type: **123** or **١٢٣**, whatever the keyboard gives.
- **Home and End** go to the ends of the line as you see it.

## The Fields view

In JSON, YAML and XML files the **Fields view** turns every value into a box in its place, and the structure of the file stays as it is. Turn it on with its tool in the strip or <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>L</kbd>.

- **Typing happens inside the boxes only.** You cannot delete a bracket, a comma or a tag by mistake.
- If you type what would end a value (a quote in JSON, for instance), Rasf writes it in its escaped form.
- <kbd>Tab</kbd>, <kbd>Shift</kbd>+<kbd>Tab</kbd> and <kbd>Enter</kbd> move from field to field.
- To change the structure itself (add a key, remove an item), turn the Fields view off.

![The Fields view: every value in a box](images/en-fields.png)

## Invisible characters

Some characters cannot be seen: direction marks, special spaces, joiners. They often come with text copied from Word or the web, and they can break a comparison or a search.

- The **status bar** at the bottom counts those in the file.
- From there you can **show** them in place, or **remove** them, all at once or one by one.
- When you **paste**, Rasf offers to clean the pasted text if it carries any.

## Arabic-aware search

<kbd>Ctrl</kbd>+<kbd>F</kbd> to find, <kbd>Ctrl</kbd>+<kbd>H</kbd> to replace. You can ask the search to:

- ignore **diacritics** (find «مدرسة» in «مَدْرَسَة»);
- treat the **forms of alef and hamza** (أ إ آ ا) as one, and ignore **tatweel**;
- treat **teh marbuta** as heh and **alef maksura** as yeh;
- match **whole words**, or use **regular expressions**.

## Encodings and line endings

- An **encoding** is how letters are stored as bytes. Most files today are UTF-8. Rasf recognises a file's encoding and saves it **in the same encoding**, shown in the status bar. The encoding changes only when you ask, and Rasf warns you before any character that the encoding cannot hold.
- A **line ending** is an invisible character at the end of each line: LF (Linux and macOS) or CRLF (Windows). Rasf keeps the line endings as they were, shows them in the status bar, and lets you change them from there.

## Warnings and fixes

Rasf marks what may break a file: an **Arabic comma** «،» where the format needs its own comma, **Arabic digits** where a number is expected, a missing bracket. Each warning is explained, and many are fixed in one click. Rasf never fixes anything by itself, and you can save a file that has errors.

## Markdown preview

In Markdown files the **preview** shows beside the source, and the two scroll together. Choose its look in Settings.

## Settings and updates

Open **Settings** from the strip. It has the themes (five, light and dark), the Arabic and Latin fonts and their sizes (or any font installed on your device, from a list under the cards), a colour for each kind of text, and the direction and editing settings, with a **live example** that follows every change.

**Updates:** if you allow Rasf to look for new versions, it looks at most once every three days and sends nothing about you or your files. When there is a new version, a bar appears over the file: **What's new** (the changes of that version, shown in **Settings > About Rasf**), **Update and restart**, **Later**. Nothing is installed without your word, and if an update fails your version stays as it is. A portable copy is never updated in place: Rasf tells you about the new version and opens the download page. You can look at any time from **Settings > About Rasf**, and update from there.

## Useful shortcuts

| Shortcut | What it does |
|---|---|
| <kbd>Ctrl</kbd>+<kbd>O</kbd> | Open a file |
| <kbd>Ctrl</kbd>+<kbd>S</kbd> | Save |
| <kbd>Ctrl</kbd>+<kbd>F</kbd> / <kbd>Ctrl</kbd>+<kbd>H</kbd> | Find / replace |
| <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>L</kbd> | The Fields view |
| <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>A</kbd> | Side of the lines: Auto |
| <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>C</kbd> | Copy with direction, for pasting into other apps |
| <kbd>Ctrl</kbd>+<kbd>,</kbd> | Settings |
| <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>P</kbd> | All actions: type the name of any action, in Arabic or English |
| <kbd>F1</kbd> | All shortcuts |

Shortcuts follow the place of the key, so they work as they are with an Arabic keyboard. On macOS, <kbd>Cmd</kbd> takes the place of <kbd>Ctrl</kbd>.

## Known limits

- **The Fields view** has no box for a few rare cases: a YAML list item with nothing after its dash, a hole in a JSON list, and XML text made only of character references.
- **Editing the structure from a view** (adding and removing keys in a tree) and **a document mode that hides the syntax** come after version 1.
- Rasf is **not signed with a certificate** yet; see [If a warning appears](#if-a-warning-appears).
- Version 1 is the desktop app. A web version and a VS Code extension come later.

Found a problem or have an idea? Open a new [issue](https://github.com/qunaieer/rasf/issues/new/choose) on GitHub (a free account is needed). For a problem, a few lines help a lot:

- what you did, what you expected, and what happened;
- a screenshot if you can, and a small piece of the file that shows it (nothing private);
- your system and the version of Rasf (in **Settings > About Rasf**).
