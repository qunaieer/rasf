<p align="center">
  <img src="assets/icon/rasf-icon.svg" width="96" alt="">
</p>

<h1 align="center">Rasf · رصف</h1>

<p align="center" dir="rtl" lang="ar"><b>رصفٌ يليق بالعربية</b></p>

<p align="center">
  <b>A text editor that respects how Arabic works: edit in both directions without breaking the structure of your text.</b><br>
  محرر للملفات النصية يراعي طبيعة العربية، ويتيح التحرير متعدد الاتجاهات دون الإخلال ببنية النصوص.
</p>

<p align="center">
  <a href="https://github.com/qunaieer/rasf/releases/latest"><b>Download</b></a> ·
  <a href="docs/guide/en.md">User guide</a> ·
  <a href="docs/guide/ar.md">دليل المستخدم</a> ·
  Windows, macOS, Linux · MIT
</p>

![Rasf with a JSON file: the syntax reads left to right, each Arabic text reads right to left](docs/images/window-json.png)

## Why

Text files such as JSON, XML, YAML and Markdown are written left to right, but the Arabic inside them reads right to left. In ordinary editors the two collide: words swap places, brackets and punctuation jump, the selection breaks into pieces and the caret moves where you do not expect. Rasf gives every piece of text its own direction, **on the screen only**: the file is never changed to make it look right. Any text file opens; JSON, XML, YAML and Markdown are the formats it knows best.

## What it does

- **Arabic reads as it is written,** inside the syntax of each format, and each line can start on the left, on the right, or on the side of its own text.
- **The selection stays in one piece** where Arabic and English meet, and the caret, deletion, Home and End go where you expect.
- **The keyboard follows the caret:** in an Arabic word you type Arabic, in an English word English, without switching the keyboard.
- **Search that knows Arabic:** it can ignore diacritics, the forms of alef and hamza, and tatweel.
- **Your choice of digits:** 123 or ١٢٣, whatever the keyboard gives.
- **The Fields view** for JSON, YAML and XML: every value is a box, so Arabic values are easy to edit and typing never breaks the syntax.
- **Warnings that protect the file:** an Arabic comma or Arabic digits where the format needs its own, most fixed in one click.
- **The file stays yours.** No hidden direction marks; open and save an unedited file and you get the same bytes. Hidden characters already in a file are shown and can be removed.
- **A calm window** in Arabic or English, five themes light and dark, Markdown preview, and updates only if you allow them.

![The Arabic interface in a dark theme, a Markdown file with its preview](docs/images/window-markdown-arabic.png)

## Status

Version 1 is in testing (`1.0.0-beta`). The installers are not code-signed yet: the [user guide](docs/guide/en.md#if-a-warning-appears) explains the warning and how to check a download. The project has applied for free code signing from the SignPath Foundation: see the [code signing policy](docs/code-signing/en.md).

## Build from source

Node 22 and, for the desktop app, Rust.

```sh
npm install
npm run dev            # the window in a browser
npm run desktop:dev    # the desktop app
```

Everything else, from the project layout to the tests: [docs/development.md](docs/development.md). Design decisions and their reasons: [docs/decisions.md](docs/decisions.md). Contributions in English or Arabic are welcome: [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE). The bundled fonts are under the SIL Open Font License.
