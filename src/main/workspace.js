'use strict';

const { randomUUID } = require('crypto');
const { browserWindows } = require('./browser-windows');
const { readWorkspaceProfiles, restoreSessionFileSnapshot, workspaceSessionSignature } = require('./session-file-service');
const { applyLocalClassify } = require('./snapshot-store');
const { normalizeSnapshot, domainOf } = require('../shared/snapshot-core');

const INTERVAL_MS = 20_000;
const META_KEY = 'browserWorkspaceV1';
const BROWSER_NAMES = { chrome: 'Chrome', edge: 'Edge' };

function createWorkspace({ store, config, isPaused, windows = browserWindows,
  readProfiles = readWorkspaceProfiles, sessionSignature = workspaceSessionSignature,
  restore = restoreSessionFileSnapshot, platform = process.platform }) {
  let data;
  try { data = JSON.parse(store.getMeta(META_KEY)); } catch (e) { /* unreadable state */ }
  data ||= {};
  let status = '';
  let readyId = '';
  let checkedAt = 0;
  let checkedInputs = null;
  let job = null;
  let timer = null;
  let closing = false;
  let restoring = false;
  const enabled = () => !!config.get().workspaceEnabled;

  function save(patch) {
    const next = { ...data, ...patch };
    store.setMeta(META_KEY, JSON.stringify(next));
    store.save();
    data = next;
  }

  function state() {
    return {
      enabled: enabled(),
      supported: platform === 'win32',
      status: isPaused() ? '隐私暂停中' : status,
      canClose: enabled() && !isPaused() && !!readyId && !closing && !restoring &&
        Date.now() - checkedAt < INTERVAL_MS * 2,
      current: data.current || null,
      lastClosed: data.lastClosed || null,
    };
  }

  async function capture() {
    const active = (await windows()).windows;
    if (!enabled() || isPaused()) return;
    if (!active.length) {
      readyId = '';
      status = '等待 Chrome 或 Edge 打开';
      return;
    }
    const ids = [...new Set(active.map((w) => w.browserId))];
    const signature = sessionSignature(ids);
    const previews = readProfiles(ids);
    if (signature !== sessionSignature(ids)) {
      readyId = '';
      status = '浏览器正在更新会话，稍后自动重试';
      return;
    }
    const profiles = [];
    const missing = [];
    const locked = [];
    const blocked = config.get().blacklist || [];
    for (const browserId of ids) {
      const browser = active.filter((w) => w.browserId === browserId);
      const startedAt = Math.min(...browser.map((w) => w.startedAt));
      let completeCount = 0;
      for (const preview of previews.filter((p) => p.browserId === browserId)) {
        const o = preview.origin;
        if (!o || o.lastSession || !o.sourceMtime || o.sourceMtime < startedAt - 5_000) continue;
        if (!preview.ok || o.locked || o.stale || o.truncated || o.racy || o.incompleteNewest) {
          const affected = o.locked ? locked : missing;
          affected.push(`${BROWSER_NAMES[browserId]} · ${preview.profile}`);
          continue;
        }
        completeCount += preview.windowCount;
        const visible = preview.windows.map((w) => ({
          ...w,
          tabs: w.tabs.filter((t) => {
            const host = domainOf(t.url);
            return !blocked.some((d) => host === d || host.endsWith('.' + d));
          }),
        })).filter((w) => w.tabs.length);
        if (!visible.length) continue;
        profiles.push(applyLocalClassify(normalizeSnapshot({ ...preview.payload, windows: visible })));
      }
      if (completeCount !== browser.length) missing.push(BROWSER_NAMES[browserId]);
    }
    if (locked.length || missing.length || !profiles.length) {
      readyId = '';
      if (locked.length) status = `浏览器锁住了当前会话文件（${locked.join('、')}），收工关闭暂不可用。`;
      else if (missing.length) status = `等待浏览器写入可核对的会话（${[...new Set(missing)].join('、')}）`;
      else status = '等待可保存的网页';
      return;
    }
    const windowIds = active.map((w) => w.id).sort();
    const current = data.current;
    if (!current || JSON.stringify({ profiles, windowIds }) !== JSON.stringify({
      profiles: current.profiles, windowIds: current.windowIds,
    })) {
      save({ current: { id: randomUUID(), savedAt: Date.now(), profiles, windowIds } });
    }
    readyId = data.current.id;
    checkedInputs = { ids, signature, blocked: JSON.stringify(blocked) };
    checkedAt = Date.now();
    status = '工作区已在后台整理';
  }

  function tick() {
    if (!enabled() || isPaused() || closing || restoring || platform !== 'win32') return;
    if (job) return job;
    job = capture().catch(() => {
      readyId = '';
      status = '后台读取暂时失败，稍后自动重试';
    }).finally(() => { job = null; });
    return job;
  }

  async function close(id) {
    if (!state().canClose || id !== readyId || data.current?.id !== id) {
      return { ok: false, message: '请等待最新工作区在后台保存完成。' };
    }
    closing = true;
    try {
      if (job) await job;
      if (!enabled() || isPaused() || readyId !== id) {
        return { ok: false, message: '工作区状态有变化，请核对后再关闭。' };
      }
      if (sessionSignature(checkedInputs.ids) !== checkedInputs.signature ||
          JSON.stringify(config.get().blacklist || []) !== checkedInputs.blocked) {
        return { ok: false, message: '会话文件或隐私设置已变化，请等待后台更新。' };
      }
      const saved = data.current;
      // Store the recovery point before posting close requests so an app
      // exit midway still leaves every prepared window recoverable.
      const previous = data.lastClosed || null;
      save({ lastClosed: saved });
      const result = await windows(saved.windowIds);
      if (result.changed) {
        save({ lastClosed: previous });
        return { ok: false, message: '浏览器窗口已变化，请等待后台更新。' };
      }
      if (result.windows.length) {
        return { ok: false, message: `仍有 ${result.windows.length} 个 Chrome / Edge 窗口打开，请检查浏览器的关闭提示。` };
      }
      status = '已关闭 Chrome / Edge 窗口';
      return { ok: true, message: status };
    } catch (e) {
      return { ok: false, message: '无法确认关闭结果，请检查浏览器窗口。' };
    } finally {
      readyId = '';
      closing = false;
    }
  }

  async function reopen(id) {
    const saved = [data.lastClosed, data.current].find((entry) => entry?.id === id);
    if (!saved || closing || restoring) return { ok: false, message: '当前无法打开这份工作区。' };
    restoring = true;
    let opened = 0;
    let failed = 0;
    try {
      for (const profile of saved.profiles) {
        for (const window of profile.windows) {
          const result = await restore(profile, {
            windowIndex: window.windowIndex, maxUrls: window.tabs.length, largeConfirmed: true,
          }).catch(() => ({ ok: false }));
          opened += result.opened || 0;
          if (!result.ok || result.plan?.skipped) failed++;
        }
      }
    } finally {
      restoring = false;
    }
    return { ok: !failed, message: `已请浏览器打开 ${opened} 个网址。` +
      (failed ? `有 ${failed} 个窗口含未能打开的网址。` : '') };
  }

  return {
    state, tick, close, reopen,
    setEnabled(value) {
      config.update({ workspaceEnabled: value === true });
      if (enabled()) tick();
      else readyId = '';
      return state();
    },
    start() {
      tick();
      timer = setInterval(tick, INTERVAL_MS);
      timer.unref();
    },
    stop() { clearInterval(timer); },
  };
}

module.exports = { createWorkspace };
