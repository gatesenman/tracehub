# 拾跡 TraceHub

[English](README.md) · [简体中文](README.zh-CN.md) · **繁體中文** · [日本語](README.ja.md) · [한국어](README.ko.md) · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Português](README.pt.md) · [Русский](README.ru.md)

本機優先的桌面應用：把多款瀏覽器的瀏覽歷史匯到一處，並把已打開的頁籤保存成可整理、可分批還原的快照。

**最新發行版:** [v1.2.16](https://github.com/gatesenman/tracehub/releases/tag/v1.2.16)

拾跡 TraceHub 是本機優先的 Electron 桌面應用。它把多款瀏覽器的瀏覽歷史匯到一處，並在關機前把真實已打開的頁籤保存成可整理、可分批還原的快照。撰寫本文時，GitHub 上的最新發行版爲 v1.2.16。對各瀏覽器自己的歷史庫，本應用唯讀不寫回。

## 介面截圖

![已連接頁籤橋擴充功能的今日速覽](docs/screenshots/04-already-paired-no-prompt.png)

*已連接頁籤橋擴充功能的今日速覽*

![今日速覽上的即時頁籤權限提示](docs/screenshots/01-upgrade-first-open.png)

*今日速覽上的即時頁籤權限提示*

![時間樹上的「Rust」搜尋結果](docs/screenshots/05-search.png)

*時間樹上的「Rust」搜尋結果*

![頁籤快照與關機前整理](docs/screenshots/06-tab-snapshot.png)

*頁籤快照與關機前整理*

## 功能特色

- 把受支持的瀏覽器和配置中的本機瀏覽歷史唯讀地匯總到一處。
- 面向 Chrome / Edge 的頁籤快照，包含「關機前整理」：先保存打開的頁籤並同步最近歷史；已配對配套擴充時，確認後才會關頁籤。
- 未配對擴充時，可從會話文件讀取頁籤（預覽可能不是此刻的頁籤條）。
- 自動截圖與自動抓取正文預設關閉，暫停記錄期間也不會運行。
- 隱私相關能力包括暫停記錄、域名黑名單（需確認）、噪音淨化和備份還原。
- 歷史可匯出爲 CSV / JSON（文件名以 `TraceHub-` 開頭）。快照可單獨匯出 JSON。

## 重要說明

- 不能安全地寫回各瀏覽器自己的歷史庫。頁籤還原是重新打開網址，不能還原登入狀態、未提交表單、滾動位置或頁面記憶體。不會接管操作系統的關機過程，不會強殺瀏覽器處理程序，也不會爲了讀會話文件而結束瀏覽器。擴充關閉頁籤時，網頁自己的「未保存」提示可能不會出現，所以預設不關閉，確認時會明確告知。會話文件快照禁止按 tabId 關閉。
- `package.json` 目前只配置了 Windows 目標（NSIS 安裝包 + portable）。macOS / Linux 可以用 `npm start` 跑源碼，不代表已提供或驗證過這些平臺的安裝包。在 Linux 上交叉打包時，`afterPack` 會把官方 win32-x64 Electron 31 預編譯 `better-sqlite3` 換進產物；這只能證明產物文件格式完整，不能代替 Windows 真機運行驗證。

## 執行環境

從源碼運行需要 Node.js 18+（推薦 20）。技術棧：Electron 31（主處理程序 + contextIsolation；渲染層爲原生 JS）、本機統一庫 better-sqlite3、用 sql.js 唯讀解析被鎖定的瀏覽器歷史（含 WAL 合併）、可選 OpenAI 相容 Chat Completions，以及配套的 Chrome / Edge Manifest V3 擴充（官方 tabs / windows / tabGroups API）。

## 安裝

從源碼運行：

```bash
npm ci          # 或 npm install
npm run rebuild # 針對 Electron 31 重建 better-sqlite3（Node 單測請再用 npm rebuild better-sqlite3 還原）
npm start
```

打包 Windows 安裝包（如需自行構建）：

```bash
npm ci
npm run rebuild
npm run pack:win   # 產出 TraceHub-1.2.16-setup.exe 與 TraceHub-1.2.16-portable.exe
```

## 使用說明

第一次啓動會顯示引導：勾選要讀取歷史的瀏覽器 / Profile，並選擇是否開啓自動截圖、自動抓取正文（預設都關閉）。未完成引導前不會匯入新的歷史。同時會提示開啓即時頁籤權限：只有在 Chrome 或 Edge 載入配套擴充並完成配對後，才能獲取此刻打開的頁籤。選擇稍後不影響歷史同步和「從會話文件讀取頁籤」。應用不會替你靜默安裝或改動擴充。

關機前整理（1.2.14）：打開「頁籤快照 / 關機前整理」，或在今日頁點擊「關閉瀏覽器並記錄」。先保存打開的頁籤（已配對擴充時保存此刻頁籤；未配對時進入會話文件預覽，可能不是此刻頁籤條）。保存成功後會同步最近瀏覽歷史到今日和時間樹。已配對擴充時，確認並勾選「未保存表單可能丟失」後才會按頁籤關閉。保存失敗不會關閉任何頁籤。不能保護未保存的表單，也不會結束瀏覽器處理程序。

## 設定

資料在應用的 userData 目錄（安裝版 Windows 一般爲 `%APPDATA%/TraceHub/`，開發模式下可能仍帶 `browser-history-hub` 目錄名，取決於 Electron 的 `name` 字段）。統一庫是 `hub.sqlite`，配置是 `config.json`，截圖在 `thumbs/`，備份在 `backups/`。刪除這些文件即可重置。若你以前用過舊名 BrowserHistoryHub，應用會嘗試把舊庫複製過來。API Key 只保存在本機 `config.json`。頁籤快照的配對令牌也只用於本機 `127.0.0.1` 橋接。

## 技術棧

- Electron 31
- better-sqlite3
- sql.js
- Chrome / Edge Manifest V3 extension

## 相關文件

- [更新日誌](CHANGELOG.md)
- [開發說明](docs/开发说明.md)
- [許可證](LICENSE)

## 貢獻

歡迎透過 Issue 和 Pull Request 參與，詳見 [CONTRIBUTING.md](CONTRIBUTING.md)。安全問題請按 [SECURITY.md](SECURITY.md) 私下回報。參與時請遵守 [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)。

## 安全性

請透過 [GitHub Security Advisories](https://github.com/gatesenman/tracehub/security/advisories/new) 私下回報安全漏洞，不要在公開 Issue 中回報。詳見 [SECURITY.md](SECURITY.md)。

## 授權條款

本專案使用 MIT 授權條款。詳見 [LICENSE](LICENSE) 檔案。

## 版本检查与更新

- **当前版本**：见本仓库 `package.json` / `VERSION` / 应用关于对话框中的版本号。
- **检查最新版**：打开 [GitHub Releases](https://github.com/gatesenman/tracehub/releases/latest)，或在桌面应用中使用 **帮助 → 检查更新…**（若提供）。
- **在线更新**：桌面安装版可从关于/帮助入口下载最新 Release 安装包并打开安装；库与 CLI 请使用对应包管理器或 `git pull` 后按文档重新安装。
- **命令行检查（可选）**：

```bash
curl -s https://api.github.com/repos/gatesenman/tracehub/releases/latest | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('tag_name'), d.get('html_url'))"
```

## 版权说明

Copyright © 2026 gaosichun540（ken · https://x.com/gaosichun540）

