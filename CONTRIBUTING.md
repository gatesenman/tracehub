# Contributing to tracehub / 贡献指南

Thank you for your interest in contributing to `tracehub`. / 感谢你愿意参与 `tracehub`。



## Issues

- Search existing issues before opening a new one.
- Use the bug or feature templates when they are available (`.github/ISSUE_TEMPLATE/`).
- Include the OS, app or package version, and steps to reproduce.
- Do not include secrets, tokens, or personal data.

- 开新 Issue 前请先搜索是否已有同类问题。
- 若仓库提供了缺陷或功能模板（`.github/ISSUE_TEMPLATE/`），请使用模板。
- 请写明操作系统、应用或包版本，以及复现步骤。
- 不要在 Issue 中粘贴密钥、令牌或个人数据。

## Pull Requests

- Keep changes focused and describe what you changed and why.
- Run the project’s existing tests, typecheck, or build commands when they are documented in the README.
- Do not commit secrets, `.env` files with real values, `node_modules`, build output, or logs.

- 请保持改动范围集中，并说明改了什么、为什么改。
- 若 README 中已有测试、类型检查或构建命令，请在提交前运行。
- 不要提交密钥、含真实配置的 `.env`、`node_modules`、构建产物或日志。

## Local development / 本地开发

Follow the commands and prerequisites documented in this repository’s README (and `package.json` / other manifest files when present). Do not invent a toolchain that is not written down in the repo.

请以本仓库 README（以及已有的 `package.json` 等清单文件）中写明的命令与前置条件为准，不要臆造仓库未记录的工具链。

### Prerequisites documented in the README / README 中已写明的前置条件

Node.js 22.12 or later (24 LTS recommended) to run from source. Stack: Electron 31 (main process + contextIsolation; renderer is native JS), better-sqlite3 for the local unified database, sql.js to read locked browser history (including WAL merge), optional OpenAI-compatible Chat Completions, and a companion Chrome / Edge Manifest V3 extension that uses the official tabs / windows / tabGroups APIs.

### Documented install / build / run steps / README 中已写明的安装、构建或运行步骤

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
npm run pack:win   # produces TraceHub-<version>-setup.exe and TraceHub-<version>-portable.exe
```

Do not commit secrets, `.env` files with real values, API keys, `node_modules`, build output (`dist/`, `target/`, etc.), or logs.

不要提交密钥、含真实配置的 `.env`、API 密钥、`node_modules`、构建产物（如 `dist/`、`target/`）或日志。

## Security / 安全

Do not report vulnerabilities in public issues. Follow [SECURITY.md](SECURITY.md) and use GitHub Security Advisories.

请勿在公开 Issue 中报告安全漏洞，请遵循 [SECURITY.md](SECURITY.md)，并通过 GitHub Security Advisories 私下报告。

## Code of Conduct / 行为准则

Please follow [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).

参与本项目时请遵守 [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)。

## License / 许可

By contributing, you agree that your contributions will be licensed under the MIT License. See [LICENSE](LICENSE).

提交即表示你同意将贡献按 MIT 许可证授权，详见 [LICENSE](LICENSE)。
