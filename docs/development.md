# Developing Rasf

How to build and test Rasf from source. How to contribute: [CONTRIBUTING.md](../CONTRIBUTING.md). How a release is made: [releasing.md](releasing.md).

## Project layout

```text
packages/core      file integrity, direction rules, Unicode inspection (no UI)
packages/formats   one module per file format
packages/editor    the editing surface (CodeMirror 6 adapter)
apps/desktop       desktop app (Tauri 2)
apps/web           the window (tabs, tools, settings); also runs in a browser and is the test harness
fixtures/          Arabic and mixed-direction test files
docs/              decisions and background
```

See [decisions.md](decisions.md) for the design decisions and the reasons behind them.


## Commands

Requires Node 22 (see `.nvmrc`).

```sh
npm install        # install the exact versions in package-lock.json
npm run dev        # serve the window in a browser (apps/web)
npm run lint       # ESLint, Prettier, package boundaries, the wording sheet
npm run wording    # write docs/wording.md again after changing interface text
npm run typecheck  # TypeScript, strict mode, every package
npm test           # Vitest unit tests
npm run build      # build every package
npm run test:e2e   # browser tests on Chromium, the engine of the Windows app (Playwright)
npm run test:e2e:all  # the same on Chromium, WebKit and Firefox (before release; decision D-028)
```

Before the first browser test run, download the browser once: `npx playwright install chromium` (add `webkit firefox` for `test:e2e:all`).

`npm install` also runs `scripts/patch-dependencies.mjs`, which applies a small, checked set of fixes to CodeMirror's text-direction code (see decision D-018 in `docs/decisions.md`). If it reports that the patch is out of date, delete the folder `node_modules/@codemirror/view` and run `npm install` again.

Speed with large files: `npm run fixtures:large` once, then `npm run speed:work` (work per key press, runs anywhere), `npm run speed -- --headed` (key press to screen; keep its window in front) and `npm run speed:memory`. Results and what they mean are in `docs/m0/speed.md`.

How the app looks is decided in [design.md](design.md). Keyboard shortcuts, screen-reader names and contrast: [accessibility.md](accessibility.md). Every interface text in English and Arabic: [wording.md](wording.md).

Library packages (`packages/*`) are used as TypeScript source by the apps; their `build` step is a strict compile check. Only apps produce build output.

Dependency versions are pinned exactly (`.npmrc` sets `save-exact`). Update them on purpose, never by range.

## Desktop app (Tauri)

The desktop app (`apps/desktop`) shows the same page (`apps/web`) inside a native window, using the operating system's own web engine. On Windows the window has no system title bar: the page's own strip is the title bar. Building it needs Rust as well as Node.

**1. Install the system requirements**

- **Windows:** [Microsoft C++ Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/) with the "Desktop development with C++" workload. WebView2 is already part of Windows 10 and 11.
- **macOS:** Xcode command-line tools: `xcode-select --install`.
- **Linux (Debian, Ubuntu):**
  ```sh
  sudo apt install libwebkit2gtk-4.1-dev build-essential curl wget file \
    libxdo-dev libssl-dev libayatana-appindicator3-dev librsvg2-dev
  ```

**2. Install Rust** with [rustup](https://rustup.rs/) (on Windows also `winget install Rustlang.Rustup`), then `rustup default stable`.

**3. Run or build**

```sh
npm run desktop:dev    # open the app; the page reloads when you change it
npm run desktop:build  # release build and installer
```

The installer is written to `apps/desktop/src-tauri/target/release/bundle/`. The `target` folder grows to several gigabytes; keep it out of any folder-sync tool.

`node apps/desktop/scripts/measure-start.mjs` measures the start time of the release build. The Desktop workflow, started by hand from the Actions tab, builds the app on Windows, macOS and Linux and keeps the installers, window screenshots and start times as artifacts. During development the app is checked on Windows only (decision D-021).

