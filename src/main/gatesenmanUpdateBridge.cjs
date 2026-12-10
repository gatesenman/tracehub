'use strict';

const { checkForUpdate, COPYRIGHT } = require('./githubReleaseUpdate');

function registerGatesenmanUpdates({ app, dialog, shell, ipcMain, getMainWindow }) {
  function showMessage(options) {
    const parent = getMainWindow();
    return parent ? dialog.showMessageBox(parent, options) : dialog.showMessageBox(options);
  }

  ipcMain.handle('gatesenman:about', () => showMessage({
    type: 'info',
    title: '关于 TraceHub',
    message: `TraceHub v${app.getVersion()}`,
    detail: `${COPYRIGHT}\nhttps://github.com/gatesenman/TRACEHUB`,
  }));

  ipcMain.handle('gatesenman:check-update', async () => {
    try {
      const info = await checkForUpdate({
        currentVersion: app.getVersion(),
        portable: Boolean(process.env.PORTABLE_EXECUTABLE_FILE),
      });
      if (!info.available) {
        await showMessage({ type: info.ok ? 'info' : 'warning', title: '检查更新', message: info.message });
        return;
      }
      const actions = [];
      if (info.downloadUrl) {
        actions.push({ label: '在浏览器中下载', url: info.downloadUrl });
      }
      actions.push({ label: '查看发布说明', url: info.releaseUrl });
      const { response } = await showMessage({
        type: 'info',
        title: '发现 TraceHub 新版本',
        message: info.message,
        detail: info.assetName ? `可下载：${info.assetName}` : '请到发布页查看可用的下载。',
        buttons: [...actions.map(({ label }) => label), '取消'],
        defaultId: 0,
        cancelId: actions.length,
      });
      if (actions[response]) await shell.openExternal(actions[response].url);
    } catch {
      await showMessage({
        type: 'warning',
        title: '检查更新',
        message: '暂时无法连接或打开 GitHub，请稍后重试。',
      });
    }
  });
}

module.exports = { registerGatesenmanUpdates };
