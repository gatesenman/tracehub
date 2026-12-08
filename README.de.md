# TraceHub

[English](README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Español](README.es.md) · [Français](README.fr.md) · **Deutsch** · [Português](README.pt.md) · [Русский](README.ru.md)

Eine lokal vorrangige Desktop-App, die den Verlauf mehrerer Browser und Register-Momentaufnahmen auf diesem Rechner vereinheitlicht.

**Aktuelle Version:** [v1.2.16](https://github.com/gatesenman/tracehub/releases/tag/v1.2.16)

TraceHub (拾迹) ist eine lokal vorrangige Electron-Desktop-App. Sie sammelt den Browserverlauf mehrerer Browser und kann vor dem Herunterfahren die tatsächlich geöffneten Register als Momentaufnahmen speichern, die Sie ordnen und stapelweise wiederherstellen können. Die neueste GitHub-Version zum Zeitpunkt der Erstellung dieses Dokuments ist v1.2.16. Der Verlauf ist gegenüber der eigenen Verlaufsdatenbank jedes Browsers schreibgeschützt: die App schreibt nicht in diese Datenbanken zurück.

## Screenshots

![Heutiges Dashboard mit verbundener Tab-Bridge-Erweiterung](docs/screenshots/04-already-paired-no-prompt.png)

*Heutiges Dashboard mit verbundener Tab-Bridge-Erweiterung*

![Berechtigungsabfrage für Live-Tabs auf dem heutigen Dashboard](docs/screenshots/01-upgrade-first-open.png)

*Berechtigungsabfrage für Live-Tabs auf dem heutigen Dashboard*

![Suchergebnisse für „Rust“ im Zeitbaum](docs/screenshots/05-search.png)

*Suchergebnisse für „Rust“ im Zeitbaum*

![Tab-Snapshot und Organisation vor dem Herunterfahren](docs/screenshots/06-tab-snapshot.png)

*Tab-Snapshot und Organisation vor dem Herunterfahren*

## Funktionen

- Vereinheitlichter schreibgeschützter Import des lokalen Browserverlaufs aus unterstützten Browsern und Profilen.
- Tab-Momentaufnahmen für Chrome / Edge, einschließlich eines Ablaufs „vor dem Beenden aufräumen“: zuerst offene Tabs speichern, den jüngsten Verlauf synchronisieren und Tabs nur nach Bestätigung schließen, wenn die Begleiterweiterung gekoppelt ist.
- Sitzungsdatei-Rückfall, wenn die Erweiterung nicht gekoppelt ist (die Vorschau ist möglicherweise nicht die Live-Registerleiste).
- Optionale automatische Bildschirmfotos und Textextraktion sind standardmäßig aus und bleiben auch aus, solange die Aufzeichnung angehalten ist.
- Datenschutzsteuerungen wie das Anhalten der Aufzeichnung, eine Domänensperrliste (Bestätigung erforderlich), Rauschbereinigung und Sicherung / Wiederherstellung.
- Exportieren Sie den Verlauf als CSV / JSON (Dateinamen beginnen mit `TraceHub-`). Momentaufnahmen können getrennt als JSON exportiert werden.

## Wichtige Hinweise

- Die App kann nicht sicher in die eigene Verlaufsdatenbank jedes Browsers zurückschreiben. Das Wiederherstellen von Tabs bedeutet, URLs erneut zu öffnen; es stellt nicht den Anmeldestatus, ungespeicherte Formulare, die Scrollposition oder den Seitenzustand im Speicher wieder her. Sie übernimmt nicht den Herunterfahrvorgang des Betriebssystems, beendet Browserprozesse nicht zwangsweise und schließt Tabs nicht nur, um Sitzungsdateien zu lesen. Wenn die Erweiterung Tabs schließt, erscheinen die Hinweise „ungespeichert“ in der Seite möglicherweise nicht, daher ist das Schließen standardmäßig aus und die Bestätigung erklärt das. Schnappschüsse von Sitzungsdateien dürfen Tabs nicht per tabId schließen.
- `package.json` ist derzeit nur für Windows-Ziele konfiguriert (NSIS-Setup und portable Variante). macOS / Linux können mit `npm start` aus dem Quellcode laufen; das heißt nicht, dass Installer für diese Plattformen bereitgestellt oder geprüft wurden. Das Gegenpacken unter Linux, bei dem `afterPack` die offizielle win32-x64-Electron-31-Vorbildung von `better-sqlite3` einsetzt, prüft nur, dass das Artefakt wohlgeformt ist; es ersetzt keinen echten Windows-Test.

## Voraussetzungen

Node.js 18+ (20 empfohlen), um es aus dem Quellcode auszuführen. Bestand: Electron 31 (Hauptprozess + contextIsolation; der Renderer ist natives JS), better-sqlite3 für die lokale vereinheitlichte Datenbank, sql.js zum Lesen gesperrter Browserverläufe (einschließlich WAL-Zusammenführung), optionale OpenAI-kompatible Chat Completions und eine begleitende Chrome- / Edge-Manifest-V3-Erweiterung, die die offiziellen tabs- / windows- / tabGroups-APIs verwendet.

## Installation

Aus dem Quellcode:

```bash
npm ci          # oder npm install
npm run rebuild # better-sqlite3 für Electron 31 neu erstellen (für Node-Einheitentests danach npm rebuild better-sqlite3 ausführen)
npm start
```

Windows-Pakete (wenn erstellt):

```bash
npm ci
npm run rebuild
npm run pack:win   # erzeugt TraceHub-1.2.16-setup.exe und TraceHub-1.2.16-portable.exe
```

## Verwendung

Der erste Start zeigt die Einführung: wählen Sie, aus welchen Browsern / Profilen der Verlauf gelesen werden soll, und ob automatische Bildschirmfotos und Textextraktion eingeschaltet werden (beide standardmäßig aus). Neuer Verlauf wird erst importiert, wenn die Einführung abgeschlossen ist. Die App bietet auch eine Live-Register-Erlaubnis: erst nachdem die Begleiterweiterung in Chrome oder Edge geladen und gekoppelt ist, kann sie die gerade geöffneten Register sehen. „Später“ zu wählen beeinträchtigt weder die Verlaufssynchronisierung noch das Lesen von Registern aus Sitzungsdateien. Die App installiert oder ändert die Erweiterung nicht stillschweigend für Sie.

Für „vor dem Herunterfahren aufräumen“ (1.2.14): öffnen Sie „Register-Momentaufnahmen / vor dem Herunterfahren aufräumen“, oder klicken Sie auf der Heute-Seite auf „Den Browser schließen und aufzeichnen“. Speichern Sie zuerst geöffnete Register (gekoppelte Erweiterung: aktuelle Register; ungekoppelt: Vorschau der Sitzungsdatei, die nicht die Live-Leiste sein muss). Nach erfolgreichem Speichern wird der kürzliche Verlauf mit Heute und dem Zeitbaum synchronisiert. Register werden nur nach Bestätigung und dem Kasten „ungespeicherte Formulare können verloren gehen“ geschlossen, wenn die Erweiterung gekoppelt ist. Schlägt das Speichern fehl, werden keine Register geschlossen. Die App schützt ungespeicherte Formulare nicht und beendet keine Browserprozesse.

## Konfiguration

Die Daten liegen im userData-Verzeichnis der App (beim installierten Windows-Build typischerweise `%APPDATA%/TraceHub/`; in der Entwicklung kann der Ordnername je nach dem Feld `name` von Electron noch `browser-history-hub` enthalten). Die einheitliche Datenbank ist `hub.sqlite`, die Konfiguration ist `config.json`, Bildschirmfotos liegen in `thumbs/` und Sicherungen in `backups/`. Das Löschen dieser Dateien setzt die App zurück. Wenn Sie zuvor den alten Namen BrowserHistoryHub verwendet haben, versucht die App, die alte Datenbank zu kopieren. API-Schlüssel werden nur in der lokalen `config.json` gespeichert. Paarungstoken für Tab-Schnappschüsse werden nur für die lokale `127.0.0.1`-Brücke verwendet.

## Technik

- Electron 31
- better-sqlite3
- sql.js
- Chrome-/Edge-Erweiterung Manifest V3

## Dokumentation

- [Änderungsprotokoll](CHANGELOG.md)
- [Entwicklungshinweise (Chinesisch)](docs/开发说明.md)
- [Lizenz](LICENSE)

## Mitwirken

Issues und Pull Requests sind willkommen. Wenn das Repository CONTRIBUTING.md, SECURITY.md oder CODE_OF_CONDUCT.md enthält, folgen Sie bitte diesen Dateien.

## Lizenz

Dieses Projekt steht unter der MIT-Lizenz. Details stehen in der Datei [LICENSE](LICENSE).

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

