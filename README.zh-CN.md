# 拾迹 TraceHub

[English](README.md) · **简体中文** · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Português](README.pt.md) · [Русский](README.ru.md)

本机优先的桌面应用：把多款浏览器的浏览历史汇到一处，并把已打开的页签保存成可整理、可分批恢复的快照。

**最新发行版:** [v1.2.16](https://github.com/gatesenman/tracehub/releases/tag/v1.2.16)

拾迹 TraceHub 是本机优先的 Electron 桌面应用。它把多款浏览器的浏览历史汇到一处，并在关机前把真实已打开的页签保存成可整理、可分批恢复的快照。撰写本文时，GitHub 上的最新发行版为 v1.2.16。对各浏览器自己的历史库，本应用只读不写回。

## 界面截图

![已连接页签桥扩展的今日速览](docs/screenshots/04-already-paired-no-prompt.png)

*已连接页签桥扩展的今日速览*

![今日速览上的实时页签权限提示](docs/screenshots/01-upgrade-first-open.png)

*今日速览上的实时页签权限提示*

![时间树上的「Rust」搜索结果](docs/screenshots/05-search.png)

*时间树上的「Rust」搜索结果*

![页签快照与关机前整理](docs/screenshots/06-tab-snapshot.png)

*页签快照与关机前整理*

## 功能特性

- 把受支持的浏览器和配置中的本机浏览历史只读地汇总到一处。
- Windows 上的 Chrome / Edge 浏览器工作区为试验功能，启用后会尝试在后台读取本地会话文件并整理网页。配对扩展仍可手动保存实时页签。
- 「今日」按时段和域名归组。收藏夹最多两级，支持自动归类和手动维护。
- 自动截图与自动抓取正文默认关闭，暂停记录期间也不会运行。
- 隐私相关能力包括暂停记录、域名黑名单（需确认）、噪音净化和备份恢复。
- 历史可导出为 CSV / JSON（文件名以 `TraceHub-` 开头）。快照可单独导出 JSON。

## 重要说明

- 不能安全地写回各浏览器自己的历史库。页签恢复是重新打开网址，不能恢复登录状态、未提交表单、滚动位置或页面内存。不会接管操作系统的关机过程，不会强杀浏览器进程，也不会为了读会话文件而结束浏览器。扩展关闭页签时，网页自己的“未保存”提示可能不会出现，所以默认不关闭，确认时会明确告知。会话文件快照禁止按 tabId 关闭。
- `package.json` 目前只配置了 Windows 目标（NSIS 安装包 + portable）。macOS / Linux 可以用 `npm start` 跑源码，不代表已提供或验证过这些平台的安装包。在 Linux 上交叉打包时，`afterPack` 会把官方 win32-x64 Electron 31 预编译 `better-sqlite3` 换进产物；这只能证明产物文件格式完整，不能代替 Windows 真机运行验证。

## 运行环境

从源码运行需要 Node.js 22.12 或更高版本（推荐 24 LTS）。技术栈：Electron 31（主进程 + contextIsolation；渲染层为原生 JS）、本机统一库 better-sqlite3、用 sql.js 只读解析被锁定的浏览器历史（含 WAL 合并）、可选 OpenAI 兼容 Chat Completions，以及配套的 Chrome / Edge Manifest V3 扩展（官方 tabs / windows / tabGroups API）。

## 安装

从源码运行：

```bash
npm ci          # 或 npm install
npm run rebuild # 针对 Electron 31 重建 better-sqlite3（Node 单测请再用 npm rebuild better-sqlite3 恢复）
npm start
```

打包 Windows 安装包（如需自行构建）：

```bash
npm ci
npm run rebuild
npm run pack:win   # 产出 TraceHub-1.2.16-setup.exe 与 TraceHub-1.2.16-portable.exe
```

## 使用说明

第一次启动会显示引导：勾选要读取历史的浏览器 / Profile，并选择是否开启自动截图、自动抓取正文（默认都关闭）。未完成引导前不会导入新的历史。同时会提示开启实时页签权限：只有在 Chrome 或 Edge 加载配套扩展并完成配对后，才能获取此刻打开的页签。选择稍后不影响历史同步和「从会话文件读取页签」。应用不会替你静默安装或改动扩展。

在「今日 → 浏览器工作区」启用后台整理，每 20 秒尝试准备一份本地工作区。核对已保存的网页后，可向检测到的浏览器窗口发出正常关闭请求。Chrome 和 Edge 运行时可能独占锁住会话文件，读不到可核对的会话时，「收工，关闭浏览器」不可用。浏览器也可能尚未把最近打开的网页写入文件。恢复时按原浏览器配置和窗口重新打开已保存的 HTTP(S) 网址。

收藏夹可用侧栏的「新建文件夹」和每个目录的「···」管理。自动归类会参考同站点的既有收藏，同类链接逐渐增多时可以形成二级目录。手动移动、重命名或删除目录后，已有收藏的手动归属会保留。

## 配置

数据在应用的 userData 目录（安装版 Windows 一般为 `%APPDATA%/TraceHub/`，开发模式下可能仍带 `browser-history-hub` 目录名，取决于 Electron 的 `name` 字段）。统一库是 `hub.sqlite`，配置是 `config.json`，截图在 `thumbs/`，备份在 `backups/`。删除这些文件即可重置。若你以前用过旧名 BrowserHistoryHub，应用会尝试把旧库复制过来。API Key 只保存在本机 `config.json`。页签快照的配对令牌也只用于本机 `127.0.0.1` 桥接。

## 技术栈

- Electron 31
- better-sqlite3
- sql.js
- Chrome / Edge Manifest V3 extension

## 相关文档

- [更新日志](CHANGELOG.md)
- [开发说明](docs/开发说明.md)
- [许可证](LICENSE)

## 贡献

欢迎通过 Issue 和 Pull Request 参与，详见 [CONTRIBUTING.md](CONTRIBUTING.md)。安全问题请按 [SECURITY.md](SECURITY.md) 私下报告。参与时请遵守 [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)。

## 安全

请通过 [GitHub Security Advisories](https://github.com/gatesenman/tracehub/security/advisories/new) 私下报告安全漏洞，不要在公开 Issue 中报告。详见 [SECURITY.md](SECURITY.md)。

## 许可证

本项目使用 MIT 许可证。详见 [LICENSE](LICENSE) 文件。

## 版本检查与更新

- **当前版本**：见本仓库 `package.json` 或应用的 **设置 → 系统 → 关于 TraceHub**。
- **检查更新**：在支持此入口的版本中，打开 **设置 → 系统 → 检查更新…**。也可以直接访问 [GitHub Releases](https://github.com/gatesenman/tracehub/releases/latest)。
- **下载新版**：应用通过默认浏览器打开适用的 Windows 安装包或便携版下载，其他平台可查看发布页。下载完成后按所用版本手动更新。
- **命令行检查（可选）**：

```bash
curl -s https://api.github.com/repos/gatesenman/tracehub/releases/latest | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('tag_name'), d.get('html_url'))"
```
