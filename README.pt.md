# TraceHub

[English](README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Español](README.es.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · **Português** · [Русский](README.ru.md)

Uma aplicação de ambiente de trabalho que prioriza o local e unifica o histórico de vários navegadores e os instantâneos de separadores neste computador.

**Última versão:** [v1.2.16](https://github.com/gatesenman/tracehub/releases/tag/v1.2.16)

O TraceHub (拾迹) é uma aplicação de ambiente de trabalho Electron que prioriza o local. Reúne o histórico de navegação de vários navegadores e, antes de encerrar, pode guardar os separadores realmente abertos como instantâneos que pode organizar e restaurar em lote. A versão mais recente do GitHub no momento em que este documento foi escrito é a v1.2.16. O histórico é só de leitura relativamente à base de histórico de cada navegador: a aplicação não escreve de volta nessas bases.

## Capturas de ecrã

![Painel de Hoje com a extensão de ponte de separadores ligada](docs/screenshots/04-already-paired-no-prompt.png)

*Painel de Hoje com a extensão de ponte de separadores ligada*

![Pedido de permissão de separadores em tempo real no painel de Hoje](docs/screenshots/01-upgrade-first-open.png)

*Pedido de permissão de separadores em tempo real no painel de Hoje*

![Resultados da pesquisa de “Rust” na árvore temporal](docs/screenshots/05-search.png)

*Resultados da pesquisa de “Rust” na árvore temporal*

![Instantâneo de separadores e organização antes de encerrar](docs/screenshots/06-tab-snapshot.png)

*Instantâneo de separadores e organização antes de encerrar*

## Funcionalidades

- Importação unificada só de leitura do histórico de navegação local a partir dos navegadores e perfis suportados.
- Instantâneos de separadores para Chrome / Edge, incluindo um fluxo «arrumar antes de encerrar»: guardar primeiro os separadores abertos, sincronizar o histórico recente e só fechar os separadores após confirmação quando a extensão complementar está emparelhada.
- Recurso a ficheiro de sessão quando a extensão não está emparelhada (a pré-visualização pode não ser a faixa de separadores em direto).
- As capturas de ecrã automáticas opcionais e a extração do corpo estão desligadas por predefinição, e também permanecem desligadas enquanto a gravação está em pausa.
- Controlos de privacidade como pausar a gravação, uma lista de bloqueio de domínios (requer confirmação), limpeza de ruído e cópia de segurança / restauro.
- Exporte o histórico como CSV / JSON (os nomes de ficheiro começam com `TraceHub-`). Os instantâneos podem ser exportados como JSON à parte.

## Notas importantes

- A aplicação não pode escrever de forma segura de volta na base de dados de histórico de cada navegador. Restaurar separadores significa reabrir URLs; não restaura o estado de início de sessão, formulários não guardados, a posição de deslocamento nem o estado da página em memória. Não assume o processo de encerramento do sistema operativo, não mata à força processos do navegador nem fecha separadores só para ler ficheiros de sessão. Quando a extensão fecha separadores, os avisos «não guardado» na página podem não aparecer, por isso o fecho está desativado por predefinição e a confirmação explica-o. Os instantâneos de ficheiros de sessão não podem fechar separadores por tabId.
- `package.json` está neste momento configurado apenas para destinos Windows (instalador NSIS e portátil). macOS / Linux podem ser executados a partir do código com `npm start`; isso não significa que tenham sido fornecidos ou verificados instaladores para essas plataformas. O empacotamento cruzado no Linux com `afterPack` a substituir a pré-compilação oficial win32-x64 do Electron 31 de `better-sqlite3` apenas verifica que o artefacto está bem formado; não substitui um teste real no Windows.

## Requisitos

Node.js 18+ (recomenda-se 20) para executar a partir do código. Conjunto: Electron 31 (processo principal + contextIsolation; o renderizador é JS nativo), better-sqlite3 para a base unificada local, sql.js para ler o histórico bloqueado do navegador (incluindo a junção WAL), Chat Completions compatíveis com OpenAI opcionais, e uma extensão companheira Chrome / Edge Manifest V3 que usa as API oficiais tabs / windows / tabGroups.

## Instalação

A partir do código:

```bash
npm ci          # ou npm install
npm run rebuild # recompilar better-sqlite3 para o Electron 31 (para testes unitários Node, execute depois npm rebuild better-sqlite3)
npm start
```

Pacotes Windows (quando compilados):

```bash
npm ci
npm run rebuild
npm run pack:win   # produz TraceHub-1.2.16-setup.exe e TraceHub-1.2.16-portable.exe
```

## Utilização

A primeira arranque mostra a integração: escolha de que navegadores / perfis ler o histórico e se ativar as capturas automáticas e a extração do corpo (ambas desligadas por predefinição). O histórico novo não é importado até a integração terminar. A aplicação também oferece uma permissão de separadores em direto: só depois de a extensão companheira estar carregada no Chrome ou no Edge e emparelhada é que pode ver os separadores abertos neste momento. Escolher «mais tarde» não afeta a sincronização do histórico nem a leitura de separadores a partir de ficheiros de sessão. A aplicação não instala nem altera a extensão em silêncio por si.

Para «arranjar antes de encerrar» (1.2.14): abra «Instantâneos de separadores / arranjar antes de encerrar», ou clique em «Fechar o navegador e registar» na página de Hoje. Guarde primeiro os separadores abertos (extensão emparelhada: separadores atuais; não emparelhada: pré-visualização do ficheiro de sessão, que pode não ser a faixa em direto). Após um guardado bem-sucedido, o histórico recente é sincronizado com Hoje e a árvore de tempo. Os separadores só são fechados após confirmação e a caixa «formulários não guardados podem ser perdidos» quando a extensão está emparelhada. Se o guardado falhar, nenhum separador é fechado. A aplicação não protege formulários não guardados e não termina processos do navegador.

## Configuração

Os dados vivem no diretório userData da aplicação (na compilação Windows instalada é tipicamente `%APPDATA%/TraceHub/`; em desenvolvimento o nome da pasta ainda pode incluir `browser-history-hub`, consoante o campo `name` do Electron). A base de dados unificada é `hub.sqlite`, a configuração é `config.json`, as capturas estão em `thumbs/` e as cópias de segurança em `backups/`. Apagar estes ficheiros repõe a aplicação. Se antes usou o nome antigo BrowserHistoryHub, a aplicação tenta copiar a base de dados antiga. As chaves de API são guardadas apenas no `config.json` local. Os tokens de emparelhamento de instantâneos de separadores são usados apenas para a ponte local `127.0.0.1`.

## Stack tecnológica

- Electron 31
- better-sqlite3
- sql.js
- Extensão Manifest V3 do Chrome / Edge

## Documentação

- [Registo de alterações](CHANGELOG.md)
- [Notas de desenvolvimento (chinês)](docs/开发说明.md)
- [Licença](LICENSE)

## Contribuir

Issues e pull requests são bem-vindos. Se o repositório incluir CONTRIBUTING.md, SECURITY.md ou CODE_OF_CONDUCT.md, siga esses documentos.

## Licença

Este projeto é licenciado sob a licença MIT. Consulte o ficheiro [LICENSE](LICENSE) para mais pormenores.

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

