# TraceHub

[English](README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · **Español** · [Français](README.fr.md) · [Deutsch](README.de.md) · [Português](README.pt.md) · [Русский](README.ru.md)

Una aplicación de escritorio que prioriza lo local y unifica el historial de varios navegadores y las instantáneas de pestañas en este equipo.

**Última versión:** [v1.2.16](https://github.com/gatesenman/tracehub/releases/tag/v1.2.16)

TraceHub (拾迹) es una aplicación de escritorio Electron que prioriza lo local. Reúne el historial de navegación de varios navegadores y, antes de apagar, puede guardar las pestañas realmente abiertas como instantáneas que puede organizar y restaurar por lotes. La última versión de GitHub en el momento de redactar este documento es la v1.2.16. El historial es de solo lectura respecto a la base de historial de cada navegador: la aplicación no escribe de vuelta en esas bases.

## Capturas de pantalla

![Panel de Hoy con la extensión de pestañas conectada](docs/screenshots/04-already-paired-no-prompt.png)

*Panel de Hoy con la extensión de pestañas conectada*

![Solicitud de permiso de pestañas en tiempo real sobre el panel de Hoy](docs/screenshots/01-upgrade-first-open.png)

*Solicitud de permiso de pestañas en tiempo real sobre el panel de Hoy*

![Resultados de búsqueda de “Rust” en el árbol temporal](docs/screenshots/05-search.png)

*Resultados de búsqueda de “Rust” en el árbol temporal*

![Instantánea de pestañas y organización antes de apagar](docs/screenshots/06-tab-snapshot.png)

*Instantánea de pestañas y organización antes de apagar*

## Funciones

- Importación unificada de solo lectura del historial de navegación local desde los navegadores y perfiles admitidos.
- Instantáneas de pestañas para Chrome / Edge, incluido un flujo de «ordenar antes de apagar»: primero se guardan las pestañas abiertas, se sincroniza el historial reciente y solo se cierran las pestañas tras confirmación cuando la extensión complementaria está emparejada.
- Respaldo de archivo de sesión cuando la extensión no está emparejada (la vista previa puede no ser la tira de pestañas en vivo).
- Las capturas automáticas opcionales y la extracción del cuerpo están desactivadas por defecto, y también permanecen desactivadas mientras la grabación está en pausa.
- Controles de privacidad como pausar la grabación, una lista de bloqueo de dominios (requiere confirmación), limpieza de ruido y copia de seguridad / restauración.
- Exporte el historial como CSV / JSON (los nombres de archivo empiezan por `TraceHub-`). Las instantáneas se pueden exportar como JSON por separado.

## Notas importantes

- La aplicación no puede escribir de forma segura de vuelta en la base de datos de historial de cada navegador. Restaurar pestañas significa reabrir URL; no restaura el estado de inicio de sesión, formularios no guardados, la posición de desplazamiento ni el estado de la página en memoria. No toma el control del proceso de apagado del sistema operativo, no mata a la fuerza procesos del navegador ni cierra pestañas solo para leer archivos de sesión. Cuando la extensión cierra pestañas, es posible que no aparezcan los avisos «sin guardar» de la página, por lo que el cierre está desactivado por defecto y la confirmación lo explica. Las instantáneas de archivos de sesión no pueden cerrar pestañas por tabId.
- `package.json` está configurado actualmente solo para destinos Windows (instalador NSIS y portable). macOS / Linux pueden ejecutarse desde el código con `npm start`; eso no significa que se hayan proporcionado o verificado instaladores para esas plataformas. El empaquetado cruzado en Linux con `afterPack` sustituyendo la precompilación oficial win32-x64 de Electron 31 de `better-sqlite3` solo comprueba que el artefacto esté bien formado; no sustituye una prueba real en Windows.

## Requisitos

Node.js 18+ (se recomienda 20) para ejecutarlo desde el código. Conjunto: Electron 31 (proceso principal + contextIsolation; el renderizador es JS nativo), better-sqlite3 para la base unificada local, sql.js para leer el historial bloqueado del navegador (incluida la fusión WAL), Chat Completions compatibles con OpenAI opcionales, y una extensión compañera Chrome / Edge Manifest V3 que usa las API oficiales tabs / windows / tabGroups.

## Instalación

Desde el código:

```bash
npm ci          # o npm install
npm run rebuild # reconstruir better-sqlite3 para Electron 31 (para pruebas unitarias de Node, ejecute después npm rebuild better-sqlite3)
npm start
```

Paquetes de Windows (cuando se compilan):

```bash
npm ci
npm run rebuild
npm run pack:win   # produce TraceHub-1.2.16-setup.exe y TraceHub-1.2.16-portable.exe
```

## Uso

El primer arranque muestra la incorporación: elija de qué navegadores / perfiles leer el historial y si activar las capturas automáticas y la extracción del cuerpo (ambas desactivadas por defecto). El historial nuevo no se importa hasta que termine la incorporación. La aplicación también ofrece un permiso de pestañas en vivo: solo después de que la extensión compañera esté cargada en Chrome o Edge y emparejada puede ver las pestañas abiertas ahora. Elegir «más tarde» no afecta la sincronización del historial ni la lectura de pestañas desde archivos de sesión. La aplicación no instala ni modifica la extensión en silencio por usted.

Para «ordenar antes de apagar» (1.2.14): abra «Instantáneas de pestañas / ordenar antes de apagar», o pulse «Cerrar el navegador y registrar» en la página de Hoy. Guarde primero las pestañas abiertas (extensión emparejada: pestañas actuales; no emparejada: vista previa del archivo de sesión, que puede no ser la tira en vivo). Tras un guardado correcto, el historial reciente se sincroniza con Hoy y el árbol de tiempo. Las pestañas se cierran solo tras la confirmación y la casilla «pueden perderse formularios no guardados» cuando la extensión está emparejada. Si el guardado falla, no se cierra ninguna pestaña. La aplicación no protege formularios no guardados y no termina procesos del navegador.

## Configuración

Los datos viven en el directorio userData de la aplicación (en la compilación instalada de Windows suele ser `%APPDATA%/TraceHub/`; en desarrollo el nombre de la carpeta aún puede incluir `browser-history-hub`, según el campo `name` de Electron). La base de datos unificada es `hub.sqlite`, la configuración es `config.json`, las capturas están en `thumbs/` y las copias de seguridad en `backups/`. Eliminar estos archivos restablece la aplicación. Si antes usó el nombre antiguo BrowserHistoryHub, la aplicación intenta copiar la base de datos antigua. Las claves de API se almacenan solo en el `config.json` local. Los tokens de emparejamiento de instantáneas de pestañas se usan solo para el puente local `127.0.0.1`.

## Stack tecnológico

- Electron 31
- better-sqlite3
- sql.js
- Extensión Manifest V3 de Chrome / Edge

## Documentación

- [Registro de cambios](CHANGELOG.md)
- [Notas de desarrollo (chino)](docs/开发说明.md)
- [Licencia](LICENSE)

## Contribuir

Se aceptan incidencias y solicitudes de incorporación. Si el repositorio incluye CONTRIBUTING.md, SECURITY.md o CODE_OF_CONDUCT.md, sígalos.

## Licencia

Este proyecto se publica bajo la licencia MIT. Consulte el archivo [LICENSE](LICENSE) para más detalles.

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

