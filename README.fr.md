# TraceHub

[English](README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Español](README.es.md) · **Français** · [Deutsch](README.de.md) · [Português](README.pt.md) · [Русский](README.ru.md)

Une application de bureau d'abord locale qui unifie l'historique de plusieurs navigateurs et les instantanés d'onglets sur cet ordinateur.

**Dernière version:** [v1.2.16](https://github.com/gatesenman/tracehub/releases/tag/v1.2.16)

TraceHub (拾迹) est une application de bureau Electron d'abord locale. Elle rassemble l'historique de navigation de plusieurs navigateurs et, avant l'arrêt, peut enregistrer les onglets réellement ouverts comme des instantanés que vous pouvez organiser et restaurer par lots. La dernière version GitHub au moment de la rédaction de ce document est la v1.2.16. L'historique est en lecture seule par rapport à la base d'historique de chaque navigateur : l'application n'écrit pas en retour dans ces bases.

## Captures d'écran

![Tableau de bord du jour avec l’extension de pont d’onglets connectée](docs/screenshots/04-already-paired-no-prompt.png)

*Tableau de bord du jour avec l’extension de pont d’onglets connectée*

![Demande d’autorisation des onglets en direct sur le tableau de bord du jour](docs/screenshots/01-upgrade-first-open.png)

*Demande d’autorisation des onglets en direct sur le tableau de bord du jour*

![Résultats de recherche pour « Rust » sur l’arbre temporel](docs/screenshots/05-search.png)

*Résultats de recherche pour « Rust » sur l’arbre temporel*

![Instantané des onglets et organisation avant l’arrêt](docs/screenshots/06-tab-snapshot.png)

*Instantané des onglets et organisation avant l’arrêt*

## Fonctionnalités

- Importation unifiée en lecture seule de l'historique de navigation local depuis les navigateurs et profils pris en charge.
- Instantanés d'onglets pour Chrome / Edge, y compris un flux « ranger avant l'arrêt » : d'abord enregistrer les onglets ouverts, synchroniser l'historique récent, puis fermer les onglets seulement après confirmation lorsque l'extension compagnon est appariée.
- Repli sur un fichier de session lorsque l'extension n'est pas appariée (l'aperçu peut ne pas être la bande d'onglets en direct).
- Les captures d'écran automatiques facultatives et l'extraction du corps sont désactivées par défaut, et restent aussi désactivées pendant que l'enregistrement est en pause.
- Contrôles de confidentialité tels que la mise en pause de l'enregistrement, une liste de blocage de domaines (confirmation requise), le nettoyage du bruit et la sauvegarde / restauration.
- Exportez l'historique en CSV / JSON (les noms de fichiers commencent par `TraceHub-`). Les instantanés peuvent être exportés en JSON séparément.

## Notes importantes

- L'application ne peut pas réécrire en toute sécurité dans la base d'historique propre de chaque navigateur. Restaurer des onglets signifie rouvrir des URL ; cela ne restaure pas l'état de connexion, les formulaires non enregistrés, la position de défilement ni l'état de la page en mémoire. Elle ne prend pas le contrôle du processus d'arrêt du système d'exploitation, ne tue pas de force les processus du navigateur et ne ferme pas d'onglets juste pour lire des fichiers de session. Lorsque l'extension ferme des onglets, les invites « non enregistré » dans la page peuvent ne pas apparaître, donc la fermeture est désactivée par défaut et la confirmation l'explique. Les instantanés de fichiers de session n'ont pas le droit de fermer des onglets par tabId.
- `package.json` n'est actuellement configuré que pour des cibles Windows (installeur NSIS et portable). macOS / Linux peuvent s'exécuter depuis les sources avec `npm start` ; cela ne signifie pas que des installeurs pour ces plateformes aient été fournis ou vérifiés. L'empaquetage croisé sous Linux avec `afterPack` remplaçant la préconstruction officielle win32-x64 Electron 31 de `better-sqlite3` ne vérifie que la bonne formation de l'artefact ; cela ne remplace pas un vrai test Windows.

## Prérequis

Node.js 18+ (20 recommandé) pour l'exécuter depuis les sources. Ensemble : Electron 31 (processus principal + contextIsolation ; le moteur de rendu est du JS natif), better-sqlite3 pour la base unifiée locale, sql.js pour lire l'historique verrouillé du navigateur (y compris la fusion WAL), des Chat Completions compatibles OpenAI facultatives, et une extension compagne Chrome / Edge Manifest V3 qui utilise les API officielles tabs / windows / tabGroups.

## Installation

Depuis les sources :

```bash
npm ci          # ou npm install
npm run rebuild # reconstruire better-sqlite3 pour Electron 31 (pour les tests unitaires Node, exécutez ensuite npm rebuild better-sqlite3)
npm start
```

Paquets Windows (lorsqu'ils sont construits) :

```bash
npm ci
npm run rebuild
npm run pack:win   # produit TraceHub-1.2.16-setup.exe et TraceHub-1.2.16-portable.exe
```

## Utilisation

Le premier lancement affiche l'accueil : choisissez de quels navigateurs / profils lire l'historique, et s'il faut activer les captures automatiques et l'extraction du corps (toutes deux désactivées par défaut). Le nouvel historique n'est pas importé tant que l'accueil n'est pas terminé. L'application offre aussi une autorisation d'onglets en direct : ce n'est qu'après que l'extension compagne est chargée dans Chrome ou Edge et appariée qu'elle peut voir les onglets ouverts en ce moment. Choisir « plus tard » n'affecte ni la synchronisation de l'historique ni la lecture des onglets depuis des fichiers de session. L'application n'installe ni ne modifie l'extension en silence pour vous.

Pour « ranger avant l'arrêt » (1.2.14) : ouvrez « Instantanés d'onglets / ranger avant l'arrêt », ou cliquez sur « Fermer le navigateur et enregistrer » sur la page d'aujourd'hui. Enregistrez d'abord les onglets ouverts (extension appariée : onglets actuels ; non appariée : aperçu du fichier de session, qui peut ne pas être la bande en direct). Après un enregistrement réussi, l'historique récent est synchronisé avec Aujourd'hui et l'arbre temporel. Les onglets ne sont fermés qu'après confirmation et la case « des formulaires non enregistrés peuvent être perdus » lorsque l'extension est appariée. Si l'enregistrement échoue, aucun onglet n'est fermé. L'application ne protège pas les formulaires non enregistrés et ne termine pas les processus du navigateur.

## Configuration

Les données se trouvent dans le répertoire userData de l'application (pour la construction Windows installée, c'est typiquement `%APPDATA%/TraceHub/` ; en développement, le nom du dossier peut encore inclure `browser-history-hub`, selon le champ `name` d'Electron). La base unifiée est `hub.sqlite`, la configuration est `config.json`, les captures sont dans `thumbs/` et les sauvegardes dans `backups/`. Supprimer ces fichiers réinitialise l'application. Si vous utilisiez auparavant l'ancien nom BrowserHistoryHub, l'application essaie de copier l'ancienne base. Les clés API ne sont stockées que dans le `config.json` local. Les jetons d'appariement des instantanés d'onglets ne servent qu'au pont local `127.0.0.1`.

## Pile technique

- Electron 31
- better-sqlite3
- sql.js
- Extension Manifest V3 Chrome / Edge

## Documentation

- [Journal des modifications](CHANGELOG.md)
- [Notes de développement (chinois)](docs/开发说明.md)
- [Licence](LICENSE)

## Contribution

Les issues et les pull requests sont les bienvenues. Si le dépôt contient CONTRIBUTING.md, SECURITY.md ou CODE_OF_CONDUCT.md, merci de les suivre.

## Licence

Ce projet est placé sous licence MIT. Voir le fichier [LICENSE](LICENSE) pour les détails.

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

