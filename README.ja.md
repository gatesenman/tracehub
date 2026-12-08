# TraceHub

[English](README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · **日本語** · [한국어](README.ko.md) · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Português](README.pt.md) · [Русский](README.ru.md)

このコンピュータ上の複数ブラウザの履歴とタブスナップショットをまとめる、ローカル優先のデスクトップアプリ。

**最新リリース:** [v1.2.16](https://github.com/gatesenman/tracehub/releases/tag/v1.2.16)

TraceHub（拾迹）はローカル優先の Electron デスクトップアプリです。複数ブラウザの閲覧履歴を集め、終了前に、実際に開いているタブをスナップショットとして保存し、整理して一括復元できます。本稿執筆時点の最新 GitHub リリースは v1.2.16 です。履歴は各ブラウザ自身の履歴データベースに対して読み取り専用で、アプリはそれらのデータベースへ書き戻しません。

## スクリーンショット

![タブブリッジ拡張が接続された「今日」のダッシュボード](docs/screenshots/04-already-paired-no-prompt.png)

*タブブリッジ拡張が接続された「今日」のダッシュボード*

![「今日」のダッシュボード上のリアルタイムタブ権限の確認](docs/screenshots/01-upgrade-first-open.png)

*「今日」のダッシュボード上のリアルタイムタブ権限の確認*

![時間ツリー上の「Rust」検索結果](docs/screenshots/05-search.png)

*時間ツリー上の「Rust」検索結果*

![タブスナップショットとシャットダウン前の整理](docs/screenshots/06-tab-snapshot.png)

*タブスナップショットとシャットダウン前の整理*

## 機能

- 対応ブラウザとプロファイルから、ローカル閲覧履歴を統一して読み取り専用で取り込みます。
- Chrome / Edge のタブスナップショット。「終了前の整理」の流れを含みます。まず開いているタブを保存し、最近の履歴を同期し、付属拡張が対になっているときだけ、確認のあとタブを閉じます。
- 拡張が対になっていないときのセッションファイルのフォールバック（プレビューはライブのタブ帯ではないことがあります）。
- 任意の自動スクリーンショットと本文抽出は既定でオフです。録画を一時停止している間もオフのままです。
- 録画の一時停止、ドメイン拒否リスト（確認が必要）、ノイズ除去、バックアップ / 復元などのプライバシー操作。
- 履歴を CSV / JSON として書き出します（ファイル名は `TraceHub-` で始まります）。スナップショットは単独で JSON 書き出しできます。

## 注意事項

- アプリは各ブラウザ自身の履歴データベースへ安全に書き戻すことはできません。タブの復元は URL を開き直すことであり、ログイン状態、未保存のフォーム、スクロール位置、メモリ上のページ状態は復元しません。オペレーティングシステムの終了処理を引き継いだり、ブラウザプロセスを強制終了したり、セッションファイルを読むためだけにタブを閉じたりはしません。拡張がタブを閉じるとき、ページ内の「未保存」の確認が出ないことがあるため、閉じる操作は既定でオフであり、確認画面でこの点を説明します。セッションファイルのスナップショットは、tabId によるタブのクローズを許可されません。
- `package.json` は現在、Windows 対象だけを構成しています（NSIS セットアップとポータブル）。macOS / Linux では `npm start` でソースから実行できます。それはそれらのプラットフォーム向けインストーラーが提供または検証されたことを意味しません。Linux 上でのクロスパッキングで `afterPack` が公式の win32-x64 Electron 31 向け `better-sqlite3` 事前構築に差し替える処理は、成果物の形式が正しいことだけを確認し、実際の Windows 試験の代わりにはなりません。

## 動作環境

ソースから動かすには Node.js 18+（推奨は 20）。構成：Electron 31（メインプロセス + contextIsolation。レンダラはネイティブ JS）、ローカル統合データベース向けの better-sqlite3、ロックされたブラウザ履歴の読み取り（WAL 結合を含む）向けの sql.js、任意の OpenAI 互換 Chat Completions、公式の tabs / windows / tabGroups API を使うコンパニオンの Chrome / Edge Manifest V3 拡張。

## インストール

ソースから：

```bash
npm ci          # または npm install
npm run rebuild # Electron 31 向けに better-sqlite3 を再構築（Node 単体試験では、そのあと npm rebuild better-sqlite3 を実行）
npm start
```

Windows パッケージ（構築した場合）：

```bash
npm ci
npm run rebuild
npm run pack:win   # TraceHub-1.2.16-setup.exe と TraceHub-1.2.16-portable.exe を生成
```

## 使い方

初回起動では案内が表示されます。履歴を読むブラウザ / プロファイルを選び、自動スクリーンショットと本文抽出を有効にするかを決めます（どちらも既定はオフ）。案内が終わるまで、新しい履歴は取り込まれません。アプリはライブタブの許可も用意します。コンパニオン拡張が Chrome または Edge に読み込まれ、対になってからだけ、今開いているタブを見られます。「あとで」を選んでも、履歴同期やセッションファイルからのタブ読み取りには影響しません。アプリは拡張を静かに入れたり変更したりしません。

「終了前の整理」（1.2.14）：「タブスナップショット / 終了前の整理」を開くか、今日のページで「ブラウザを閉じて記録」をクリックします。まず開いているタブを保存します（対になった拡張：現在のタブ。未対：セッションファイルのプレビューで、ライブの帯ではないことがあります）。保存が成功したあと、最近の履歴が今日と時間ツリーに同期されます。タブを閉じるのは、確認後、かつ拡張が対になっているときの「未保存のフォームが失われることがあります」チェックのあとだけです。保存に失敗すると、タブは閉じません。アプリは未保存のフォームを保護せず、ブラウザプロセスも終了しません。

## 設定

データはアプリの userData ディレクトリにあります（導入済みの Windows ビルドでは通常 `%APPDATA%/TraceHub/`。開発時のフォルダ名は、Electron の `name` フィールドに応じて、まだ `browser-history-hub` を含むことがあります）。統合データベースは `hub.sqlite`、構成は `config.json`、スクリーンショットは `thumbs/`、バックアップは `backups/` です。これらのファイルを削除するとアプリはリセットされます。以前に古い名前 BrowserHistoryHub を使っていた場合、アプリは古いデータベースのコピーを試みます。API キーはローカルの `config.json` にだけ保存されます。タブスナップショットのペアリングトークンは、ローカルの `127.0.0.1` ブリッジにだけ使われます。

## 技術スタック

- Electron 31
- better-sqlite3
- sql.js
- Chrome / Edge Manifest V3 拡張

## 関連ドキュメント

- [変更履歴](CHANGELOG.md)
- [開発メモ（中国語）](docs/开发说明.md)
- [ライセンス](LICENSE)

## 貢献

Issue とプルリクエストを歓迎します。リポジトリに CONTRIBUTING.md、SECURITY.md、または CODE_OF_CONDUCT.md がある場合は、それらに従ってください。

## ライセンス

このプロジェクトは MIT ライセンスです。詳細は [LICENSE](LICENSE) を参照してください。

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

