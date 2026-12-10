'use strict';

// Website screenshot worker. Uses a hidden BrowserWindow to load pages in the
// background and capture thumbnails into userData/thumbs/.
// Fully local — no third-party screenshot service or API key needed.
//
// 主进程已关闭硬件加速（Windows 上 GPU 进程崩溃会拖垮整个应用）。
// 在此前提下再开 offscreen 时，capturePage() 经常返回未绘制的纯黑或纯白帧，
// 而 NativeImage.isEmpty() 仍为 false，旧逻辑会把这些空帧存成“成功”缩略图。
// 因此这里改用隐藏窗口（show: false，不开 offscreen），并拒绝近乎纯色的截图。

const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { assessPixels } = require('../shared/thumb-quality');

function getElectron() {
  return require('electron');
}

const SETTLE_MS = 1200;
const RETRY_SETTLE_MS = 1500;
const LOAD_TIMEOUT_MS = 20000;

function assessNativeImage(image) {
  if (!image || typeof image.isEmpty !== 'function' || image.isEmpty()) {
    return { ok: false, reason: 'empty', mean: 0, std: 0, nearBlack: 1, nearWhite: 0, count: 0 };
  }
  const size = image.getSize ? image.getSize() : { width: 0, height: 0 };
  if (!size.width || !size.height) {
    return { ok: false, reason: 'empty', mean: 0, std: 0, nearBlack: 1, nearWhite: 0, count: 0 };
  }
  const data = image.toBitmap();
  return assessPixels(size.width, size.height, data, { order: 'bgra' });
}

