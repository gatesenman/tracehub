# TraceHub

[English](README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · **한국어** · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Português](README.pt.md) · [Русский](README.ru.md)

이 컴퓨터의 여러 브라우저 이력과 탭 스냅샷을 통합하는 로컬 우선 데스크톱 앱.

**최신 릴리스:** [v1.2.16](https://github.com/gatesenman/tracehub/releases/tag/v1.2.16)

TraceHub(拾迹)는 로컬 우선 Electron 데스크톱 앱입니다. 여러 브라우저의 탐색 이력을 모으고, 종료 전에 실제로 열려 있는 탭을 스냅샷으로 저장해 정리하고 일괄 복원할 수 있습니다. 이 문서를 작성할 당시 최신 GitHub 릴리스는 v1.2.16입니다. 이력은 각 브라우저 자신의 이력 데이터베이스에 대해 읽기 전용이며, 앱은 그 데이터베이스에 다시 쓰지 않습니다.

## 스크린샷

![탭 브리지 확장이 연결된 오늘 대시보드](docs/screenshots/04-already-paired-no-prompt.png)

*탭 브리지 확장이 연결된 오늘 대시보드*

![오늘 대시보드의 실시간 탭 권한 요청](docs/screenshots/01-upgrade-first-open.png)

*오늘 대시보드의 실시간 탭 권한 요청*

![시간 트리에서 「Rust」 검색 결과](docs/screenshots/05-search.png)

*시간 트리에서 「Rust」 검색 결과*

![탭 스냅샷과 종료 전 정리](docs/screenshots/06-tab-snapshot.png)

*탭 스냅샷과 종료 전 정리*

## 기능

- 지원 브라우저와 프로필에서 로컬 탐색 이력을 통합하여 읽기 전용으로 가져옵니다.
- Chrome / Edge의 탭 스냅샷. '종료 전 정리' 흐름을 포함합니다. 먼저 열린 탭을 저장하고, 최근 기록을 동기화한 뒤, 동반 확장이 짝을 이룬 경우에만 확인 후 탭을 닫습니다.
- 확장이 페어링되지 않았을 때의 세션 파일 대체(미리보기는 실시간 탭 띠가 아닐 수 있음).
- 선택적 자동 스크린샷과 본문 추출은 기본적으로 꺼져 있으며, 녹음이 일시 중지된 동안에도 꺼진 채로 있습니다.
- 녹음 일시 중지, 도메인 차단 목록(확인 필요), 잡음 정리, 백업 / 복원 같은 개인정보 제어.
- 이력을 CSV / JSON으로 내보냅니다(파일 이름은 `TraceHub-`로 시작). 스냅샷은 따로 JSON으로 내보낼 수 있습니다.

## 중요 안내

- 앱은 각 브라우저 자신의 기록 데이터베이스에 안전하게 다시 쓸 수 없습니다. 탭을 복원하는 것은 URL을 다시 여는 것이며, 로그인 상태, 저장되지 않은 양식, 스크롤 위치, 메모리상의 페이지 상태는 복원하지 않습니다. 운영 체제의 종료 과정을 인수하거나, 브라우저 프로세스를 강제 종료하거나, 세션 파일을 읽기 위해서만 탭을 닫지 않습니다. 확장이 탭을 닫을 때 페이지 안의 「저장되지 않음」 안내가 나타나지 않을 수 있어, 닫기는 기본적으로 꺼져 있으며 확인 화면에서 이를 설명합니다. 세션 파일 스냅샷은 tabId로 탭을 닫도록 허용되지 않습니다.
- `package.json`은 현재 Windows 대상만 구성되어 있습니다(NSIS 설치와 휴대용). macOS / Linux는 `npm start`로 소스에서 실행할 수 있습니다. 그것이 해당 플랫폼용 설치 프로그램이 제공되거나 검증되었다는 뜻은 아닙니다. Linux에서 교차 패키징할 때 `afterPack`이 공식 win32-x64 Electron 31용 `better-sqlite3` 사전 빌드를 넣는 작업은 산출물의 형식이 올바른지만 확인하며, 실제 Windows 테스트를 대신하지 않습니다.

## 요구 사항

소스에서 실행하려면 Node.js 18+(권장은 20). 구성: Electron 31(메인 프로세스 + contextIsolation. 렌더러는 네이티브 JS), 로컬 통합 데이터베이스용 better-sqlite3, 잠긴 브라우저 이력 읽기(WAL 병합 포함)용 sql.js, 선택적 OpenAI 호환 Chat Completions, 공식 tabs / windows / tabGroups API를 쓰는 동반 Chrome / Edge Manifest V3 확장.

## 설치

소스에서:

```bash
npm ci          # 또는 npm install
npm run rebuild # Electron 31용 better-sqlite3를 다시 빌드(Node 단위 테스트에서는 이후에 npm rebuild better-sqlite3를 실행)
npm start
```

Windows 패키지(빌드한 경우):

```bash
npm ci
npm run rebuild
npm run pack:win   # TraceHub-1.2.16-setup.exe와 TraceHub-1.2.16-portable.exe를 만듭니다
```

## 사용 방법

첫 실행에서는 안내가 나옵니다. 이력을 읽을 브라우저 / 프로필을 고르고, 자동 스크린샷과 본문 추출을 켤지 정합니다(둘 다 기본은 꺼짐). 안내가 끝날 때까지 새 이력은 가져오지 않습니다. 앱은 실시간 탭 권한도 제공합니다. 동반 확장이 Chrome 또는 Edge에 로드되고 페어링된 후에만 지금 열린 탭을 볼 수 있습니다. "나중에"를 골라도 이력 동기화나 세션 파일에서 탭을 읽는 것에는 영향이 없습니다. 앱이 확장을 조용히 설치하거나 수정하지는 않습니다.

"종료 전 정리"(1.2.14): "탭 스냅샷 / 종료 전 정리"를 열거나, 오늘 페이지에서 "브라우저를 닫고 기록"을 클릭하세요. 먼저 열린 탭을 저장합니다(페어링된 확장: 현재 탭. 미페어링: 세션 파일 미리보기이며 실시간 띠가 아닐 수 있음). 저장이 성공한 뒤 최근 이력이 오늘과 시간 트리에 동기화됩니다. 탭은 확인 후, 그리고 확장이 페어링된 경우 "저장되지 않은 양식이 사라질 수 있음" 확인란 후에만 닫습니다. 저장이 실패하면 탭을 닫지 않습니다. 앱은 저장되지 않은 양식을 보호하지 않으며 브라우저 프로세스도 종료하지 않습니다.

## 구성

데이터는 앱 userData 디렉터리에 있습니다(설치된 Windows 빌드에서는 보통 `%APPDATA%/TraceHub/`. 개발 중 폴더 이름은 Electron의 `name` 필드에 따라 아직 `browser-history-hub`를 포함할 수 있습니다). 통합 데이터베이스는 `hub.sqlite`, 구성은 `config.json`, 스크린샷은 `thumbs/`, 백업은 `backups/`입니다. 이 파일들을 삭제하면 앱이 초기화됩니다. 이전에 옛 이름 BrowserHistoryHub를 썼다면, 앱이 옛 데이터베이스를 복사하려고 시도합니다. API 키는 로컬 `config.json`에만 저장됩니다. 탭 스냅샷 페어링 토큰은 로컬 `127.0.0.1` 브리지에만 사용됩니다.

## 기술 스택

- Electron 31
- better-sqlite3
- sql.js
- Chrome / Edge Manifest V3 확장

## 관련 문서

- [변경 기록](CHANGELOG.md)
- [개발 메모(중국어)](docs/开发说明.md)
- [라이선스](LICENSE)

## 기여

이슈와 풀 리퀘스트를 환영합니다. 저장소에 CONTRIBUTING.md, SECURITY.md 또는 CODE_OF_CONDUCT.md가 있으면 해당 문서를 따라 주세요.

## 라이선스

이 프로젝트는 MIT 라이선스입니다. 자세한 내용은 [LICENSE](LICENSE) 파일을 참고하세요.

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

