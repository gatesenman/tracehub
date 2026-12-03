'use strict';

/**
 * 配套扩展的安装策略与一键引导。
 * 2026 年 Chrome 官方文档仍规定：Windows 上的外部扩展安装只能使用
 * Chrome 网上应用店的 update_url，不能指向本地 CRX。本扩展尚未上架商店，
 * 因此不能通过注册表让 Chrome 弹出可用的确认气泡并真正装好。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TraceHubExtensionInstall = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const CHROME_STORE_UPDATE_URL = 'https://clients2.google.com/service/update2/crx';
  const EDGE_STORE_UPDATE_URL = 'https://edge.microsoft.com/extensionwebstorebase/v1/crx';

  function autoInstallPolicy() {
    return {
      supportedPath: 'guided-unpacked',
      chromeExternalLocalCrx: false,
      chromeStoreRegistry: false,
      edgeStoreRegistry: false,
      enterpriseForcelistForbidden: true,
      loadExtensionFlagForbidden: true,
      cdpForbidden: true,
      preferencesTamperForbidden: true,
      webStoreListed: false,
      chromeStoreUpdateUrl: CHROME_STORE_UPDATE_URL,
      edgeStoreUpdateUrl: EDGE_STORE_UPDATE_URL,
      reason: '2026 年 Chrome 官方文档仍规定，Windows 上的外部扩展安装必须使用 Chrome 网上应用店的 update_url，不能指向本地 CRX 文件。本扩展还没有商店发布账号，因此不能把注册表写成「已自动装好」。用本地路径写入注册表即使被浏览器读到，也会因无法验证而停用，并不是一次有效的确认安装。企业策略强制安装、改写 Preferences、远程调试和 --load-extension 都不作为产品路径。',
    };
  }

  function cannotAutoInstallExplanation() {
    return autoInstallPolicy().reason + ' 因此本版提供尽量少步骤的引导安装：把扩展拷到本机稳定目录、复制路径、打开官方扩展页；你需要打开开发者模式，选择「加载已解压的扩展程序」，再选中该目录。不要把这一步理解成已经自动装好。';
  }

  function guidedInstallSteps() {
    return [
      '点击「帮我准备扩展安装」。应用会把配套扩展拷到本机可写目录，并复制这条路径。这还没有装进 Chrome 或 Edge。',
      '在随后打开的 chrome://extensions 或 edge://extensions 打开「开发者模式」，选择「加载已解压的扩展程序」，粘贴或选中刚才的目录。需要你在浏览器里确认一次。应用不会替你静默安装扩展。',
      '回到 TraceHub，点击「复制配对令牌」，在扩展选项页粘贴并保存。配对成功后即可保存此刻打开的页签。卸载 TraceHub 不会改你的其他扩展；若要去掉本扩展，请到浏览器扩展页自行移除。',
    ];
  }

  function oneClickSuccessMessage(destDir) {
    const path = destDir ? String(destDir) : '已准备好的扩展目录';
    return '扩展目录已准备好，路径已复制：' + path + '。请在打开的扩展页打开「开发者模式」，选择「加载已解压的扩展程序」，粘贴或选中该目录。这还不是自动装好，需要你在浏览器里确认一次。装好后再回到 TraceHub 粘贴配对令牌。';
  }

  function nsisPostInstallMessage() {
    return '配套扩展还没有上架 Chrome 网上应用店或 Microsoft Edge 扩展商店，安装程序不能通过注册表或企业策略替你静默装进浏览器，也不会改浏览器配置，不会替你安装或改动浏览器扩展。\r\n\r\n首次启动 TraceHub 时，会提示你开启实时页签权限。也可以使用「帮我准备扩展安装」：应用会复制扩展路径、打开扩展文件夹，并打开官方扩展管理页。你需要打开开发者模式，选择「加载已解压的扩展程序」，再选中该目录，然后粘贴配对令牌。这还不是自动装好。\r\n\r\n不装扩展也可以用浏览历史和「从会话文件读取页签」。也可以用「关闭浏览器并记录」在关机前先保存页签并整理最近历史；未配对时不能精确关闭页签。';
  }

  function nsisUninstallMessage() {
    return '已卸载 TraceHub。安装程序没有向 Chrome / Edge 写入外部扩展注册表，也没有使用强制安装策略。若你曾在浏览器里加载过「拾迹 TraceHub 页签快照」，请到 chrome://extensions 或 edge://extensions 手动移除。';
  }

  function copyDirFiltered(srcDir, destDir, io, pathMod) {
    let n = 0;
    io.mkdirSync(destDir, { recursive: true });
    const names = io.readdirSync(srcDir) || [];
    for (const name of names) {
      if (!name || name === '.' || name === '..' || name === 'node_modules' || name.charAt(0) === '.') continue;
      const from = pathMod.join(srcDir, name);
      const to = pathMod.join(destDir, name);
      const st = io.statSync(from);
      if (st && st.isDirectory && st.isDirectory()) n += copyDirFiltered(from, to, io, pathMod);
      else {
        io.copyFileSync(from, to);
        n += 1;
      }
    }
    return n;
  }

  function stageExtensionForSideload(srcDir, destDir, io, pathMod) {
    if (!io || !pathMod) {
      return { ok: false, error: '内部错误：缺少文件接口' };
    }
    if (!srcDir || !io.existsSync(pathMod.join(srcDir, 'manifest.json'))) {
      return { ok: false, error: '找不到配套扩展的 manifest.json（安装包可能不完整）' };
    }
    let srcManifest;
    try {
      srcManifest = JSON.parse(io.readFileSync(pathMod.join(srcDir, 'manifest.json'), 'utf8'));
    } catch (e) {
      return { ok: false, error: '无法读取配套扩展的清单文件' };
    }
    io.mkdirSync(destDir, { recursive: true });
    let previousVersion = null;
    const destMan = pathMod.join(destDir, 'manifest.json');
    if (io.existsSync(destMan)) {
      try { previousVersion = JSON.parse(io.readFileSync(destMan, 'utf8')).version || null; } catch (e) { previousVersion = null; }
    }
    const copied = copyDirFiltered(srcDir, destDir, io, pathMod);
    const manifestVersion = String((srcManifest && srcManifest.version) || '');
    return {
      ok: true,
      destDir,
      manifestVersion,
      previousVersion,
      updated: previousVersion !== manifestVersion,
      copied,
    };
  }

  return {
    CHROME_STORE_UPDATE_URL,
    EDGE_STORE_UPDATE_URL,
    autoInstallPolicy,
    cannotAutoInstallExplanation,
    guidedInstallSteps,
    oneClickSuccessMessage,
    nsisPostInstallMessage,
    nsisUninstallMessage,
    stageExtensionForSideload,
  };
});