function delay(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

class ThumbWorker {
  constructor(store, dir, { onUpdate = () => {}, intervalMs = 9000, isEnabled = () => false, isPaused = () => false } = {}) {
    this.store = store;
    this.dir = dir;
    this.onUpdate = onUpdate;
    this.intervalMs = intervalMs;
    this.isEnabled = isEnabled;
    this.isPaused = isPaused;
    this.timer = null;
    this.win = null;
    this.busy = false;
    this.pending = Promise.resolve();
    this.stopped = false;
    this._invalidating = false;
    fs.mkdirSync(dir, { recursive: true });
  }

  start() {
    this.stopped = false;
    this.timer = setInterval(() => this.tick().catch(() => {}), this.intervalMs);
  }

  stop() {
    this.stopped = true;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this._destroyWin();
  }

  _destroyWin() {
    if (this.win && !this.win.isDestroyed()) this.win.destroy();
    this.win = null;
  }

  _getWin() {
    if (this.win && !this.win.isDestroyed()) return this.win;
    const { BrowserWindow } = getElectron();
    this.win = new BrowserWindow({
      width: 1100,
      height: 690,
      show: false,
      frame: false,
      skipTaskbar: true,
      paintWhenInitiallyHidden: true,
      // 未绘制区域用白色，避免和暗色页的真实背景混在一起；纯白帧仍会被质量检查拒绝。
      backgroundColor: '#ffffff',
      webPreferences: {
        sandbox: true,
        // contextIsolation must be off so the preload's WebAuthn stub lands in
        // the page's own world before its scripts run (otherwise it cannot
        // override navigator.credentials). nodeIntegration stays off, so pages
        // still get no Node access.
        contextIsolation: false,
        nodeIntegration: false,
        preload: path.join(__dirname, 'thumbs-preload.js'),
        images: true,
        partition: 'tracehub-thumbnails',
        backgroundThrottling: false,
      },
    });
    this.win.webContents.setAudioMuted(true);
    // Never let a background-rendered page spawn visible windows or wander
    // off to non-web protocols.
    this.win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    this.win.webContents.on('will-navigate', (e, target) => {
      if (!/^https?:\/\//i.test(target)) e.preventDefault();
    });
    // Deny every permission request in this background window (camera, mic,
    // notifications, geolocation, …) — it only ever needs to render a snapshot.
    this.win.webContents.session.setPermissionRequestHandler((_wc, _perm, cb) => cb(false));
    // If a page crashes this background renderer, drop the window; the next
    // capture recreates it.
    this.win.webContents.on('render-process-gone', () => this._destroyWin());
    return this.win;
  }

  async tick() {
    if (this.busy) return;
    if (this.isEnabled && !this.isEnabled()) return;
    if (this.isPaused && this.isPaused()) return;
    this.busy = true;
    try {
      const urls = this.store.urlsNeedingThumb(2);
      if (urls.length === 0) return;
      let changed = false;
      for (const url of urls) {
        const ok = await this.capture(url).catch(() => false);
        if (ok) changed = true;
      }
      if (changed) this.onUpdate();
    } finally {
      this.busy = false;
    }
  }

  async _settle(wc, ms) {
    await delay(ms);
    try {
      await Promise.race([
        wc.executeJavaScript('new Promise((r)=>{ try { requestAnimationFrame(()=>requestAnimationFrame(()=>r(document.readyState))); } catch(e) { r("complete"); } })'),
        delay(1500),
      ]);
    } catch (e) { /* 页面可能已销毁或禁止脚本，忽略 */ }
  }

  async _captureFrame(wc) {
    const image = await wc.capturePage(undefined, { stayHidden: true });
    const stats = assessNativeImage(image);
    return { image, stats };
  }

  capture(url) {
    // History and bookmark jobs share one BrowserWindow. A second loadURL
    // would otherwise interrupt navigation or capture the wrong page.
    const capture = this.pending.then(() => {
      if (this.stopped || this.isPaused() || !/^https?:\/\//i.test(url)) return false;
      return this._capture(url);
    });
    this.pending = capture.catch(() => {});
    return capture;
  }

  async _capture(url) {
    const win = this._getWin();
    const wc = win.webContents;
    let loadTimer;
    try {
      await Promise.race([
        wc.loadURL(url),
        new Promise((_r, rej) => { loadTimer = setTimeout(() => rej(new Error('timeout')), LOAD_TIMEOUT_MS); }),
      ]);
      await this._settle(wc, SETTLE_MS);
      let { image, stats } = await this._captureFrame(wc);
      if (!stats.ok) {
        await this._settle(wc, RETRY_SETTLE_MS);
        ({ image, stats } = await this._captureFrame(wc));
      }
      if (!stats.ok) throw new Error('uninformative capture: ' + (stats.reason || 'blank'));
      if (this.stopped || this.isPaused()) return false;
      const small = image.resize({ width: 420 });
      const buf = small.toJPEG(72);
      const name = crypto.createHash('sha1').update(url).digest('hex') + '.jpg';
      const file = path.join(this.dir, name);
      fs.writeFileSync(file, buf);
      this.store.setThumb(url, file, false);
      return true;
    } catch (e) {
      if (!this.stopped && !this.isPaused()) this.store.setThumb(url, null, true);
      return false;
    } finally {
      clearTimeout(loadTimer);
      if (!wc.isDestroyed()) wc.stop();
    }
  }

  /**
   * 扫描已入库的缩略图，把近乎纯色的空帧标为失败，避免界面继续显示黑块/白块。
   * 即使当前关闭了自动截图也会跑，但不会因此打开截图开关。
   * 被拒绝的记录把 captured_at 置 0，以便在开关打开时立刻重试。
   */
  async invalidateUninformativeThumbs({ assessFile, deleteFiles = true } = {}) {
    if (this._invalidating) return 0;
    this._invalidating = true;
    let changed = 0;
    try {
      const rows = this.store.listCapturedThumbs ? this.store.listCapturedThumbs() : [];
      const assess = assessFile || ((file) => {
        const { nativeImage } = getElectron();
        return assessNativeImage(nativeImage.createFromPath(file));
      });
      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        let bad = !row.file || !fs.existsSync(row.file);
        if (!bad) {
          try {
            const stats = assess(row.file);
            bad = !stats || stats.ok === false;
          } catch (e) {
            bad = true;
          }
        }
        if (!bad) {
          if (i % 40 === 39) await delay(0);
          continue;
        }
        this.store.setThumb(row.url, null, true, 0);
        if (deleteFiles && row.file) {
          try { fs.unlinkSync(row.file); } catch (e) { /* 文件可能已不在 */ }
        }
        changed += 1;
        if (i % 20 === 19) await delay(0);
      }
      if (changed) this.onUpdate();
      return changed;
    } finally {
      this._invalidating = false;
    }
  }
}

module.exports = { ThumbWorker, assessNativeImage };
