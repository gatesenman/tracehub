# TraceHub

**English** · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Português](README.pt.md) · [Русский](README.ru.md)

A local-first desktop app that unifies multi-browser history and tab snapshots on this computer.

**Latest release:** [v1.2.16](https://github.com/gatesenman/tracehub/releases/tag/v1.2.16)

TraceHub (拾迹) is a local-first Electron desktop app for browser history, bookmarks and tab snapshots. It reads browser history databases without modifying them.

## Screenshots

![Today dashboard with the tab-bridge extension connected](docs/screenshots/04-already-paired-no-prompt.png)

*Today dashboard with the tab-bridge extension connected*

![Live tab permission prompt on the Today dashboard](docs/screenshots/01-upgrade-first-open.png)

*Live tab permission prompt on the Today dashboard*

![Search results for “Rust” on the time tree](docs/screenshots/05-search.png)

*Search results for “Rust” on the time tree*

![Tab snapshot and pre-shutdown organize](docs/screenshots/06-tab-snapshot.png)

*Tab snapshot and pre-shutdown organize*

## Features

- Unified, read-only import of local browsing history from supported browsers and profiles.
- Experimental Windows browser workspace for Chrome and Edge. While enabled, it tries to read and organize tabs from local session files in the background. The companion extension still supports manual live-tab snapshots.
- Today groups pages from the same domain within each hour. Bookmark folders support two levels, automatic filing and manual edits.
- Optional automatic screenshots and body extraction are off by default, and they also stay off while recording is paused.
- Privacy controls such as pausing recording, a domain blocklist (requires confirmation), noise cleanup, and backup/restore.
- Export history as CSV / JSON (filenames start with `TraceHub-`). Snapshots can be exported as JSON on their own.

## Important notes

- The app cannot safely write back into each browser's own history database. Restoring tabs means reopening URLs; it does not restore login state, unsaved forms, scroll position, or in-memory page state. It does not take over the operating system's shutdown process, force-kill browser processes, or close tabs just to read session files. When the extension closes tabs, in-page “unsaved” prompts may not appear, so closing is off by default and the confirmation explains this. Session-file snapshots are not allowed to close tabs by tabId.
- `package.json` is currently configured only for Windows targets (NSIS setup and portable). macOS / Linux can run from source with `npm start`; that does not mean installers for those platforms have been provided or verified. Cross-packing on Linux with `afterPack` swapping in the official win32-x64 Electron 31 prebuild of `better-sqlite3` only checks that the artifact is well-formed; it does not replace a real Windows test.

## Requirements

Node.js 22.12 or later (24 LTS recommended) to run from source. Stack: Electron 31 (main process + contextIsolation; renderer is native JS), better-sqlite3 for the local unified database, sql.js to read locked browser history (including WAL merge), optional OpenAI-compatible Chat Completions, and a companion Chrome / Edge Manifest V3 extension that uses the official tabs / windows / tabGroups APIs.

## Installation

From source:

```bash
npm ci          # or npm install
npm run rebuild # rebuild better-sqlite3 for Electron 31 (for Node unit tests, run npm rebuild better-sqlite3 afterwards)
npm start
```

Windows packages (when built):

```bash
npm ci
npm run rebuild
npm run pack:win   # produces TraceHub-1.2.16-setup.exe and TraceHub-1.2.16-portable.exe
```

## Usage

The first launch shows onboarding: choose which browsers / profiles to read history from, and whether to enable automatic screenshots and body extraction (both off by default). New history is not imported until onboarding is finished. The app also offers a live-tab permission: only after the companion extension is loaded in Chrome or Edge and paired can it see the tabs that are open right now. Choosing “later” does not affect history sync or reading tabs from session files. The app does not silently install or modify the extension for you.

Open the browser workspace from Today and enable background organization. The app tries to prepare a local recovery point every 20 seconds. Review the saved URLs before requesting normal window closure. Chrome and Edge can exclusively lock active session files on Windows. While a matching session is unreadable, closing from the workspace is unavailable. A readable session file can still lag behind tabs that the browser has yet to write. Restore reopens saved HTTP(S) URLs by browser profile and window.

## Configuration

Data lives in the app userData directory (for the installed Windows build this is typically `%APPDATA%/TraceHub/`; in development the folder name may still include `browser-history-hub`, depending on Electron's `name` field). The unified database is `hub.sqlite`, config is `config.json`, screenshots are in `thumbs/`, and backups are in `backups/`. Deleting these files resets the app. If you previously used the old name BrowserHistoryHub, the app tries to copy the old database over. API keys are stored only in the local `config.json`. Tab-snapshot pairing tokens are used only for the local `127.0.0.1` bridge.

## Tech stack

- Electron 31
- better-sqlite3
- sql.js
- Chrome / Edge Manifest V3 extension

## Documentation

- [Changelog](CHANGELOG.md)
- [Development notes (Chinese)](docs/开发说明.md)
- [License](LICENSE)

## Contributing

Issues and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md). Please report security issues privately as described in [SECURITY.md](SECURITY.md), and follow [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) when participating.

## Security

Please report vulnerabilities privately via [GitHub Security Advisories](https://github.com/gatesenman/tracehub/security/advisories/new). Do not open public issues for security reports. See [SECURITY.md](SECURITY.md).

## License

This project is licensed under the MIT license. See the [LICENSE](LICENSE) file for details.

## Version checks and updates

In versions with the in-app update checker, open **Settings → System → Check for updates** (设置 → 系统 → 检查更新…). The matching Windows setup or portable asset downloads in your default browser. Install or replace it once the download is complete. You can also visit [GitHub Releases](https://github.com/gatesenman/tracehub/releases/latest).

Check from the command line:

```bash
curl -s https://api.github.com/repos/gatesenman/tracehub/releases/latest | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('tag_name'), d.get('html_url'))"
```
